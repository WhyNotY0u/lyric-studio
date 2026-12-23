const prefix='LyricStudio:'+self.registration.scope+':'
const cacheName=prefix+'1.0.2'
const files=['./','./index.html','./manifest.webmanifest','./assets/studio.svg',
...[180,192,512].map(n=>'./assets/icons/'+n+'.png'),
...['main','themes','editor'].map(k=>'./css/'+k+'.css'),
...'app database library editor selection annotations prompt-builder comparison comparison-view history backup settings pwa ui'.split(' ').map(k=>'./js/'+k+'.js')]
self.addEventListener('install',event=>event.waitUntil(
caches.open(cacheName).then(cache=>cache.addAll(files.map(f=>new Request(f,{cache:'reload'}))))
))
self.addEventListener('message',event=>{
  if(event.data==='activate')event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(req,{ignoreSearch:true}))||fetch(req)))
})
