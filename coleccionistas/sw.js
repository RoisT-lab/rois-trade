self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([self.clients.claim()])));
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(fetch(e.request).catch(()=>new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ROIS TRADE</title><body style="background:#080c13;color:white;padding:10vw;font:18px system-ui"><p>ROIS TRADE · Coleccionistas</p><h1>Sin conexión</h1><p>Conéctate a internet para consultar tu panel.</p><button style="padding:14px;font:inherit" onclick="location.reload()">Reintentar</button></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
