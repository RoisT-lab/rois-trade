const cacheName='rois-launcher-v1';
const files=['/app/','/app/manifest.webmanifest','/app/icon-180.png','/app/icon-192.png','/app/icon-512.png','/assets/rois-trade-institutional-20260913.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||!files.includes(url.pathname)||url.search)return;
 event.respondWith(fetch(req).catch(()=>caches.match(req)));
});
self.addEventListener('push',event=>{
 let info={};
 try{info=event.data.json()}catch{}
 event.waitUntil(self.registration.showNotification(info.title||'ROIS TRADE',{body:info.body||'Hay novedades en tu panel.',icon:'/app/icon-192.png',tag:info.tag}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL('/administracion/#actividad',self.location.origin);
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const admin=windows.find(c=>new URL(c.url).pathname.startsWith('/administracion/'));
  if(admin)return admin.focus();
  return self.clients.openWindow(target.href);
 })());
});
