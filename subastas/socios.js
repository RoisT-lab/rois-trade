const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(partner,collection)=>'?'+new URLSearchParams({vista:'subastas',socio:partner,coleccion:collection});
export async function image(file){
 if(!file.size||file.size>20000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Selecciona una foto JPG, PNG o WebP de hasta 20 MB.');
 const bitmap=await createImageBitmap(file).catch(()=>{throw Error('No se pudo leer la fotografía.')});
 try{
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  for(const size of [1600,1200,900]){
   const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
   c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);
   const data=c.toDataURL('image/jpeg',0.82);
   if(data.length<1250000)return data;
  }
  throw Error('Selecciona una foto más pequeña.');
 }finally{bitmap.close()}
}
export async function directory(desk,auth,assets=false){
 const api=(op,data={})=>auth('sales',{...data,op});
 const url=new URL(location.href);
 let pid=url.searchParams.get('socio'),cid=url.searchParams.get('coleccion');
 const field=(name,label,max,extra='required')=>`<label>${label}<input name="${name}" maxlength="${max}" ${extra}></label>`;
 const form=(op,title,body,save)=>`<details><summary>${title}</summary><form data-op="${op}">${body}<button>${save}</button><p role="alert"></p></form></details>`;
 async function render(note=''){
  const [{partners,collections},{catalog,lots}]=await Promise.all([api('directory'),api('read')]);
  const partner=partners.find(p=>p.id===pid)||partners[0];pid=partner.id;
  const list=collections.filter(c=>c.partner===pid),collection=list.find(c=>c.id===cid)||list[0];cid=collection?.id;
  url.searchParams.set('socio',pid);if(cid)url.searchParams.set('coleccion',cid);else url.searchParams.delete('coleccion');
  history.replaceState(null,'',url);
  const pieces=catalog.filter(b=>b.collection===cid),count=lots.filter(l=>(l.detail.collection||'original')===cid&&l.phase==='draft').length;
  const options=(all,id)=>all.map(o=>`<option value="${esc(o.id)}" ${o.id===id?'selected':''}>${esc(o.name||o.title)}</option>`).join('');
  desk.innerHTML=`<div class="registry"><p class="tag">DIRECTORIO PRIVADO</p><h1>${assets?'Activos estratégicos':'Socios comerciales'}</h1><p>Elige un socio para gestionar sus colecciones.</p>
  <p role="status">${esc(note)}</p>
  <section><h2>Socio comercial</h2>
  <label>Titular seleccionado<select id="partner">${options(partners,pid)}</select></label>
  <p>${esc([partner.contact,partner.email].filter(Boolean).join(' · '))}</p>
  ${partner.email?`<p>Acceso · ${({sent:'Invitación enviada',used:'Activado',pending:'Envío pendiente',failed:'Envío sin confirmar',expired:'Enlace vencido'})[partner.invitation]||'Sin invitación'}</p>
    <form data-op="partnerInvite"><button>${partner.invitation?'Reenviar invitación':'Enviar invitación'}</button><p role="alert"></p></form>`:''}
  ${form('partnerAdd','+ Nuevo socio',field('name','Nombre o alias privado',100)+field('contact','Persona de contacto',100)+field('email','Correo de contacto',254,'type="email" required')+'<p>Al registrar al socio se enviará un enlace privado de un solo uso a este correo. Verifica la dirección antes de guardar.</p>','Registrar socio y enviar invitación')}
</section>
  <section><h2>Colecciones de ${esc(partner.name)}</h2>
  ${cid?`<label>Colección seleccionada<select id="collection">${options(list,cid)}</select></label>`:'<p>Crea la primera colección para cargar piezas.</p>'}
  ${form('collectionAdd','+ Nueva colección',field('name','Nombre de la colección',100),'Crear colección')}</section>
  ${cid?`<section><h2>${esc(collection.title)}</h2><p>${pieces.length} piezas · ${count} lotes en borrador</p>
  ${form('pieceAdd','+ Dar de alta activo',field('name','Nombre del activo',100)+field('reference','Referencia única en la colección',60)+field('year','Año (opcional)',4,'inputmode="numeric" pattern="[0-9]{4}"')+field('location','Ubicación general · sin dirección exacta',90)+'<label>Descripción y estado<textarea name="story" required maxlength="1500"></textarea></label><label>Fotografía · JPG, PNG o WebP, hasta 20 MB<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label>','Guardar activo')}
  ${pieces.length?`<a class="primary" href="${link(pid,cid)}">Organizar subastas privadas →</a><p>Prepara cada lote, define los importes y horarios, publica y selecciona los coleccionistas autorizados.</p><ul>${pieces.map(b=>'<li>'+esc(b.name)+' · '+esc(b.reference||b.year)+'</li>').join('')}</ul>`:''}</section>`:''}</div>`;
  const fresh=url.searchParams.get('nuevo')==='socio';
  const add=desk.querySelector('[data-op=partnerAdd]').closest('details');
  const section=add.parentElement;
  section.before(add);
  if(fresh){add.open=true;url.searchParams.delete('nuevo');history.replaceState(null,'',url)}
  if(!fresh&&!cid)desk.querySelector('[data-op=collectionAdd]').closest('details').open=true;
  if(!fresh&&cid&&(!pieces.length||(assets&&!note)))desk.querySelector('[data-op=pieceAdd]').closest('details').open=true;
  const pick=desk.querySelector('#partner'),group=desk.querySelector('#collection');
  const change=()=>{const q=new URLSearchParams({vista:assets?'inmuebles':'panel',socio:pick.value});if(group&&pick.value===pid)q.set('coleccion',group.value);location.search=q};
  pick.onchange=change;if(group)group.onchange=change;
  const photo=desk.querySelector('input[type=file]');
  if(photo){
   const preview=document.createElement('img');preview.alt='Vista previa de la pieza';
   photo.onchange=()=>{
    if(preview.src)URL.revokeObjectURL(preview.src);
    preview.remove();
    if(photo.files[0]&&photo.files[0].size<=20000000){
     preview.src=URL.createObjectURL(photo.files[0]);
     preview.onload=()=>URL.revokeObjectURL(preview.src);
     preview.onerror=()=>{URL.revokeObjectURL(preview.src);preview.remove()};
     photo.after(preview);
    }
   };
  }
  desk.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{
   e.preventDefault();
   const op=f.dataset.op,msg=f.querySelector('[role=alert]'),data=Object.fromEntries(new FormData(f));
   if(op==='partnerInvite'&&!confirm('¿Enviar un nuevo enlace a '+partner.email+'? El enlace anterior dejará de funcionar.'))return;
   if(f.querySelector('button').disabled)return;
   desk.querySelectorAll('button,select').forEach(b=>b.disabled=true);msg.textContent='Guardando…';
   let saved=false;
   try{
    if(op==='pieceAdd')data.photo=await image(data.photo);
    const result=await api(op,{...data,partner:pid,collection:cid});saved=true;
    if(op==='partnerAdd'){pid=result.id;cid=null}
    if(op==='collectionAdd')cid=result.id;
    if(op==='partnerAdd'||op==='partnerInvite'){
     await render((op==='partnerAdd'?'Socio registrado. ':'')+(result.sent?'Invitación aceptada para envío.':'Envío sin confirmar. Revisa la dirección e intenta reenviar la invitación.'));
    }else await render(({collectionAdd:'Colección creada',pieceAdd:'Pieza guardada'})[op]+': '+data.name);
    desk.scrollIntoView({block:'start'});
   }catch(err){msg.textContent=saved?'Guardado. Recarga para consultar los cambios.':err.message;desk.querySelectorAll('button,select').forEach(b=>b.disabled=false)}
  });
 }
 await render();
}
