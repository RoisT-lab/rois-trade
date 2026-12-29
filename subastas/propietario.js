import {image} from './socios.js?v=sala1';
const $=s=>document.querySelector(s),key='rois.owner.session',endpoint='https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/owner';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const money=n=>'$'+Number(n).toLocaleString('es-MX')+' MXN';
let invite=new URLSearchParams(location.hash.slice(1)).get('invitacion'),session=localStorage.getItem(key)||'',timer,version=0;
if(invite)history.replaceState(null,'',location.pathname+location.search);
async function api(op,fields={}){
 const res=await fetch(endpoint,{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json','x-rois':session},body:JSON.stringify({...fields,op}),signal:AbortSignal.timeout(25000)});
 const data=await res.json();
 if(!res.ok){
  if(res.status===401&&op!=='activate'){localStorage.removeItem(key);location.reload()}
  throw Error(data.error||'No se pudo completar la operación.');
 }
 return data;
}
function login(note=''){
 const form=$('#form');
 $('#hint').textContent=invite?'Activa tu acceso personal para gestionar colecciones y consultar cada subasta.':'Recibe un enlace privado en el correo registrado por ROIS TRADE.';
 form.innerHTML=(invite?'':'<label>Correo del socio<input name="email" type="email" autocomplete="email" required maxlength="254"></label>')+
 '<button class="main-key">'+(invite?'Acceder a mi panel':'Solicitar enlace')+'</button><p role="status"></p>';
 const msg=form.querySelector('p'),button=form.querySelector('button');msg.textContent=note;
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;button.disabled=true;
  try{
   if(invite){
    const result=await api('activate',{code:invite});invite=null;session=result.session;localStorage.setItem(key,session);await dashboard();
   }else{
    await api('request',{email:form.elements.email.value});
    msg.textContent='Si tu correo tiene acceso, revisa tu bandeja y la carpeta de spam. Espera 10 minutos antes de solicitar otro enlace.';
   }
  }catch(err){if(invite&&err.message.includes('venció')){invite=null;login(err.message)}else msg.textContent=err.message}
  finally{button.disabled=false}
 };
}
function auctionList({lots,now}){
 $('#lots').innerHTML=lots.length?lots.map(l=>{
  const closed=now>=Number(l.ends),waiting=now<Number(l.starts);
  const phase=l.phase==='cancelled'?'Cancelada':closed?'Finalizada':waiting?'Programada':'En puja';
  return `<article><span class="phase">${phase} · ${esc(l.title)}</span><h3>${esc(l.name)} · ${esc(l.reference)}</h3>
   <div class="split"><div><small>${l.top==null?'Precio de salida':'Puja más alta'}</small><b>${money(l.top??l.opening)}</b></div><div><small>Pujas</small><b>${Number(l.total)}</b></div></div>
   ${l.phase==='cancelled'?'':'<time>'+(waiting?'Inicio':'Cierre')+' · '+new Date(Number(waiting?l.starts:l.ends)).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})+'</time>'}</article>`;
 }).join(''):'<p>Las subastas aparecerán aquí cuando ROIS TRADE publique tus lotes.</p>';
 $('#stamp').textContent='Actualizado a las '+new Date(now).toLocaleTimeString('es-MX');
}
async function dashboard(selected='',message=''){
 const data=await api('read');
 clearInterval(timer);version++;
 const host=$('#workspace');
 $('#gate').hidden=true;$('#session').hidden=false;host.hidden=false;
 host.innerHTML=`<main class="desk owner"><p class="tag">SOCIOS COMERCIALES</p><h1>${esc(data.name)}</h1>
 <p role="status" id="status"></p>
 <nav class="jump" aria-label="Mi panel"><a href="#collections">Mis colecciones</a><a href="#sales">Mis subastas</a></nav>
 <section id="sales"><div class="line"><h2>Mis subastas</h2><button id="refresh">Actualizar</button></div><small id="stamp"></small><div id="lots"></div></section>
 <section id="collections" class="registry"><h2>Mis colecciones</h2>
 <details ${data.collections.length?'':'open'}><summary>+ Nueva colección</summary><form data-op="collectionAdd"><fieldset><label>Nombre de la colección<input name="name" required maxlength="100"></label><button>Crear colección</button></fieldset><p role="alert"></p></form></details>
 ${data.collections.length?`<label>Colección<select id="collection">${data.collections.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('')}</select></label>
 <div id="pieces"></div><details><summary>+ Cargar activo</summary>
 <form data-op="pieceAdd"><fieldset>
 <label>Nombre del activo<input name="name" required maxlength="100"></label>
 <label>Referencia única<input name="reference" required maxlength="60"></label>
 <label>Año (opcional)<input name="year" inputmode="numeric" pattern="[0-9]{4}"></label>
 <label>Ubicación general, sin dirección exacta<input name="location" required maxlength="90"></label>
 <label>Descripción y estado<textarea name="story" required rows="4" maxlength="1500"></textarea></label>
 <label>Fotografía · JPG, PNG o WebP hasta 20 MB<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required></label>
 <button>Guardar activo</button></fieldset><p role="alert"></p></form></details>`:''}
 <p>ROIS TRADE revisa las piezas y gestiona la publicación de cada subasta.</p></section></main>`;
 if(!data.lots.length||selected)$('#sales').before($('#collections'));
 $('#status').textContent=message;auctionList(data);
 const pick=$('#collection');
 if(pick){
  if(selected)pick.value=selected;
  const draw=()=>{$('#pieces').innerHTML=data.pieces.filter(p=>p.collection===pick.value).map(p=>'<article>'+esc(p.name)+' · '+esc(p.reference)+'</article>').join('')||'<p>Sin activos registrados.</p>'};
  draw();pick.onchange=()=>{host.querySelector('[data-op=pieceAdd]').reset();draw()};
 }
 for(const form of host.querySelectorAll('form'))form.onsubmit=async e=>{
  e.preventDefault();const op=form.dataset.op,fields=Object.fromEntries(new FormData(form)),msg=form.querySelector('p'),group=pick?.value;
  const controls=host.querySelectorAll('fieldset,select');controls.forEach(c=>c.disabled=true);msg.textContent='Guardando…';
  let saved=false;
  try{
   if(op==='pieceAdd'){fields.photo=await image(fields.photo);fields.collection=group}
   const result=await api(op,fields);saved=true;
   await dashboard(op==='collectionAdd'?result.id:group,op==='collectionAdd'?'Colección creada.':'Activo guardado.');
   $('#status').scrollIntoView({block:'center'});
  }catch(err){msg.textContent=saved?'Guardado. Recarga para actualizar el panel.':err.message}
  finally{controls.forEach(c=>c.disabled=false)}
 };
 let pending=false;const current=version;
 async function refresh(){
  if(pending||document.hidden)return;pending=true;
  try{const d=await api('read');if(current===version)auctionList(d)}
  catch{if(current===version)$('#stamp').textContent='Sin actualizar. Intenta de nuevo.'}
  finally{pending=false}
 }
 $('#refresh').onclick=refresh;timer=setInterval(refresh,20000);
}
$('#logout').onclick=async()=>{clearInterval(timer);localStorage.removeItem(key);try{await api('logout')}finally{location.replace('/subastas/?acceso=socios')}};
if(invite||!session)login();else dashboard().catch(()=>login('No se pudo cargar el panel. Recarga o solicita otro enlace.'));
