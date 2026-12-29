import {access} from './correo.js?v=puja1';
const base='https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/';
const $=s=>document.querySelector(s),query=new URLSearchParams(location.search);
const role=location.pathname.startsWith('/app/')?'admin':location.pathname.startsWith('/coleccionistas/')?(query.get('modo')==='practica'?'practice':'guest'):'partner';
const labels={admin:'Administración',practice:'Puja de práctica',partner:'Panel de socios',guest:'ROIS Puja'};
document.querySelector('#gate [data-role='+role+']')?.setAttribute('aria-current','page');
if(role==='practice')document.querySelector('.modes').open=true;
const key='rois.sales.'+role;
const fragment=new URLSearchParams(location.hash.slice(1));
const invite=role==='guest'||role==='practice'?fragment.get('invitacion')|| (fragment.has('activar')?'old':null):null;
if(invite){history.replaceState(null,'',location.pathname+location.search);sessionStorage.removeItem(key)}
let token=sessionStorage.getItem(key);
const host=$('#workspace'),gate=$('#gate');
document.title=labels[role]+' · ROIS TRADE';
$('#title').textContent=labels[role];
$('#hint').textContent={admin:'Acceso restringido al equipo de ROIS TRADE.',guest:'Recibe un enlace personal en el correo que registró ROIS TRADE.',partner:'Vista previa de la colección privada.',practice:'Simula una subasta durante 15 minutos, sin cobros ni compromiso de compra.'}[role];
const auth=async(path,data={})=>{
 const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','x-rois':token||''},body:JSON.stringify(data),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
 const value=await res.json();
 if(res.status===401&&path!=='collector'){sessionStorage.removeItem(key);location.reload()}
 if(!res.ok)throw Error(value.error||'No se pudo completar la operación.');
 return value
};
async function exit(){
 sessionStorage.removeItem(key);
 try{await auth('logout')}finally{location.replace(role==='admin'?'/app/':role==='partner'?'/subastas/?acceso=socios':role==='practice'?'/coleccionistas/?modo=practica':'/coleccionistas/')}
}
$('#logout').onclick=exit;
const go=(view,id)=>{const q=new URLSearchParams({vista:view});if(id){q.set('lote',id);for(const k of ['socio','coleccion'])if(query.has(k))q.set(k,query.get(k))};location.href='/app/?'+q};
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
 frame.srcdoc=result.html.replace('</head>', '<link rel="stylesheet" href="/subastas/operacion.css?v=sala1"></head>');
 host.replaceChildren(frame);
}
async function open(){
 gate.hidden=true;$('#session').hidden=false;host.hidden=false;host.textContent='Cargando…';
 const admin=role==='admin',view=query.get('vista')||'inicio';
 try{
  if(role==='guest')return await (await import('./puja.js?v=1')).mount(host,auth);
  if(admin){
   const {manage}=await import('./gestion.js?v=puja1');
   if(view==='membresias'){location.replace('/app/?vista=gestion');return}
   if(await manage(host,view,auth))return;
   if(view==='pagos')return await (await import('./puja.js?v=1')).finance(host,auth);
   if(view==='contenido'){
    const css=document.createElement('link');css.rel='stylesheet';css.href='/subastas/editorial.css?v=mobile1';document.head.append(css);
    host.id='content-web';
    const {mountContentWeb}=await import('./content-web.js');
    return await mountContentWeb(host,{t:es=>es,auth});
   }
   if(['resumen','usuarios','finanzas'].includes(view))return await ops(view);
  }
  if(role==='partner'){
   await auth('panel',{});
   host.innerHTML='<main class="desk"><p class="tag">PROPIETARIO</p><h1>Colección privada</h1><section><h2>Atelier 01 · Edición única</h2><p>Estudio conceptual · Demostración sin valor comercial</p><img style="max-width:100%;width:720px" src="/subastas/atelier.webp" alt="Motocicleta conceptual"></section></main>';return
  }
  const {mount}=await import(admin&&view==='invitaciones'?'./invitaciones.js?v=sala1':'./coleccion.js?v=puja1');
  await mount(host,{auth,exit},admin,role==='practice',role==='guest',()=>{const q=new URLSearchParams(location.search);q.set('vista','panel');q.delete('lote');location.search=q},id=>go('invitaciones',id),query.get('lote'));
 }catch(err){host.textContent='No se pudo cargar el panel. '+err.message}
}
async function gateAccess(){
 const render=role==='admin'?(await import('./autenticacion.js?v=sala1')).adminGate:access;
 render({role,auth,invite,activated:result=>{
  token=result.token;sessionStorage.setItem(key,token);open();
 }});
}
if(token)auth('session').then(s=>{if(s.role===role)return open();sessionStorage.removeItem(key);token=null;gateAccess()}).catch(gateAccess);
else gateAccess();
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
