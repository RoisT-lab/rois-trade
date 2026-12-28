import {access} from './llaves.js';
const base='https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/';
const $=s=>document.querySelector(s),query=new URLSearchParams(location.search);
const role=location.pathname.startsWith('/app/')?'admin':location.pathname.startsWith('/coleccionistas/')?(query.get('modo')==='practica'?'practice':'guest'):'partner';
const labels={admin:'Administración',practice:'Puja de práctica',partner:'Panel de socios',guest:'Subastas privadas'};
document.querySelector('#gate [data-role='+role+']')?.setAttribute('aria-current','page');
const key='rois.sales.'+role;
const invite=role==='guest'?new URLSearchParams(location.hash.slice(1)).get('activar'):null;
if(invite){history.replaceState(null,'',location.pathname+location.search);sessionStorage.removeItem(key)}
let token=sessionStorage.getItem(key);
const host=$('#workspace'),gate=$('#gate');
document.title=labels[role]+' · ROIS TRADE';
$('#title').textContent=labels[role];
$('#hint').textContent={admin:'Acceso exclusivo para administración.',guest:'Elige la llave correspondiente a tu invitación.',partner:'Consulta y gestiona tu colección privada.',practice:'Simula una subasta durante 15 minutos, sin cobros ni compromiso de compra.'}[role];
const auth=async(path,data={})=>{
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','x-rois':token||''},body:JSON.stringify(data),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
 const value=await res.json();
 if(res.status===401&&path!=='keys'){sessionStorage.removeItem(key);location.reload()}
 if(!res.ok)throw Error(value.error||'No se pudo completar la operación.');
 return value
};
async function exit(){
 sessionStorage.removeItem(key);
 try{await auth('logout')}finally{location.replace(role==='admin'?'/app/':role==='partner'?'/subastas/?acceso=socios':role==='practice'?'/coleccionistas/?modo=practica':'/coleccionistas/')}
}
$('#logout').onclick=exit;
const go=(view,id)=>{const q=new URLSearchParams({vista:view});if(id)q.set('lote',id);location.href='/app/?'+q};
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
   const {manage}=await import('./gestion.js?v=separate1');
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
  const {mount}=await import(admin&&view==='invitaciones'?'./invitaciones.js?v=separate1':'./coleccion.js?v=mobile1');
  await mount(host,{auth,exit},admin,role==='practice',role==='guest',()=>{const q=new URLSearchParams(location.search);q.set('vista','panel');location.search=q},id=>go('invitaciones',id),query.get('lote'));
 }catch(err){host.textContent='No se pudo cargar el panel. '+err.message}
}
async function gateAccess(){
 const render=role==='admin'?(await import('./autenticacion.js')).adminGate:access;
 render({role,auth,invite,activated:result=>{
  token=result.token;sessionStorage.setItem(key,token);open();
 }});
}
if(token)auth('session').then(s=>{if(s.role===role)return open();sessionStorage.removeItem(key);token=null;gateAccess()}).catch(gateAccess);
else gateAccess();
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
