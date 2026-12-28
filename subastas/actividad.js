export function activity(desk,auth,refresh){
 const box=document.createElement('section');box.id='actividad';
 box.innerHTML=`<style>
 #actividad{margin:16px 0;scroll-margin-top:20px}
 #actividad summary{padding:15px 0;color:#bad4ff;cursor:pointer;font-weight:600}
 #actividad details{border-top:1px solid #35465e}
 #actividad button,#actividad a{display:inline-block;padding:12px 14px;min-height:46px;margin:4px 4px 6px 0;cursor:pointer}
 #actividad a{color:#bad4ff;text-decoration:underline}
 #actividad button.primary{background:#94bdff;color:#081322}
 #actividad button:disabled{opacity:.55;cursor:wait}
 #actividad p{margin:8px 0 12px;font-size:14px}
 #actividad .log{font-size:14px;margin-bottom:14px}#actividad .log div{padding:10px 0;border-top:1px solid #29394f}
 #actividad .metrics{font-size:16px;color:#f1f4fa;font-weight:600;margin-top:14px}
 #actividad li{margin-bottom:10px}#actividad ol{padding-left:20px}
 #actividad textarea{display:block;width:100%;height:110px;background:#080c13;color:white}
 </style><h2>Actividad de subastas</h2>
 <div class="metrics"></div><p id="updated">Consultando…</p><div class="log"></div>
 <details open><summary>Avisos en este dispositivo</summary>
 <p>Recibe un aviso por cada puja y cierre, incluidas las pruebas compartidas. Los avisos siguen activos al cerrar sesión.</p>
 <button class="primary" id="push" disabled>Activar notificaciones</button>
 <p id="notice" role="status"></p></details>
 <details><summary>Widget para iPhone</summary>
 <p>El widget muestra cifras conjuntas de ventas y pruebas. iOS controla las actualizaciones. Abre el panel para ver las últimas pujas.</p>
 <ol><li>Instala <a href="https://apps.apple.com/app/id1405459188" target="_blank" rel="noopener">Scriptable</a>.</li>
 <li>En Scriptable toca +, pega el script y guárdalo como ROIS TRADE.<br><button id="script">Copiar script</button></li>
 <li>Genera una clave de solo lectura y cópiala. Ejecuta el script con ▶ y pega la clave cuando te la pida. Es válida por 90 días. Al reemplazarla se desvinculan los widgets anteriores.<br>
 <button id="pair">Crear clave del widget</button><button id="remove" hidden>Revocar clave</button></li>
 <li>Mantén pulsada la pantalla de inicio, toca Editar y añade el widget mediano de Scriptable. En Editar widget elige ROIS TRADE.</li></ol>
 <p id="msg" role="status"></p><textarea readonly hidden aria-label="Contenido para copiar"></textarea>
 <button id="copy" hidden>Copiar y ocultar</button></details>`;
 desk.querySelector('.activity').after(box);
 const get=s=>box.querySelector(s),api=(op,data={})=>auth('alerts',{op,...data});
 let loading=false,stamp;
 const time=t=>new Date(Number(t)).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
 async function live(){
  if(document.hidden||loading||!box.isConnected)return;
  loading=true;
  try{
   const s=await api('live');
   const key=[s.active,s.closed,s.bids,s.next].join('-');
   if(stamp&&key!==stamp)refresh();
   stamp=key;
   get('.metrics').textContent=s.active+' en puja · '+s.bids+' pujas y '+s.closed+' cierres en 24 h';
   get('#updated').textContent='Actualizado a las '+time(s.now)+' · Cada 5 s con el panel abierto';
   const log=get('.log');log.replaceChildren();
   for(const e of s.events){
    const row=document.createElement('div');
    const label=e.kind==='bid'?'Puja de '+Number(e.amount).toLocaleString('es-MX',{style:'currency',currency:'MXN'}):'Subasta finalizada';
    row.textContent=new Date(Number(e.stamp)).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'})+' · '+(e.phase==='practice'?'Prueba · ':'')+label+' · '+e.name;
    log.append(row);
   }
  }catch{get('#updated').textContent='Sin actualizar. Revisa tu conexión.'}finally{loading=false}
 }
 live();setInterval(live,5000);document.addEventListener('visibilitychange',live);
 if(location.hash==='#actividad')box.scrollIntoView();
 const push=get('#push'),notice=get('#notice'),remove=get('#remove'),pair=get('#pair');
 let reg,sub,cfg;
 async function init(){
  try{
   if('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window){
    reg=await navigator.serviceWorker.register('/app/sw.js',{scope:'/app/'});
    sub=await reg.pushManager.getSubscription();
   }
  }catch{reg=null}
  try{
   cfg=await api('config',{endpoint:sub?.endpoint});
   remove.hidden=!cfg.paired;
   if(cfg.paired)pair.textContent='Reemplazar clave';
   if(!reg){push.hidden=true;notice.textContent='En iPhone abre ROIS TRADE desde la pantalla de inicio con iOS 16.4 o posterior.';return}
   if(Notification.permission==='denied'){notice.textContent='Permite las notificaciones de ROIS TRADE en Ajustes y vuelve a abrir la app.';return}
   push.textContent=cfg.enabled?'Desactivar notificaciones':'Activar notificaciones';push.disabled=false;
  }catch{notice.textContent='No se pudo consultar la configuración. Vuelve a cargar el panel.'}
 }
 init();
 push.onclick=async()=>{
  push.disabled=true;
  try{
   if(cfg.enabled){
    await api('off',{subscription:sub.toJSON()});cfg.enabled=false;notice.textContent='Avisos desactivados.';
    await sub.unsubscribe();sub=null;
   }else{
    if(await Notification.requestPermission()!=='granted')throw Error('Permite los avisos en Ajustes.');
    const raw=cfg.publickey.replaceAll('-','+').replaceAll('_','/');
    sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(raw),c=>c.charCodeAt(0))});
    await api('on',{subscription:sub.toJSON()});cfg.enabled=true;notice.textContent='Avisos activados. Espera la notificación de prueba.';
   }
  }catch(e){notice.textContent='Revisa los permisos y la conexión. '+e.message}
  finally{push.disabled=false;push.textContent=cfg.enabled?'Desactivar notificaciones':'Activar notificaciones'}
 };
 const area=get('textarea'),copy=get('#copy'),msg=get('#msg');
 function clear(){area.value='';area.hidden=copy.hidden=true}
 function show(value){area.value=value;area.hidden=copy.hidden=false;area.select()}
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);clear();msg.textContent='Copiado. Pega el contenido en Scriptable.'}catch{area.select();msg.textContent='Selecciona Copiar.'}};
 get('#script').onclick=async()=>{try{const r=await fetch('/app/ROIS-Trade.js');if(!r.ok)throw Error();show(await r.text());await copy.onclick()}catch{msg.textContent='No se pudo cargar el script.'}};
 pair.onclick=async()=>{
  if(!remove.hidden&&!confirm('¿Reemplazar la clave de los widgets actuales?'))return;
  pair.disabled=true;
  try{const {token}=await api('widget');show(token);remove.hidden=false;pair.textContent='Reemplazar clave';msg.textContent='Copia esta clave privada ahora. Solo se muestra una vez.'}catch(e){msg.textContent=e.message}finally{pair.disabled=false}
 };
 remove.onclick=async()=>{if(confirm('¿Revocar el acceso del widget?'))try{await api('revoke');clear();remove.hidden=true;pair.textContent='Crear clave del widget';msg.textContent='Acceso revocado.'}catch(e){msg.textContent=e.message}};
}
