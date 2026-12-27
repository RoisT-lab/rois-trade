const sessions=new Map();
self.oninstall=()=>self.skipWaiting();
self.onactivate=e=>e.waitUntil(self.clients.claim());
self.onmessage=e=>{
 if(e.source?.url===self.location.origin+'/triumph/sala.html'&&e.data.token)sessions.set(e.source.id,e.data.token);
};
self.onfetch=e=>{
 const url=new URL(e.request.url);
 if(url.origin!==location.origin||!url.pathname.startsWith('/triumph/')||url.pathname==='/triumph/sala.html')return;
 e.respondWith(load(e));
};
async function load(e){
 const file=new URL(e.request.url).pathname.slice('/triumph'.length);
 const client=await self.clients.get(e.clientId);
 if(!sessions.has(e.clientId)){
  client?.postMessage('rois:token');
  for(let i=0;i<25&&!sessions.has(e.clientId);i++)await new Promise(r=>setTimeout(r,40));
 }
 const token=sessions.get(e.clientId);
 if(!token)return new Response(null,{status:401});
 const command=file==='/room'?await e.request.json():undefined;
 const r=await fetch('https://ljcfedyosstsnodrzcuy.supabase.co/functions/v1/rois-sales/panel',{method:'POST',headers:{'Content-Type':'application/json','X-Rois':token},body:JSON.stringify({file,command}),credentials:'omit'});
 const headers={'Content-Type':r.headers.get('content-type'),'Cache-Control':'no-store'};
 if(file.endsWith('.js')&&r.ok)return new Response((await r.text()).replaceAll('/subastas/rois.svg','/assets/rois-trade-institutional-20260913.png'),{headers});
 if(file.endsWith('.css'))return new Response((await r.text()).replaceAll('/font.ttf','/subastas/Manrope.ttf').replaceAll('/triumph-assets/Manrope.ttf','/subastas/Manrope.ttf'),{headers});
 const range=e.request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
 if(range&&r.ok){
  const buf=await r.arrayBuffer(),a=+range[1],b=range[2]?Math.min(+range[2],buf.byteLength-1):buf.byteLength-1;
  if(a>b)return new Response(null,{status:416});
  return new Response(buf.slice(a,b+1),{status:206,headers:{...headers,'Content-Range':'bytes '+a+'-'+b+'/'+buf.byteLength,'Accept-Ranges':'bytes'}});
 }
 return new Response(r.body,{status:r.status,headers});
}
