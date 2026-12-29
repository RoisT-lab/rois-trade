const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mx=n=>'$'+n.toLocaleString('es-MX')+' MXN';
const date=n=>new Date(n).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'});
const local=n=>n?new Date(n-new Date(n).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const minimum=l=>l.top?l.top+l.step:l.opening;
export function mount(host,token,admin=false,practice=false,guest=false,openPanel,invite){
 const box=document.createElement('div');host.replaceChildren(box);
 const root=box.attachShadow({mode:'open'});
 root.innerHTML=`<link rel="stylesheet" href="/subastas/coleccion.css?v=salon2"><link rel="stylesheet" href="/subastas/salas.css?v=1"><main>
 <header><div><small>${practice?'COLECCIONISTA · PRUEBA':'VENTA PRIVADA'}</small><h1>Galería privada</h1></div>
 <div class="actions">${admin?'<button id="panel">Panel privado</button>':''}<button id="refresh">Actualizar</button></div></header>
 <div id="filter"></div><div id="practice-tools"></div><p id="message" role="status">Consultando la colección…</p><div id="gallery"></div>
 <dialog aria-labelledby="title"></dialog></main>`;
 const el=s=>root.querySelector(s),gallery=el('#gallery'),dialog=el('dialog');
 const scope=admin?new URLSearchParams(location.search).get('coleccion'):null;
 let data,offset=0,busy=false,serial=0,last='',selected,photoCache=new Map();
 const now=()=>Date.now()+offset;
 const phase=l=>l.phase==='draft'?'Borrador':l.phase==='cancelled'?'Cancelada':now()<l.starts?'Programada':now()>=l.ends?'Cerrada':'En puja';
 async function api(op,p={}){
  return token.auth('sales',{...p,op});
 }
 const msg=t=>el('#message').textContent=t;
 function tick(){
  root.querySelectorAll('[data-time]').forEach(e=>{
   const l=data.lots.find(x=>x.id===e.dataset.time);
   if(!l)return;
   const remaining=Math.max(0,Math.ceil(((now()<l.starts?l.starts:l.ends)-now())/1000));
   const clock=[Math.floor(remaining/3600),Math.floor(remaining/60)%60,remaining%60].map(x=>String(x).padStart(2,'0')).join(':');
   e.textContent=remaining?(now()<l.starts?'Abre en ':'Cierra en ')+clock:'Puja cerrada';
  });
  if(selected&&['live','practice'].includes(selected.phase)&&dialog.open&&el('#offer')&&now()>=selected.ends){el('#offer').disabled=true;el('#error').textContent='La puja ya cerró.'}
 }
 function photo(img,item,l){
  const path=item.photo||item.bike,key=path==='custom'?(item.bike||l.id):path;
  if(!photoCache.has(key))photoCache.set(key,api('photo',{photo:path,bike:item.bike,id:l?.id}).then(v=>v.src).catch(()=>{photoCache.delete(key);return ''}));
  photoCache.get(key).then(src=>{if(src&&(src.startsWith('data:image/')||src==='/subastas/atelier.webp'))img.src=src;else img.hidden=true});
 }
 function render(){
  const current=data.catalog.find(b=>b.collection===scope);
  el('h1').textContent=admin?(current?.brand||'Subastas privadas'):(data.lots[0]?.detail.brand||data.brand);
  if(admin){
   const collections=new Map(data.catalog.map(b=>[b.collection,b]));
   el('#filter').innerHTML='<label>Filtrar por socio y colección<select><option value="">Todas las colecciones</option>'+Array.from(collections.values(),b=>`<option value="${esc(b.collection)}">${esc(b.brand)} · ${esc(b.title)}</option>`).join('')+'</select></label>';
   const select=el('#filter select');select.value=scope||'';
   select.onchange=()=>{const q=new URLSearchParams({vista:'subastas'});if(select.value){q.set('coleccion',select.value);q.set('socio',collections.get(select.value).partner)}location.search=q};
  }
  const shared=data.lots.find(l=>l.phase==='practice'&&phase(l)==='En puja');
  if(admin){
   el('#panel').textContent=scope?'Volver a la colección':'Socios y activos';
   el('#practice-tools').hidden=!!scope&&scope!=='original';
   const tools=el('#practice-tools');
   tools.innerHTML=`<details ${shared||tools.querySelector('details')?.open?'open':''}><summary>Subasta de prueba</summary>
     <small>SIMULACIÓN · MOTO CONCEPTUAL</small><h3>${esc(data.practiceName)}</h3>
     <p>Simulación sin cargos. Salida $300,000 MXN · Incremento $5,000 MXN. Cada puja en el último minuto añade 60 segundos.</p>
     ${shared?`<b data-time="${shared.id}"></b><div class="actions"><button class="gold" id="invite">Invitar por correo</button><button id="stop">Finalizar prueba</button></div>`:
     '<div class="actions"><button class="gold" id="start">Iniciar subasta de prueba</button></div>'}
    </details>`;
   if(shared){

    el('#invite').onclick=()=>invite(shared.id);
    el('#stop').onclick=()=>action('stopPractice',shared.detail,shared);
   }else el('#start').onclick=()=>action('startPractice',{name:data.practiceName});
  }
  if(guest&&data.lots[0]?.detail.practice)el('header small').textContent='PRUEBA COMPARTIDA';
  const lots=data.lots.filter(l=>(!admin||l.phase!=='practice'||l.id===shared?.id)&&(!scope||(l.detail.collection||'original')===scope));
  const items=lots.map(l=>({item:l.detail,l}));
  for(const item of data.catalog)if((!scope||item.collection===scope)&&!items.some(({l})=>l&&(admin?l.bike===item.bike&&(['En puja','Programada','Borrador'].includes(phase(l))):l.detail.photo===item.bike)))items.push({item});
  const active=lots.filter(l=>phase(l)==='En puja').length;
  gallery.innerHTML=`<div class="summary"><h2>${admin?'Inventario':'Tu selección'}</h2><span>${active} en puja · Horarios en tu zona local</span></div>
  <p>${guest&&data.lots[0]?.detail.practice&&data.canBid?'Estás pujando con otros invitados. Simulación sin pagos ni compromiso de compra.':guest&&!data.canBid?'Invitación de consulta. Solo puedes ver este lote.':guest?'Invitación personal. Revisa las condiciones del lote antes de confirmar una oferta.':practice?'Simulación sin cobros. Elige Hacer oferta para pujar con dinero ficticio.':admin?'Prepara el lote y publícalo para invitar a coleccionistas.':'Las piezas en exhibición son ilustrativas. Para pujar, elige un lote abierto y revisa sus condiciones.'}</p><div class="grid"></div>`;
  if(!items.length)el('.grid').innerHTML=admin?'<a class="next" href="/app/?vista=inmuebles">Cargar un activo →</a>':'<p>Sin lotes disponibles.</p>';
  items.forEach(({item:b,l},i)=>{
   const status=l?phase(l):'Exhibición',open=status==='En puja',scheduled=status==='Programada',draft=status==='Borrador';
   const card=document.createElement('article');
   card.innerHTML=`<div class="cover"><img alt="${esc(b.name)}"><span>${b.practice?"PRUEBA · ":""}${status}</span></div><section>
   <small>${esc(b.brand||'Colección privada')} &nbsp; / &nbsp; ${esc([b.title,b.reference,b.year,b.location].filter(Boolean).join(' · '))}</small>
   <h3>${esc(b.name)}</h3><p>${esc([b.unit,b.story].filter(Boolean).join(' · '))}</p>
   ${l?`<div class="price"><small>${l.top?'MEJOR OFERTA':'SALIDA'}</small><strong>${mx(l.top||l.opening)}</strong>
   <p>${l.total} pujas · Incremento mínimo ${mx(l.step)}</p></div>
   ${open||scheduled?`<b data-time="${l.id}"></b>`:''}
   <p>${scheduled||draft?'Inicio '+date(l.starts)+' · ':''}Cierre ${date(l.ends)}</p>
   ${l.mine?`<p class="mine">Tu oferta ${mx(l.mine)} · ${status==='Cancelada'?'Sin efecto':l.mine===l.top?(status==='Cerrada'?'Mejor oferta al cierre':'Vas en primer lugar'):'Superada'}</p>`:''}
   <details><summary>Condiciones</summary><p>${esc(l.terms)}</p></details>`:''}
   <div class="actions">${admin?(!l||draft?`<button data-do="edit">${draft?'Editar':'Preparar lote'}</button>${draft?'<button class="gold" data-do="publish">Publicar</button>':''}`:`<button data-do="history">Ver pujas</button>${b.practice?(open?'<button class="gold" data-do="invite">Invitar coleccionistas</button>':''):open||scheduled?'<button class="gold" data-do="invite">Invitar coleccionistas</button><button data-do="cancel">Cancelar venta</button>':''}`):guest&&!data.canBid?'<small>Solo consulta</small>':open&&(!l.mine||l.mine!==l.top)?'<button class="gold" data-do="bid">Hacer oferta</button>':practice&&open?'<button data-do="rival">Simular puja rival</button>':''}</div></section>`;
   el('.grid').append(card);photo(card.querySelector('img'),b,l);
   card.querySelectorAll('[data-do]').forEach(btn=>btn.onclick=()=>action(btn.dataset.do,b,l));
  });
  tick();
 }
 async function refresh(force=false){
  if(!box.isConnected||busy)return;if(!force&&dialog.open){if(guest)await api('read').catch(()=>{});return}
  const seq=++serial;
  try{
   const v=await api('read');if(seq!==serial||!box.isConnected||dialog.open)return;
   offset=v.now-Date.now();data=v;
   const key=JSON.stringify([v.catalog.map(b=>b.bike),v.lots.map(l=>[l.id,l.updated,l.top,phase(l)])]);
   if(force||last!==key){render();last=key}
   if(el('#message').dataset.failed||el('#message').textContent.startsWith('Consultando'))msg('');
   delete el('#message').dataset.failed;
  }catch(e){msg('Sin actualizar. '+e.message);el('#message').dataset.failed='1'}
 }
 function action(op,b,l){
  if(op==='invite'){invite(l.id);return}
  if(op==='rival'){
   api('rival',{id:l.id}).then(()=>{msg('Otro coleccionista simulado superó tu oferta.');refresh(true)}).catch(e=>msg(e.message));return;
  }
  selected=l;
  const titles={startPractice:'Iniciar prueba',stopPractice:'Finalizar prueba',edit:'Preparar lote',publish:'Publicar venta',cancel:'Cancelar venta',history:'Registro de pujas',bid:'Hacer oferta'};
  dialog.innerHTML=`<form><small>${esc(b.name)}</small><h2 id="title">${titles[op]}</h2>
  ${op==='startPractice'?`<p>El reloj empieza al confirmar. Después podrás generar una invitación por participante. Las ofertas no generan cargos.</p><label>Duración en minutos<select name="minutes" style="background:#0d141f;color:white;padding:10px;margin-left:10px"><option>15</option><option selected>30</option><option>60</option><option>120</option></select></label>`:op==='stopPractice'?'<p>Se cerrarán las pujas y las invitaciones dejarán de funcionar. Se conservará el historial de la prueba.</p>':op==='edit'?`<label>Unidad y condición verificadas<input name="unit" maxlength="100" required value="${esc(b.unit||b.reference)}" placeholder="Referencia y estado de conservación"></label>
  <div class="pair"><label>Salida en MXN<input inputmode="numeric" name="opening" type="number" min="1" max="999999999" required value="${l?.opening||''}"></label><label>Incremento en MXN<input inputmode="numeric" name="step" type="number" min="1" max="999999999" required value="${l?.step||''}"></label></div>
  <label>Inicio · hora local<input name="starts" type="datetime-local" required value="${local(l?.starts)}"></label><label>Cierre · hora local<input name="ends" type="datetime-local" required value="${local(l?.ends)}"></label>
  <label>Condiciones de venta<textarea name="terms" required minlength="10" maxlength="2500" placeholder="Impuestos, entrega, vigencia y adjudicación">${esc(l?.terms)}</textarea></label>`:
  op==='history'?'<div id="history">Consultando…</div>':op==='cancel'?'<p>La venta se cerrará sin adjudicación. Se conservará el registro de las pujas.</p>':
  `<p>${esc(b.unit)}</p><p>Inicio ${date(l.starts)} · Cierre ${date(l.ends)}</p><p>${esc(l.terms)}</p>
  ${op==='publish'?`<p>Salida ${mx(l.opening)} · Incremento ${mx(l.step)}</p><p>Garantía por transferencia · 5 % de salida (${mx(l.opening*5/100)}). Las pujas del último minuto añaden 60 segundos. El ganador paga la diferencia. Incluye plazos de pago y devolución en las condiciones.</p><label><input type="checkbox" required> Verifiqué la cuenta receptora, la unidad, la autorización de venta y las condiciones. Publicar en privado. El lote permanecerá oculto hasta que asigne invitaciones.</label>`:
  `<b data-time="${l.id}"></b><label>Oferta en MXN · mínimo ${mx(minimum(l))}<input type="number" name="amount" ${practice||b.practice?'value="'+minimum(l)+'"':''} min="${minimum(l)}" max="999999999" required inputmode="numeric"></label><label><input type="checkbox" required> ${practice||b.practice?'Entiendo que es una puja de prueba.':guest?'Soy el destinatario de la invitación y acepto las condiciones de la venta.':'Acepto las condiciones y autorizo compartir mi correo con administración para esta venta.'}</label>`}`}
  <p id="error" role="alert"></p><div class="actions"><button type="button" id="close">Volver</button>${op==='history'?'':`<button class="gold" id="offer">${op==='edit'?'Guardar borrador':op==='bid'?'Confirmar oferta':titles[op]}</button>`}</div></form>`;
  if(op==='bid'){
   const amount=el('[name=amount]');
   const shortcuts=document.createElement('div');shortcuts.className='quick-bids';
   for(const [label,value] of [['Mínimo',minimum(l)],['+1 incremento',minimum(l)+l.step],['+2 incrementos',minimum(l)+2*l.step]]){
    if(value>999999999)continue;
    const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.title=mx(value);
    btn.onclick=()=>{amount.value=value;amount.dispatchEvent(new Event('input'))};
    shortcuts.append(btn);
   }
   amount.closest('label').after(shortcuts);
   el('#title').tabIndex=-1;el('#title').autofocus=true;
  }
  dialog.showModal();dialog.scrollTop=0;tick();el('#close').onclick=()=>dialog.close();
  if(op==='history')api('history',{id:l.id}).then(v=>{if(selected===l&&el('#history'))el('#history').innerHTML=v.results.map((r,i)=>`<p>${i?'':phase(l)==='Cerrada'?'Mejor oferta al cierre · ':''}<strong>${mx(r.amount)}</strong><br>${esc(r.contact)} · ${date(r.placed)}</p>`).join('')||'Sin ofertas.'}).catch(e=>el('#error').textContent=e.message);
  el('form').onsubmit=async e=>{
   e.preventDefault();if(busy||op==='history')return;
   const f=Object.fromEntries(new FormData(e.target)),args={id:l?.id,updated:l?.updated};
   if(op==='edit')Object.assign(args,f,{bike:l?.bike||b.bike,opening:+f.opening,step:+f.step,starts:Date.parse(f.starts),ends:Date.parse(f.ends)});
   if(op==='startPractice')args.minutes=Number(f.minutes);
   if(op==='bid')Object.assign(args,{amount:+f.amount,accept:true});
   busy=true;el('#offer').disabled=true;el('#close').disabled=true;
   try{
    const result=await api(op==='edit'?'save':op,args);
    if(op==='startPractice'){dialog.close();invite(result.id);return}
    dialog.close();msg(op==='stopPractice'?'Prueba finalizada.':op==='bid'?'Oferta registrada por '+mx(args.amount)+'.':op==='edit'?'Borrador guardado.':op==='publish'?'Lote privado. Selecciona Invitar para asignar accesos.':'Venta cancelada.');
   }catch(err){el('#error').textContent=err.message}
   finally{busy=false;el('#offer').disabled=false;el('#close').disabled=false;if(!dialog.open)tick()}
  };
 }
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 dialog.onclose=()=>{selected=null;refresh(true)};

 if(admin)el('#panel').onclick=openPanel;
 el('#refresh').onclick=()=>refresh(true);
 refresh(true);
 let count=0;
 const timer=setInterval(()=>{if(!box.isConnected){clearInterval(timer);return}tick();if(!document.hidden&&((++count%(data?.lots.some(l=>l.phase==='practice'&&phase(l)==='En puja')?3:8)===0)||(data&&data.lots.some(l=>[l.starts,l.ends].some(t=>now()>=t&&now()-t<1100)))))refresh()},1000);
}
