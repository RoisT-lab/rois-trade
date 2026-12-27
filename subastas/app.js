const base='https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/';
const $=s=>document.querySelector(s),query=new URLSearchParams(location.search);
const role=location.pathname.startsWith('/administracion')?'admin':location.pathname.startsWith('/puja')?'practice':query.get('acceso')==='socios'?'partner':'guest';
const labels={admin:'Administración',practice:'Puja de práctica',partner:'Panel de socios',guest:'Subastas privadas'};
document.querySelectorAll('#gate nav a')[['guest','practice','partner','admin'].indexOf(role)].setAttribute('aria-current','page');
const lengths={admin:10,partner:8,practice:6,guest:10};
const n=lengths[role],key='rois.sales.'+role;
let token=sessionStorage.getItem(key);
const host=$('#workspace'),gate=$('#gate'),pin=$('#pin'),message=$('#message');
document.title=labels[role]+' · ROIS TRADE';
$('#title').textContent=labels[role];
$('#hint').textContent={admin:'Acceso exclusivo para administración.',guest:'Usa la invitación personal que recibiste para tu lote.',partner:'Consulta y gestiona tu colección privada.',practice:'Simula una subasta durante 15 minutos, sin cobros ni compromiso de compra.'}[role];
$('#pin-label').textContent='Código de '+n+' dígitos';
pin.maxLength=n;
const auth=async(path,data={})=>{
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','x-rois':token||''},body:JSON.stringify(data),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
 const value=await res.json();
 if(res.status===401&&path!=='login'){sessionStorage.removeItem(key);location.reload()}
 if(!res.ok)throw Error(value.error||'No se pudo completar la operación.');
 return value
};
async function exit(){
 sessionStorage.removeItem(key);
 try{await auth('logout')}finally{location.replace(role==='admin'?'/administracion/subastas/':location.pathname+(role==='partner'?'?acceso=socios':''))}
}
$('#logout').onclick=exit;
const digits=$('#digits');
for(const digit of ['1','2','3','4','5','6','7','8','9','Borrar','0','Entrar']){
 const b=document.createElement('button');b.textContent=digit;
 b.type=digit==='Entrar'?'submit':'button';
 if(b.type==='button')b.onclick=()=>{
  pin.value=digit==='Borrar'?pin.value.slice(0,-1):(pin.value+digit).slice(0,n);
  message.textContent='';
 };
 digits.append(b);
}
digits.addEventListener('keydown',e=>{
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3}[e.key];
 if(!d)return;
 e.preventDefault();const i=Array.from(digits.children).indexOf(e.target);
 digits.children[Math.max(0,Math.min(11,i+d))].focus();
});
pin.oninput=()=>{pin.value=pin.value.replace(/\D/g,'');message.textContent=''};
$('#form').onsubmit=async e=>{
 e.preventDefault();
 if(pin.value.length!==n){message.textContent='Ingresa los '+n+' dígitos.';return}
 if(digits.disabled)return;
 digits.disabled=true;message.textContent='Verificando…';
 try{
  const result=await auth('login',{pin:pin.value,role});
  token=result.token;sessionStorage.setItem(key,token);pin.value='';
  await open();
 }catch(err){message.textContent=err.message;pin.value='';digits.disabled=false;digits.firstChild.focus()}
};
const go=(view,id)=>{const q=new URLSearchParams({vista:view});if(id)q.set('lote',id);location.href='/administracion/subastas/?'+q};
async function panel(){
 const reg=await navigator.serviceWorker.register('/triumph/bridge.js',{scope:'/triumph/'});
 const sw=reg.installing||reg.waiting||reg.active;
 if(sw.state!=='activated')await new Promise((resolve,reject)=>{
  sw.addEventListener('statechange',()=>{if(sw.state==='activated')resolve();if(sw.state==='redundant')reject(Error('Recarga para abrir el panel.'))});
 });
 const frame=document.createElement('iframe');
 frame.title='Panel de socios';
 frame.src='/triumph/sala.html';
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data!=='rois:ready')return;
  frame.contentWindow.postMessage({token},location.origin);
 });
 frame.addEventListener('load',()=>{
  const doc=frame.contentDocument;if(!doc?.body)return;
  const mobile=matchMedia('(max-width:760px)');
  const fit=()=>{frame.style.height=mobile.matches?Math.ceil(doc.body.getBoundingClientRect().height+2)+'px':''};
  new ResizeObserver(fit).observe(doc.body);mobile.addEventListener('change',fit);fit();
 });
 host.replaceChildren(frame)
}
async function ops(tab,form,revision){
 const result=await auth('operations',{tab,form,revision});
 const frame=document.createElement('iframe');frame.title='Administración ROIS';
 frame.onload=()=>{
  const doc=frame.contentDocument;
  new ResizeObserver(()=>{frame.style.height=(doc.body.offsetHeight+32)+'px'}).observe(doc.body);
  doc.addEventListener('click',e=>{
   const a=e.target.closest('a');if(!a)return;
   e.preventDefault();const url=new URL(a.getAttribute('href'),location.origin);
   if(url.pathname==='/administracion')go(url.searchParams.get('vista')||'resumen');
   else if(url.pathname==='/administracion/subastas')go(url.searchParams.get('vista')||'subastas');
   else location.href=url.pathname+(url.pathname==='/'?'':'/')+url.search;
  });
  doc.onsubmit=async e=>{
   e.preventDefault();
   try{await ops(tab,Array.from(new FormData(e.target)),result.revision)}catch(err){alert(err.message)}
  };
 };
 frame.srcdoc=result.html.replace('</head>', '<link rel="stylesheet" href="/subastas/operacion.css?v=mobile1"></head>');
 host.replaceChildren(frame);
}
async function open(){
 gate.hidden=true;$('#session').hidden=false;host.hidden=false;host.textContent='Cargando…';
 const admin=role==='admin',view=query.get('vista')||'inicio';
 try{
  if(admin){
   const {manage}=await import('./gestion.js?v=mobile1');
   if(await manage(host,view,auth))return;
   if(view==='contenido'){
    const css=document.createElement('link');css.rel='stylesheet';css.href='/subastas/editorial.css?v=mobile1';document.head.append(css);
    host.id='content-web';
    const {mountContentWeb}=await import('./content-web.js');
    return await mountContentWeb(host,{t:es=>es,auth});
   }
   if(['resumen','usuarios','membresias','finanzas'].includes(view))return await ops(view);
  }
  if(role==='partner'||(admin&&view==='demostracion'))return await panel();
  const {mount}=await import(admin&&view==='invitaciones'?'./invitaciones.js?v=mobile1':'./coleccion.js?v=mobile1');
  await mount(host,{auth,exit},admin,role==='practice',role==='guest',()=>{const q=new URLSearchParams(location.search);q.set('vista','panel');location.search=q},id=>go('invitaciones',id),query.get('lote'));
 }catch(err){host.textContent='No se pudo cargar el panel. '+err.message}
}
if(token)auth('session').then(open).catch(()=>{message.textContent='Vuelve a ingresar tu código.'});
else digits.firstChild.focus({preventScroll:true});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
