self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim(),caches.delete('rois-launcher-v1')])));
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(fetch(e.request).catch(()=>new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ROIS TRADE</title><body style="background:#080c13;color:white;padding:10vw;font:18px system-ui"><p>ROIS TRADE · Administración</p><h1>Sin conexión</h1><p>Conéctate a internet para consultar tu panel.</p><button style="padding:14px;font:inherit" onclick="location.reload()">Reintentar</button></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
self.addEventListener('push',event=>{
 let info={};
 try{info=event.data.json()}catch{}
 event.waitUntil(self.registration.showNotification(info.title||'ROIS TRADE',{body:info.body||'Hay novedades en tu panel.',icon:'/app/icon-192.png',tag:info.tag}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL('/app/#actividad',self.location.origin);
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const admin=windows.find(c=>new URL(c.url).pathname.startsWith('/app/'));
  if(admin)return admin.focus();
  return self.clients.openWindow(target.href);
 })());
});
