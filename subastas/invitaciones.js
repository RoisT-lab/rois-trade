const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=n=>new Date(n).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'});
export async function mount(host,token,_admin,_practice,_guest,_panel,_invite,selectedLot){
 const box=document.createElement('div');
 host.replaceChildren(box);
 const root=box.attachShadow({mode:'open'});
 root.innerHTML=`<link rel="stylesheet" href="/subastas/coleccion.css?v=salon2"><style>
 select{width:100%;font:inherit;background:#0d141f;color:inherit;padding:12px;border:1px solid #ffffff50;border-radius:7px}
 .row{border-top:1px solid var(--line);padding:18px 0;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
 .row strong{overflow-wrap:anywhere;font-size:16px}.row div{min-width:0}h2{margin:20px 0}
 .pin{font-size:clamp(22px,4vw,34px);letter-spacing:.12em;font-variant-numeric:tabular-nums}
 #output:not(:empty){background:#101b29;padding:20px;border-radius:3px;margin-top:12px}#output textarea{font-size:16px}
 </style><main><header><div><small>ACCESO PRIVADO</small><h1>Invitaciones</h1></div></header>
 <p>El lote permanece oculto para quienes no tengan una invitación. Comparte cada enlace únicamente con su destinatario.</p>
 <label>Subasta privada<select id="lot"></select></label><p id="info"></p>
 <form id="add"><label>Nuevo coleccionista<input name="contact" required type="email" maxlength="254" placeholder="nombre@ejemplo.com"></label><button>Guardar en directorio</button></form>
 <form id="assign" hidden><h2>Seleccionar coleccionistas</h2><div id="people"></div>
 <button class="gold">Crear invitaciones</button></form>
 <p id="status" role="status"></p><div id="output"></div>
 <h2>Historial de acceso</h2><div id="list"></div></main>`;
 const el=s=>root.querySelector(s),select=el('#lot'),status=el('#status'),output=el('#output');
 const api=(op,data={})=>token.auth('sales',{op,...data});
 let busy=false,data;
 const mode=b=>b?'Ver y pujar':'Solo ver';
 function render(){
  const {contacts,items,lots,now}=data,id=select.value;
  const list=items.filter(i=>!id||i.lot===id);
  const available=contacts.filter(c=>!list.some(i=>!i.revoked&&i.contact===c));
  el('#assign').hidden=!id||!available.length;
  el('#info').textContent=!id?'Publica un lote privado o inicia una prueba para invitar.':!contacts.length?'Añade un correo al directorio. Guardarlo no concede acceso.':!available.length?'Todos los contactos tienen acceso. Para cambiar un permiso, revoca la invitación y crea otra.':'Marca los destinatarios y asigna un permiso a cada uno.';
  el('#people').innerHTML=available.map(c=>`<div class="row"><label style="overflow-wrap:anywhere"><input type="checkbox" value="${esc(c)}"> ${esc(c)}</label><select style="max-width:180px" aria-label="Permiso de ${esc(c)}"><option value="view">Solo ver</option><option value="bid">Ver y pujar</option></select></div>`).join('');
  el('#list').innerHTML=list.map(i=>{
   const state=i.revoked?'Revocada':i.phase==='cancelled'?'Cancelada':i.ends<=now?'Vencida':i.last_used?'Activada':'Vigente';
   return `<div class="row"><div><small>${state} · ${mode(i.can_bid)}</small><strong style="display:block">${esc(i.contact)}</strong><p>${esc(i.title)} · Cierre ${date(i.ends)}</p></div>
    ${!i.revoked&&i.phase!=='cancelled'&&i.ends>now?'<button data-id="'+esc(i.id)+'">Revocar</button>':''}</div>`;
  }).join('')||'<p>Sin invitaciones.</p>';
  el('#list').querySelectorAll('button').forEach(b=>b.onclick=()=>{
   if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent='Confirmar revocación';return}
   run(async()=>{await api('revoke',{id:b.dataset.id});output.querySelectorAll('section').forEach(s=>{if(s.dataset.id===b.dataset.id)s.remove()});status.textContent='Acceso revocado. Se conservan las pujas anteriores.';await load()})
  })
 }
 async function load(){
  const old=select.value||selectedLot;
  data=await api('invitations');
  if(selectedLot)data.lots=data.lots.filter(l=>l.id===selectedLot);
  select.innerHTML=data.lots.map(l=>`<option value="${esc(l.id)}">${l.phase==='practice'?'Prueba':'Venta'} · ${esc(l.title)} · ${esc(l.unit)} · ${date(l.ends)}</option>`).join('');
  if(data.lots.some(l=>l.id===old))select.value=old;
  render()
 }
 async function run(fn){
  if(busy)return;busy=true;select.disabled=true;status.textContent='Procesando…';
  try{await fn()}catch(e){status.textContent=e.message}finally{busy=false;select.disabled=false}
 }
 select.onchange=()=>{output.replaceChildren();status.textContent='';render()};
 el('#add').onsubmit=e=>{
  e.preventDefault();run(async()=>{
   await api('collectorAdd',{contact:el('[name=contact]').value.trim()});el('#add').reset();await load();status.textContent='Guardado en el directorio. Sin cambios de acceso.'
  })
 };
 function show(result,contact,canBid,practice){
  const box=document.createElement('section');box.dataset.id=result.id;
  box.innerHTML=`<strong style="overflow-wrap:anywhere">${esc(contact)} · ${mode(canBid)}</strong><textarea readonly aria-label="Invitación"></textarea><div class="actions"><button>Copiar invitación</button><button>Ocultar</button></div>`;
  const note=box.querySelector('textarea'),[copy,hide]=box.querySelectorAll('button');
  note.value='ROIS TRADE · '+(practice?'Simulación sin cobros':'Subasta privada')+' · '+mode(canBid)+'. Activa tu llave personal. No reenvíes el enlace.\n'+location.origin+'/coleccionistas/#activar='+result.activation;
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(note.value);copy.textContent='Copiada'}catch{note.select();status.textContent='Copia el texto seleccionado.'}};
  hide.onclick=()=>box.remove();
  if(navigator.share){const share=document.createElement('button');share.textContent='Compartir';share.onclick=()=>navigator.share({text:note.value}).catch(()=>{});copy.before(share)}
  output.append(box)
 }
 el('#assign').onsubmit=e=>{
  e.preventDefault();
  const id=select.value,practice=data.lots.find(l=>l.id===id)?.phase==='practice';
  const chosen=Array.from(root.querySelectorAll('#people input:checked'),n=>({contact:n.value,canBid:n.closest('.row').querySelector('select').value==='bid'}));
  if(!chosen.length){status.textContent='Selecciona al menos un coleccionista.';return}
  run(async()=>{
   const errors=[];
   for(const {contact,canBid} of chosen){
    try{show(await api('invite',{id,contact,canBid,practice}),contact,canBid,practice)}catch(e){errors.push(contact+' · '+e.message)}
   }
   status.textContent='Invitaciones creadas · '+(chosen.length-errors.length)+'. No se enviaron correos. Guarda los enlaces antes de salir. '+errors.join(' ');
   await load()
  })
 };
 try{await load()}catch(e){status.textContent=e.message}
}
