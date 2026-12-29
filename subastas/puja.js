const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=n=>Number(n).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:Number(n)%1?2:0});
const date=n=>new Date(Number(n)).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'});
const states={pending:'En revisión',verified:'Confirmada',returned:'Devuelta',rejected:'No confirmada'};
const button=(op,title,style='')=>`<button type="button" data-op="${op}" class="${style}">${title}</button>`;
const transfer=(l,kind,cents)=>{
 const row=l.payments.find(x=>x.kind===kind);
 return `<section class="transfer"><span>${kind==='deposit'?'Garantía · 5 % de salida':'Saldo por liquidar'}</span><h2>${money(cents/100)} MXN</h2>
 ${row?`<p>${states[row.state]} · ${esc(row.trace)} ${esc(row.returned)}</p>`:''}
 ${!row||row.state==='rejected'?`<p>Transferencia directa a ${esc(l.beneficiary)}<br>${esc(l.bank)} · CLABE</p><b>${esc(l.clabe)}</b>
 ${button('copy','Copiar CLABE')}<p>${kind==='deposit'?'Si ganas, se descuenta del total. Si no ganas, la administración tramita la devolución según las condiciones del lote. ':''}Transfiere el importe exacto. Administración validará el depósito en su banco.</p>${button(kind,'Ya transferí','primary')}`:''}</section>`;
};
function frame(host){
 const box=document.createElement('div');host.replaceChildren(box);
 const root=box.attachShadow({mode:'open'});
 root.innerHTML='<link rel="stylesheet" href="/subastas/puja.css?v=1"><main></main><aside role="status"></aside><dialog></dialog>';
 return root;
}
function modal(root,title,html,submit,run){
 const d=root.querySelector('dialog');
 d.innerHTML=`<form><h2>${title}</h2>${html}<p role="alert"></p><button class="primary">${submit}</button>${button('close','Volver')}</form>`;
 d.querySelector('[data-op=close]').onclick=()=>d.close();
 d.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const b=d.querySelector('.primary');if(b.disabled)return;b.disabled=true;
  try{await run(Object.fromEntries(new FormData(e.target)));d.close()}catch(e){d.querySelector('p[role]').textContent=e.message}finally{b.disabled=false}
 };
 d.showModal();
}
export async function mount(host,auth){
 const root=frame(host),main=root.querySelector('main'),dialog=root.querySelector('dialog'),toast=root.querySelector('aside');
 const api=(op,args={})=>auth('room',{op,...args});
 const pictures=new Map(),tabs=['Inicio','Explorar','Mis pujas','Favoritos','Perfil'];
 let tab=0,focus,lots=[],delta=0,notice,last='',busy=false,round=0,reading=false;
 const now=()=>Date.now()+delta;
 function say(s){toast.textContent=s;clearTimeout(notice);notice=setTimeout(()=>toast.textContent='',5500)}
 const phase=l=>l.phase==='cancelled'?'Cancelada':l.ends<=now()?'Finalizada':l.starts>now()?'Programada':'En puja';
 const leader=l=>!!l.mine&&l.top===l.mine;
 const price=l=>money(l.top||l.opening);
 const min=l=>l.top?l.top+l.step:l.opening;
 const active=l=>phase(l)==='En puja';
 function tick(){
  for(const e of main.querySelectorAll('time')){
   const left=Math.max(0,Math.ceil((Number(e.dataset.at)-now())/1000));
   e.textContent=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(v=>String(v).padStart(2,'0')).join(':');
   e.classList.toggle('hot',left<=60);
  }
 }
 function room(l){
  const closed=phase(l)==='Finalizada',practice=l.phase==='practice',won=closed&&leader(l),cancel=l.phase==='cancelled';
  const pay=l.deposit&&l.can_bid&&l.bank;
  const badge=cancel?'Cancelada':won?(practice?'Ganaste la prueba':'Ganaste la subasta'):closed?'Finalizada':leader(l)?'Vas en primer lugar':l.mine?'Superaron tu oferta':phase(l);
  const balance=l.payments.find(a=>a.kind==='balance');
  return `<article data-id="${esc(l.id)}"><div class="hero"><img alt="${esc(l.name)}" data-photo><div class="shade"></div>
  <div class="over"><small>${practice?'PRUEBA · SIN CARGOS':'VENTA PRIVADA'}</small>${button('favorite',l.favorite?'★ Guardado':'☆ Guardar')}</div>
  <div class="caption"><h1>${esc(l.name)}</h1>${esc(l.unit)}</div></div>
  <section class="info"><div class="line"><strong class="${leader(l)?'good':''}">${badge}</strong>${!closed&&!cancel?`<div>${active(l)?'Cierra':'Abre'} en <time data-at="${active(l)?l.ends:l.starts}"></time></div>`:''}</div>
  <div class="price">${price(l)} <small>MXN</small></div>
  <p>${l.top?'Mejor oferta':'Precio de salida'} · ${l.total} ${l.total===1?'puja':'pujas'} · ${l.participants} ${l.participants===1?'participante':'participantes'}</p>
  ${l.ceiling&&active(l)?'<p>Tu límite privado · '+money(l.ceiling)+'</p>'+button('stop','Detener puja automática'):''}
  ${!l.can_bid?'<p>Solo consulta</p>':pay&&!closed&&!l.paid?transfer(l,'deposit',l.deposit):pay&&won&&l.paid?`<p>Garantía aplicada · ${money(l.deposit/100)}</p>`+transfer(l,'balance',l.top*100-l.deposit):active(l)?`<div class="buttons">${!leader(l)?button('bid','Pujar desde '+money(min(l)),'primary'):''}${button('auto',l.ceiling?'Modificar límite':'Puja automática')}</div>`:''}
  ${l.paid&&(cancel||closed&&!won)?'<p>Garantía pendiente de devolución · '+money(l.deposit/100)+'</p>':''}
  ${balance?.state==='verified'?'<strong class="good">Pago liquidado</strong>':''}
  <details><summary>Ficha y condiciones</summary><p>${esc(l.story)}</p><p>Inicio ${date(l.starts)} · Cierre ${date(l.ends)} · Hora local</p><p>Incremento · ${money(l.step)}</p><p>${esc(l.terms)}</p>${practice||l.deposit?'<p>Cada puja en el último minuto añade 60 segundos.</p>':''}</details>
  <details><summary>Últimas pujas</summary>${(l.recent||[]).map(b=>`<p>${b.own?'Tú':'Coleccionista'} · ${money(b.amount)} · ${date(b.placed)}</p>`).join('')||'<p>Aún no hay ofertas.</p>'}</details></section></article>`;
 }
 function draw(){
  const filtered=lots.filter(l=>tab===2?(l.mine||l.payments.length):tab===3?l.favorite:true);
  const chosen=lots.find(l=>l.id===focus)||lots[0];
  const cards=filtered.map(l=>`<button class="card" data-op="open" data-id="${esc(l.id)}"><img data-photo alt=""><span><small>${l.phase==='practice'?'Prueba · ':''}${phase(l)}</small><h2>${esc(l.name)}</h2>${price(l)} · ${l.total} pujas ${l.mine?'<p>Tu oferta · '+money(l.mine)+'</p>':''}</span></button>`).join('');
  main.innerHTML=`<header><h2>${tab?tabs[tab]:'ROIS Puja'}</h2>${button('refresh','Actualizar')}</header>
  ${tab===4?`<section><h2>Avisos privados</h2><p>Ofertas superadas, cierres, pagos y apertura de favoritos. En iPhone, activa los avisos desde la app instalada.</p>${button('push','Activar avisos')}${button('off','Desactivar')}<h2>Transferencias</h2>${lots.flatMap(l=>l.payments.map(a=>`<p>${esc(l.name)} · ${a.kind==='balance'?'Saldo':'Garantía'} · ${money(a.cents/100)} · ${states[a.state]}<br>${esc(a.trace)} ${esc(a.returned)}</p>`)).join('')||'<p>Sin movimientos.</p>'}</section>`:!tab&&chosen?room(chosen)+(lots.length>1?button('explore','Ver todas mis invitaciones →'):''):cards||(!tab?'<section><small>Cuenta activa</small><h2>Tu sala privada</h2><p>Cuando recibas una invitación, la subasta aparecerá aquí. Puedes activar los avisos desde Perfil.</p>'+button('practice','Practicar sin cargos')+'</section>':'<p>Sin lotes en esta vista.</p>')}
  <nav>${tabs.map((t,i)=>`<button data-op="tab" data-tab="${i}" aria-current="${tab===i}"><svg viewBox="0 0 24 24"><path d="${['M3 11L12 3 21 11V21H15V14H9V21H3Z','M16 16L22 22 M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10','M3 21L13 11 M8 6L13 1 22 10 17 15Z M14 21H22','M12 2L15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z','M3 21Q3 13 12 13T21 21 M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3'][i]}"/></svg>${t}</button>`).join('')}</nav>`;
  for(const img of main.querySelectorAll('[data-photo]')){
   const id=img.closest('[data-id]').dataset.id;
   if(!pictures.has(id))pictures.set(id,api('image',{id}).then(v=>v.src).catch(()=>{pictures.delete(id)}));
   pictures.get(id).then(src=>{if(src?.startsWith('data:image/')||src==='/subastas/atelier.webp')img.src=src});
  }
  tick();
 }
 async function refresh(force=false){
  const seq=++round;reading=true;
  try{
   const data=await api('list');if(seq!==round)return;
   delta=data.now-Date.now();if(!lots.length){
    const requested=new URLSearchParams(location.search).get('lote');
    focus=data.lots.some(l=>l.id===requested)?requested:data.focus;
   }else if(!data.lots.some(l=>l.id===focus))focus=data.focus;
   const next=JSON.stringify([data.lots,data.lots.map(phase)]);
   if(!force&&next===last)return;
   if(!force&&dialog.open)return;
   const old=lots.find(l=>l.id===focus),current=data.lots.find(l=>l.id===focus);
   if(old&&current&&leader(old)&&!leader(current))say('Superaron tu oferta');
   if(old&&current&&old.ends>current.ends-60001&&old.ends<current.ends)say('Se añadió un minuto a la subasta.');
   lots=data.lots;last=next;draw();
  }catch(e){say('Sin actualizar. '+e.message);if(!lots.length)main.innerHTML=button('refresh','Reintentar')}
  finally{if(seq===round)reading=false}
 }
 main.onclick=async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  const op=b.dataset.op,l=lots.find(l=>l.id===focus)||lots[0],id=l?.id;
  busy=true;
  try{
   if(['tab','open','explore'].includes(op)){
    tab=op==='open'?0:op==='explore'?1:Number(b.dataset.tab);if(op==='open')focus=b.dataset.id;
    draw();window.scrollTo(0,0);return;
   }
   if(op==='practice'){location.href='/coleccionistas/?modo=practica';return}
   if(op==='copy'){await navigator.clipboard.writeText(l.clabe);return say('CLABE copiada')}
   if(['push','off'].includes(op)){
    if(!('PushManager'in window)||!navigator.serviceWorker||!window.Notification)throw Error('Abre ROIS Puja desde la pantalla de inicio.');
    if(op==='push'&&await Notification.requestPermission()!=='granted')throw Error('Permite las notificaciones en Ajustes.');
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(op==='push'&&!sub){
     const {publickey}=await api('config');
     const raw=atob(publickey.replaceAll('-','+').replaceAll('_','/'));
     sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});
    }
    if(sub){await api(op,{subscription:sub.toJSON()});if(op==='off')await sub.unsubscribe()}
    return say(op==='off'?'Avisos desactivados':'Avisos activados');
   }
   if(op==='favorite')await api(op,{id,value:!l.favorite});
   if(op==='stop')await api(op,{id});
   if(op==='deposit'||op==='balance')return modal(root,'Reportar transferencia',`<p>${esc(l.name)} · ${money(op==='deposit'?l.deposit/100:l.top-l.deposit/100)} MXN</p><label>Clave de rastreo bancaria<input required name="trace" pattern="[a-zA-Z0-9\\-]{5,64}" maxlength="64"></label>`,'Enviar a revisión',async f=>{await api('report',{id,kind:op,...f});await refresh(true)});
   if(op==='bid'||op==='auto'){
    const auto=op==='auto',low=min(l);
    return modal(root,auto?'Límite privado':'Confirmar oferta',`<p>${esc(l.name)} · Incremento ${money(l.step)}</p><label>${auto?'Puja máxima':'Tu oferta'} en MXN<input name="amount" type="number" required inputmode="numeric" min="${low}" max="999999999" value="${auto?l.ceiling||'':low}" placeholder="Desde ${low}"></label>
    ${auto?'<p>El sistema pujará lo mínimo necesario hasta tu límite, incluso con la app cerrada. En un empate prevalece el límite anterior. Detenerlo conserva las ofertas hechas.</p>':''}
    <p>${esc(l.terms)}</p>${l.deposit||l.phase==='practice'?'<p>Una oferta durante el último minuto añade 60 segundos.</p>':''}
    <label><input type="checkbox" required> ${l.phase==='practice'?'Entiendo que es una prueba sin cargos.':'Acepto las condiciones y el compromiso de pago.'}</label>`,auto?'Activar límite':'Confirmar puja',async f=>{
     const r=await api('bid',{id,accept:true,auto,amount:+f.amount,expected:l.top,updated:l.updated});
     navigator.vibrate?.(35);await refresh(true);say(r.leading?'Vas en primer lugar':'Otro límite automático igualó o superó tu oferta.');
    });
   }
   await refresh(true);
  }catch(err){say(err.message)}finally{busy=false}
 };
 await refresh(true);
 const timer=setInterval(()=>{if(!host.isConnected)return clearInterval(timer);tick();if(!document.hidden&&!reading&&!busy&&!dialog.open)refresh()},2000);
 setInterval(tick,1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
}
export async function finance(host,auth){
 const root=frame(host),main=root.querySelector('main'),api=(op,args={})=>auth('room',{op,...args});
 async function load(){
  const data=await api('finance'),bank=data.bank||{},rows=data.payments;
  const refund=r=>r.kind==='deposit'&&r.state==='verified'&&(r.phase==='cancelled'||Number(r.ends)<=data.now&&r.contact!==r.winner);
  const item=r=>`<section data-id="${esc(r.id)}"><small>${refund(r)?'Por devolver':states[r.state]} · ${r.kind==='balance'?'Saldo':'Garantía'}</small><h2>${esc(r.name)} · ${money(r.cents/100)}</h2><p>${esc(r.contact)}<br>Rastreo · ${esc(r.trace)} · Cuenta …${esc(r.clabe.slice(-4))}</p>
  ${r.state==='pending'?button('verified','Confirmar depósito','primary')+button('rejected','No recibido'):refund(r)?button('returned','Registrar devolución'):r.return_trace?'Devolución · '+esc(r.return_trace):''}
  ${r.kind==='deposit'&&r.state==='verified'&&r.phase==='live'&&r.ends<=data.now&&r.winner===r.contact?'<p>Adjudicación · '+money(r.top)+' · '+(rows.some(a=>a.lot===r.lot&&a.kind==='balance'&&a.state==='verified')?'Liquidada':'Saldo pendiente '+money(r.top-r.cents/100))+'</p>':''}</section>`;
  const pending=rows.filter(r=>r.state==='pending'||refund(r));
  main.innerHTML=`<header><h1>Pagos y actividad</h1>${button('refresh','Actualizar')}</header>
  <details ${bank.clabe?'':'open'}><summary>Cuenta receptora ${bank.clabe?'· …'+esc(bank.clabe.slice(-4)):''}</summary>
  <form><p>Para nuevas ventas en MXN. Los lotes ya publicados conservan su cuenta. La garantía del 5 % se descuenta del pago del ganador. Devuelve las demás por transferencia.</p>
  <label>Beneficiario<input name="beneficiary" required maxlength="120" value="${esc(bank.beneficiary)}"></label>
  <label>Banco<input name="bank" required maxlength="80" value="${esc(bank.bank)}"></label>
  <label>CLABE<input name="clabe" required inputmode="numeric" pattern="[0-9]{18}" maxlength="18" value="${esc(bank.clabe)}"></label>
  <label><input type="checkbox" required> Verifiqué la cuenta para recibir transferencias.</label><button class="primary">Guardar cuenta</button><p role="alert"></p></form></details>
  <h2>Por revisar · ${pending.length}</h2>${pending.map(item).join('')||'<p>Sin movimientos pendientes.</p>'}
  <details><summary>Historial y liquidaciones</summary>${rows.filter(r=>!pending.includes(r)).map(item).join('')||'Sin movimientos.'}</details>
  <h2>Actividad por lote</h2>${data.lots.map(l=>`<section><small>${l.phase==='practice'?'Prueba':'Venta'} · ${l.ends<=data.now?'Cerrada':'Cierre '+date(l.ends)}</small><h2>${esc(l.name)}</h2><p>${l.favorites} favoritos · ${l.bidders} participantes · ${l.bids} pujas</p>${l.top?'Mejor oferta · '+money(l.top):''}</section>`).join('')}`;
  main.querySelector('form').onsubmit=async e=>{
   e.preventDefault();const f=e.target;
   try{await api('bank',Object.fromEntries(new FormData(f)));await load()}catch(err){f.querySelector('[role]').textContent=err.message}
  };
  main.onclick=async e=>{
   const op=e.target.dataset.op;if(!op)return;
   if(op==='refresh')return load().catch(err=>root.querySelector('aside').textContent=err.message);
   const id=e.target.closest('section').dataset.id,r=rows.find(x=>x.id===id);
   modal(root,states[op],`<p>${esc(r.contact)} · ${money(r.cents/100)} MXN · ${esc(r.trace)}</p>
   ${op==='returned'?'<label>Clave de rastreo de devolución<input name="trace" required maxlength="64"></label>':''}
   <label><input type="checkbox" required> ${op==='returned'?'Ya devolví los fondos en mi banco.':op==='verified'?'Verifiqué el abono y el importe exacto en mi banco.':'Verifiqué que el depósito no corresponde.'}</label>`,'Confirmar registro',async f=>{await api('review',{id,state:op,...f});await load()});
  };
 }
 await load();
}
