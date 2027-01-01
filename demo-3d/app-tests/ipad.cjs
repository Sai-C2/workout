const {requireLaunch,vpDefault}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch(requireLaunch());
 try{
   const p=await browser.newPage({viewport:vpDefault,hasTouch:true});
   p.setDefaultTimeout(15000);
   const errors=[],url='http://localhost/';
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
   await p.route('**/*',r=>{
     if(r.request().url()===url)return r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'});
     if(r.request().url()===url+'ipad.html'&&r.request().isNavigationRequest())return r.fulfill({path:__dirname+'/../speed/ipad.html',contentType:'text/html'});
     errors.push(r.request().url());return r.abort()
   });
   await p.goto(url);
   const keys=['workout-2027','workout-2027-t','workout-sync'];
   await p.evaluate(async keys=>{
     for(const k of keys)localStorage.setItem(k,'sentinel '+k);
     await new Promise((ok,no)=>{
       const r=indexedDB.open(keys[0],1);
       r.onupgradeneeded=()=>r.result.createObjectStore('kv');
       r.onerror=no;
       r.onsuccess=()=>{
         const tx=r.result.transaction('kv','readwrite');
         for(const name of ['cal','sync','data'])tx.objectStore('kv').put('sentinel '+name,name);
         tx.oncomplete=()=>{r.result.close();ok()}
       }
     })
   },keys);
   await p.addInitScript(()=>{
     window.access=[];
     for(const [p,k] of [[Storage.prototype,'getItem'],[Storage.prototype,'setItem'],[IDBFactory.prototype,'open'],[Storage.prototype,'removeItem']]){
       const f=p[k];p[k]=function(name,...a){access.push(name);return f.call(this,name,...a)}
     }
     document.addEventListener('securitypolicyviolation',e=>access.push('blocked '+e.blockedURI))
   });
   await p.goto(url+'ipad.html');
   await p.waitForFunction(()=>document.documentElement.dataset.ready);
   await p.evaluate(async()=>{S.step=3;await flush();move('rdl')});
   await p.waitForFunction(()=>document.querySelector('.mvc').st.draws&&document.querySelector('output').textContent.includes('fps'));
   const summary=await p.evaluate(async()=>{
     close();S.step=4;await flush();keepSY();
     return {text:document.querySelector('output').textContent,access:[...new Set(access)],workers:(await navigator.serviceWorker.getRegistrations()).length}
   });
   assert.match(summary.text,/Test page.*fps.*worst.*\nTouch.*resizes/);
   assert(summary.access.length&&summary.access.every(k=>k.startsWith('coach-test-')),JSON.stringify(summary));
   assert.equal(summary.workers,0);
   assert.deepEqual(await p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys),keys.map(k=>'sentinel '+k));
   assert.deepEqual(await p.evaluate(()=>new Promise(ok=>{
     const r=indexedDB.open('workout-2027',1);
     r.onsuccess=()=>{const a=r.result.transaction('kv').objectStore('kv').getAll();a.onsuccess=()=>ok(a.result)}
   })),['sentinel cal','sentinel data','sentinel sync']);
   assert.deepEqual(errors,[]);console.log('PASS test page, HUD, 3 local keys, 3 IDB records, zero subrequests or registrations')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
