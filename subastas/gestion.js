const href=v=>'/administracion/subastas/?vista='+v;
const groups={inicio:'Inicio',subastas:'Subastas',invitaciones:'Invitaciones',inmuebles:'Inmuebles',panel:'Socios',gestion:'Gestión'};
const internal={usuarios:'Usuarios',membresias:'Membresías',finanzas:'Finanzas',contenido:'Contenido',resumen:'Resumen interno'};
const link=(v,title,detail)=>`<a class="route" href="${href(v)}"><strong>${title}</strong><span>${detail}</span></a>`;
const title=(tag,name)=>`<p class="tag">${tag}</p><h1>${name}</h1>`;
const realEstate=[['compra','Compradores','Zona, presupuesto y requisitos de búsqueda.'],['venta','Propietarios','Ubicación y características del inmueble en venta.'],['proyecto','Desarrolladores','Datos del proyecto y ubicación.']];
export async function manage(host,view,auth){
 const nav=document.querySelector('#menu');
 const current=Object.hasOwn(internal,view)?'gestion':view==='demostracion'?'panel':view;
 nav.innerHTML=Object.entries(groups).map(([v,name])=>`<a data-tab="${v}" href="${href(v)}" ${v===current?'aria-current="page"':''}>${name}</a>`).join('');
 nav.hidden=false;
 if(current==='gestion'&&view!=='gestion'){
  nav.insertAdjacentHTML('afterend','<nav class="subnav" aria-label="Gestión interna">'+Object.entries(internal).map(([v,name])=>`<a href="${href(v)}" ${v===view?'aria-current="page"':''}>${name}</a>`).join('')+'</nav>');
 }
 if(!['inicio','inmuebles','panel','gestion'].includes(view))return false;
 host.innerHTML='<main class="desk"></main>';
 const desk=host.firstChild;
 if(view==='gestion'){
  desk.innerHTML=title('ADMINISTRACIÓN','Gestión interna')+'<div class="routes">'+link('contenido','Contenido','Planificar y revisar publicaciones.')+link('usuarios','Usuarios','Registrar usuarios y gestionar su estado.')+link('membresias','Membresías','Asignar planes y revisar vencimientos.')+link('finanzas','Finanzas','Registrar ingresos, egresos y pagos pendientes.')+link('resumen','Resumen interno','Consultar indicadores del entorno de prueba.')+'</div><p>Usuarios, membresías y finanzas operan con datos de prueba. Los códigos de subasta se administran en Invitaciones.</p>';
  return true;
 }
 if(view==='inmuebles'){
  desk.innerHTML=title('SECTOR INMOBILIARIO','Solicitudes inmobiliarias')+'<p>Comparte el formulario adecuado. El interesado debe enviar la solicitud por correo a contacto@roistrade.com para que el equipo la reciba.</p><div class="routes">'+realEstate.map(([type,name,desc])=>`<section><h2>${name}</h2><p>${desc}</p><div><a href="/contacto.html?tipo=${type}" target="_blank" rel="noopener">Abrir formulario →</a><button type="button">Copiar enlace</button></div></section>`).join('')+'</div><p id="notice" role="status"></p>';
  desk.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
   const url=b.previousElementSibling.href;
   try{await navigator.clipboard.writeText(url);desk.querySelector('#notice').textContent='Enlace copiado · '+b.closest('section').querySelector('h2').textContent}
   catch{desk.querySelector('#notice').textContent=url}
  });
  return true;
 }
 const partner=view==='panel';
 desk.innerHTML=title('ROIS TRADE · ADMINISTRACIÓN',partner?'Socios comerciales':'Resumen operativo')+
 `<section class="activity"><div class="bar"><h2>${partner?'Colección del socio':'Subastas privadas'}</h2><button id="reload">Actualizar</button></div><div id="counts" role="status"></div><div id="closing"></div></section><div class="routes">`+
 link('subastas','Lotes y pujas','Preparar lotes, publicar ventas o iniciar una prueba.')+
 link('invitaciones','Invitaciones','Generar códigos de 10 dígitos y revisar accesos.')+
 (partner?link('demostracion','Vista previa del socio','Abrir la demostración de seguimiento comercial y comisiones.'):link('inmuebles','Sector inmobiliario','Compartir formularios de compra, venta y proyectos.'))+'</div>';
 const btn=desk.querySelector('button'),counts=desk.querySelector('#counts'),closing=desk.querySelector('#closing');
 async function refresh(){
  btn.disabled=true;counts.textContent='Consultando actividad…';closing.replaceChildren();
  try{
   const [sales,inv]=await Promise.all([auth('sales',{op:'read'}),auth('sales',{op:'invitations'})]);
   if(partner)desk.querySelector('h2').textContent=sales.brand+' Querétaro';
   const open=inv.lots.filter(l=>l.ends>inv.now);
   const stats=[[sales.catalog.length,'En catálogo'],[open.filter(l=>l.phase==='live'&&l.starts<=inv.now).length,'Ventas en puja'],[open.filter(l=>l.phase==='practice'&&l.starts<=inv.now).length,'Pruebas activas'],[inv.items.filter(i=>!i.revoked&&i.phase!=='cancelled'&&i.ends>inv.now).length,'Invitaciones vigentes']];
   counts.innerHTML=stats.map(([n,label])=>`<div><b>${n}</b>${label}</div>`).join('');
   if(!open.length)closing.textContent='Sin subastas abiertas ni programadas.';
   for(const lot of open){
    const a=document.createElement('a');
    a.href=href('invitaciones')+'&lote='+encodeURIComponent(lot.id);
    a.textContent=(lot.phase==='practice'?'Prueba':'Venta')+' · '+lot.title+' · '+(lot.starts>inv.now?'Inicio ':'Cierre ')+new Date(lot.starts>inv.now?lot.starts:lot.ends).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})+' · Invitar →';
    closing.append(a);
   }
  }catch{counts.textContent='No se pudo consultar la actividad. Pulsa Actualizar para volver a intentar.'}
  finally{btn.disabled=false}
 }
 btn.onclick=refresh;await refresh();return true;
}
