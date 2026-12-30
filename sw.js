/* keeps the app working offline, and shows the daily alarm */
const C='workout-3',F=['./','icon-192.png?v=3','icon-180.png?v=3','icon-512.png?v=3','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('workout-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;const nav=r.mode==='navigate',k=nav?'./':r;
 const box=caches.open(C);let kept;const net=fetch(nav?new Request(r.url,{cache:'no-cache'}):r).then(x=>{if(x.ok){const y=x.clone();kept=box.then(c=>c.put(k,y))}return x});
 e.waitUntil(net.then(()=>kept).catch(()=>{})); /* a slow update still gets saved for next time */
 e.respondWith((async()=>{const old=await(await box).match(k);if(!old)return net;return Promise.race([net.then(x=>x.ok?x:old,()=>old),new Promise(f=>setTimeout(()=>f(old),4000))])})())});
const label=()=>new Promise(ok=>{const q=indexedDB.open('workout-2027',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onerror=()=>ok('');q.onsuccess=()=>{try{const g=q.result.transaction('kv').objectStore('kv').get('cal'),d=new Date(),k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;g.onsuccess=()=>{ok(g.result?.[k]||'');q.result.close()};g.onerror=()=>ok('')}catch(x){ok('')}}});
self.addEventListener('push',e=>e.waitUntil((async()=>{let m={};try{m=e.data.json()}catch(x){}const t=await Promise.race([label().catch(()=>''),new Promise(f=>setTimeout(()=>f(''),1500))]);await self.registration.showNotification(m.test?'Alarm test':'Time to work out',{body:t,tag:'workout',renotify:true,icon:'icon-192.png?v=3',data:1})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(c=>c.length?c[0].focus():self.clients.openWindow('./')))});
