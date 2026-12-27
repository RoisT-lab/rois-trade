const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=n=>new Date(n).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'});
export async function mount(host,token,_admin,_practice,_guest,_panel,_invite,selectedLot){
 const box=document.createElement('div');
 host.replaceChildren(box);
 const root=box.attachShadow({mode:'open'});
 root.innerHTML=`<link rel="stylesheet" href="/subastas/coleccion.css?v=mobile1"><style>
 select{width:100%;font:inherit;background:#0d141f;color:inherit;padding:12px;border:1px solid #ffffff50;border-radius:7px}
 .row{border-top:1px solid var(--line);padding:18px 0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
 .row strong{overflow-wrap:anywhere;font-size:16px}.row div{min-width:0}h2{margin:20px 0}
 .pin{font-size:clamp(22px,4vw,34px);letter-spacing:.12em;font-variant-numeric:tabular-nums}
 #output:not(:empty){background:#172c4b;padding:20px;border-radius:10px;margin-top:12px}#output textarea{font-size:16px}
 </style><main><header><div><small>ACCESO PRIVADO</small><h1>Invitaciones</h1></div></header>
 <p>Genera un código por coleccionista. En las pruebas, las pujas son simuladas. En las ventas, el código permite pujar a nombre del correo indicado. Compártelo solo con su destinatario.</p>
 <form><label>Subasta<select name="lot" required></select></label>
 <label>Correo del coleccionista<input name="contact" type="email" placeholder="nombre@ejemplo.com" required maxlength="254"></label>
 <div class="actions"><button class="gold" disabled>Generar código numérico</button></div></form>
 <p id="status" role="status">Cargando…</p><div id="output" aria-live="polite"></div>
 <h2>Historial de acceso</h2><div id="list"></div></main>`;
 const el=s=>root.querySelector(s),form=el('form'),status=el('#status'),output=el('#output');
 let busy=false,shown='';
 async function api(op,p={}){
  return token.auth('sales',{...p,op});
 }
 async function load(){
  const {lots,items,now}=await api('invitations'),old=el('select').value||selectedLot;
  if(selectedLot&&!lots.some(l=>l.id===selectedLot)){
   form.hidden=true;status.textContent='El lote ya no está disponible. Vuelve a Subastas para consultar el estado.';
  }
  if(selectedLot)lots.splice(0,lots.length,...lots.filter(l=>l.id===selectedLot));
  el('select').innerHTML=lots.map(l=>`<option data-mode="${l.phase}" value="${esc(l.id)}">${l.phase==="practice"?"PRUEBA":"VENTA"} · ${esc(l.title)} · ${esc(l.unit)} · Cierre ${date(l.ends)}</option>`).join('');
  if(lots.some(l=>l.id===old))el('select').value=old;
  form.hidden=!lots.length;el('form button').disabled=!lots.length;
  if(!lots.length&&!selectedLot)status.textContent='En Subastas, inicia una prueba o publica una venta para generar códigos.';
  el('#list').innerHTML=items.map(i=>{
   const state=i.revoked?'Revocada':i.phase==='cancelled'?'Cancelada':i.ends<=now?'Vencida':i.last_used?'Usada · vigente':'Vigente';
   return `<div class="row"><div><small>${i.phase==="practice"?"PRUEBA":"VENTA"} · ${state}</small><strong>${esc(i.contact)}</strong><p>${esc(i.title)} · Emitida ${date(i.issued)} · Cierre ${date(i.ends)}</p>${i.last_used?'<p>Último acceso '+date(i.last_used)+'</p>':''}</div>
    ${!i.revoked&&i.phase!=='cancelled'&&i.ends>now?'<button data-id="'+esc(i.id)+'">Revocar</button>':''}</div>`;
  }).join('')||'<p>Aquí aparecerán las invitaciones generadas.</p>';
  el('#list').querySelectorAll('button').forEach(b=>b.onclick=async()=>{
   if(busy)return;
   if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent='Confirmar revocación';return}
   busy=true;b.disabled=true;
   try{
    await api('revoke',{id:b.dataset.id});
    if(shown===b.dataset.id)output.replaceChildren();
    status.textContent='Acceso revocado. Las pujas anteriores se conservan.';await load();
   }catch(e){status.textContent=e.message;b.disabled=false}finally{busy=false}
  });
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  const contact=form.elements.contact.value.trim(),id=el('select').value;
  busy=true;el('form button').disabled=true;
  try{
   const practice=el('select').selectedOptions[0].dataset.mode==='practice';
   const result=await api('invite',{id,contact,practice});shown=result.id;
   output.innerHTML=`<small>${practice?"Prueba":"Venta"} · Código para ${esc(contact)}</small><strong class="pin">${result.pin}</strong>
    <p>Cópialo ahora. El código solo se muestra al generarlo y vence al cerrar la subasta.</p>
    <textarea readonly aria-label="Invitación para copiar"></textarea>
    <div class="actions"><button class="gold" id="copy">Copiar invitación</button><button id="hide">Ocultar código</button></div>`;
   const note=el('textarea');
   note.value='ROIS TRADE · '+(practice?'Subasta de prueba compartida. Sin cobros ni compromiso de compra.':'Invitación personal a una subasta privada')+'\n' + location.origin + '/invitacion/\nCódigo personal: '+result.pin+'\nNo compartas este código.';
   if(navigator.share){
    const share=document.createElement('button');share.className='gold';share.textContent='Compartir invitación';
    share.onclick=async()=>{try{await navigator.share({title:'Invitación privada · ROIS TRADE',text:note.value})}catch(e){if(e.name!=='AbortError')status.textContent='Usa Copiar invitación para compartirla.'}};
    el('#copy').before(share);
   }
   el('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(note.value);el('#copy').textContent='Invitación copiada'}catch{note.focus();note.select();status.textContent='Texto seleccionado. Usa Copiar en tu dispositivo.'}};
   el('#hide').onclick=()=>output.replaceChildren();
   status.textContent='Código generado. No se envió ningún correo.';form.elements.contact.value='';
   await load();
  }catch(e){status.textContent=e.message}finally{busy=false;el('form button').disabled=false}
 };
 try{status.textContent='';await load()}catch(e){status.textContent=e.message}
}
