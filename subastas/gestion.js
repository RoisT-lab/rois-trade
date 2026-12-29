import {activity} from './actividad.js';
const href=v=>'/app/?vista='+v;
const groups={inicio:'Inicio',panel:'Socios',subastas:'Subastas',invitaciones:'Invitar'};
const internal={usuarios:'Usuarios',finanzas:'Finanzas',contenido:'Contenido',resumen:'Resumen interno'};
const link=(v,title,detail)=>`<a class="route" href="${href(v)}"><strong>${title}</strong><span>${detail}</span></a>`;
const title=(tag,name)=>`<p class="tag">${tag}</p><h1>${name}</h1>`;
const realEstate=[['compra','Compradores','Criterios de búsqueda y atributos singulares.'],['venta','Propietarios','Características que distinguen al activo.'],['proyecto','Desarrolladores','Descripción del proyecto y su singularidad.']];
export async function manage(host,view,auth){
 const nav=document.querySelector('#menu');
 const current=Object.hasOwn(internal,view)?'gestion':view==='demostracion'?'panel':view;
 nav.innerHTML=Object.entries(groups).map(([v,name])=>`<a data-tab="${v}" href="${href(v)}" ${v===(current==='inmuebles'?'panel':['gestion','pagos'].includes(current)?'inicio':current)?'aria-current="page"':''}>${name}</a>`).join('');
 const paths={inicio:'M3 10L12 3 21 10V21H15V14H9V21H3Z',subastas:'M3 21L13 11 M8 6L13 1 22 10 17 15Z M14 21H22',invitaciones:'M2 5H22V19H2Z M2 6L12 13 22 6',inmuebles:'M3 21H21 M5 21V3H15V21 M15 9H20V21 M9 7H11 M9 11H11 M9 15H11',panel:'M3 21V18Q3 14 9 14T15 18V21 M9 3A4 4 0 1 0 9 11A4 4 0 1 0 9 3 M16 4Q22 7 16 11 M18 14Q22 15 21 21',gestion:'M3 5H21 M3 12H21 M3 19H21 M7 3V7 M16 10V14 M9 17V21',more:'M4 12H5 M11 12H12 M18 12H19'};
 const icon=v=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${v==='more'?3:1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[v]}"/></svg>`;
 nav.querySelectorAll('a').forEach(a=>a.insertAdjacentHTML('afterbegin',icon(a.dataset.tab)));
 nav.hidden=false;
 if(current==='gestion'&&view!=='gestion'){
  nav.insertAdjacentHTML('afterend','<nav class="subnav" aria-label="Gestión interna">'+Object.entries(internal).map(([v,name])=>`<a href="${href(v)}" ${v===view?'aria-current="page"':''}>${name}</a>`).join('')+'</nav>');
 }
 if(!['inicio','inmuebles','panel','gestion'].includes(view))return false;
 host.innerHTML='<main class="desk"></main>';
 const desk=host.firstChild;
 if(view==='gestion'){
  desk.innerHTML=title('ADMINISTRACIÓN','Gestión interna')+'<div class="routes">'+link('contenido','Contenido','Planificar y revisar publicaciones.')+link('usuarios','Usuarios','Registrar usuarios y gestionar su estado.')+link('finanzas','Finanzas','Registrar ingresos, egresos y pagos pendientes.')+link('resumen','Resumen interno','Consultar indicadores del entorno de prueba.')+'</div><p>Usuarios y finanzas operan con datos de prueba. Las invitaciones de subasta se administran en Invitaciones.</p>';
  return true;
 }
 if(view==='inmuebles'){
  const requests=document.createElement('details');requests.className='registry';requests.style.maxWidth='850px';requests.style.margin='16px auto';requests.innerHTML='<summary>Formularios de consulta</summary><p>Comparte el formulario adecuado. El interesado debe enviar la solicitud por correo a contacto@roistrade.com para que el equipo la reciba.</p><div class="routes">'+realEstate.map(([type,name,desc])=>`<section><h2>${name}</h2><p>${desc}</p><div><a href="/contacto.html?tipo=${type}" target="_blank" rel="noopener">Abrir formulario →</a><button type="button">Copiar enlace</button></div></section>`).join('')+'</div><p id="notice" role="status"></p>';
  requests.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
   const url=b.previousElementSibling.href;
   try{await navigator.clipboard.writeText(url);requests.querySelector('#notice').textContent='Enlace copiado · '+b.closest('section').querySelector('h2').textContent}
   catch{requests.querySelector('#notice').textContent=url}
  });
  const {directory}=await import('./socios.js?v=sala1');await directory(desk,auth,true);desk.after(requests);return true;
 }
 if(view==='panel'){const {directory}=await import('./socios.js?v=sala1');await directory(desk,auth);return true}
 desk.classList.add('overview');
 desk.innerHTML=title('ADMINISTRACIÓN','Resumen')+
 `<section class="activity"><div class="bar"><h2>Subastas privadas</h2><button id="reload">Actualizar</button></div>
 <div id="counts" role="status"></div><div id="closing"></div></section>
 <nav class="steps" aria-label="Organizar una subasta">
 <a href="?vista=panel&nuevo=socio"><span>01</span><div>Registrar socio<small>Enviar acceso por correo</small></div></a>
 <a href="?vista=inmuebles"><span>02</span><div>Cargar activo<small>Elegir socio y colección</small></div></a>
 <a href="?vista=subastas"><span>03</span><div>Preparar subasta<small>Definir precio, fechas e invitados</small></div></a></nav>
 <a class="payments" href="?vista=pagos" style="display:block;padding:18px 0;color:#c7e6fa;border-top:1px solid var(--rule)">Pagos, garantías y actividad →</a>
 <details id="alerts"><summary>Pujas y notificaciones</summary></details>
 <details><summary>Más herramientas</summary><div class="routes">`+
 link('inmuebles','Activos estratégicos','Catálogo y formularios de consulta')+link('gestion','Gestión interna','Contenido y herramientas de prueba')+'</div></details>';
 const btn=desk.querySelector('#reload'),counts=desk.querySelector('#counts'),closing=desk.querySelector('#closing');
 async function refresh(){
  btn.disabled=true;counts.textContent='Consultando actividad…';closing.replaceChildren();
  try{
   const [sales,inv]=await Promise.all([auth('sales',{op:'read'}),auth('sales',{op:'invitations'})]);

   const open=inv.lots.filter(l=>l.ends>inv.now);
   const stats=[[sales.catalog.length,'En catálogo'],[open.filter(l=>l.phase==='live'&&l.starts<=inv.now).length,'En puja'],[open.filter(l=>l.phase==='practice'&&l.starts<=inv.now).length,'En prueba'],[inv.items.filter(i=>!i.revoked&&i.phase!=='cancelled'&&i.ends>inv.now).length,'Invitaciones']];
   counts.innerHTML=stats.map(([n,label])=>`<div><b>${n}</b>${label}</div>`).join('');
   if(!open.length)closing.textContent='Sin subastas abiertas ni programadas.';
   const ordered=open.slice().sort((a,b)=>a.ends-b.ends);
   const rest=document.createElement('details');rest.innerHTML='<summary>Ver otras subastas ('+(open.length-2)+')</summary>';
   for(const lot of ordered){
    const a=document.createElement('a');
    a.href=href('invitaciones')+'&lote='+encodeURIComponent(lot.id);
    a.textContent=(lot.phase==='practice'?'Prueba':'Venta')+' · '+lot.title+' · '+(lot.starts>inv.now?'Inicio ':'Cierre ')+new Date(lot.starts>inv.now?lot.starts:lot.ends).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})+' · Invitar →';
    if(closing.childElementCount<2)closing.append(a);else rest.append(a);
   }
   if(open.length>2)closing.append(rest);
  }catch{counts.textContent='No se pudo consultar la actividad. Pulsa Actualizar para volver a intentar.'}
  finally{btn.disabled=false}
 }
 btn.onclick=refresh;activity(desk,auth,refresh);
 const alerts=desk.querySelector('#alerts');alerts.append(desk.querySelector('#actividad'));if(location.hash==='#actividad'){alerts.open=true;alerts.scrollIntoView()}
 await refresh();return true;
}
