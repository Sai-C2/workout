const {requireLaunch,root,base,vpDefault,output,scratch}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const errors=[];
let version=root;
const server=http.createServer((q,r)=>{
 const name=q.url.split('?')[0].slice(1)||'index.html';
 if(name==='favicon.ico'){r.writeHead(204);return r.end()}
 if(!/^(index.html|sw.js|manifest.webmanifest|icon-\d+.png)$/.test(name)){r.writeHead(404);return r.end()}
 r.setHeader('Content-Type',name==='sw.js'?'text/javascript':name==='index.html'?'text/html; charset=utf-8':name.endsWith('png')?'image/png':'application/manifest+json');
 r.setHeader('Cache-Control','no-cache');r.end(fs.readFileSync(path.join(version,name)));
});
const seed={v:1,start:'2027-01-04',prep:{s30:1},logs:{},step:1,max:11,savedAt:5};
async function open(options={}){
 const c=await browser.newContext({viewport:vpDefault,hasTouch:true,serviceWorkers:'block',...options});
 await c.route('**/*',rt=>rt.request().url().startsWith(url)?rt.continue():rt.abort());
 const p=await c.newPage();p.setDefaultTimeout(9000);
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}});
 await p.clock.setFixedTime(new Date(2027,0,4,14));
 await p.addInitScript(s=>{
   if(!localStorage.getItem('workout-2027'))localStorage.setItem('workout-2027',JSON.stringify(s));
   const raw=HTMLCanvasElement.prototype.getContext;
   globalThis.contexts=new Set();
   HTMLCanvasElement.prototype.getContext=function(type,...a){
     const g=raw.call(this,type,...a);
     if(g&&type.startsWith('webgl'))contexts.add(g);
     return g;
   };
 },seed);
 return p;
}
let browser,url;
async function ready(p){
 await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.ready);
}
async function shot(p,name){
 await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.effect?.getTiming().iterations!==Infinity?a.finished.catch(()=>{}):null)));
 await p.waitForTimeout(240);
 await p.screenshot({path:output+name+'.png'});
}
async function shots(p){
 await p.evaluate(()=>{tab='moves';render()});await shot(p,'thumbs');
 await p.evaluate(()=>move('goblet'));await shot(p,'popup');
 await p.locator('[data-a=way]').last().click();await p.waitForTimeout(1550);await shot(p,'bad');
 await p.evaluate(()=>{close();start('q1d1',1);P.i=P.st.findIndex(x=>x.id==='row1');player()});await shot(p,'player');
 await p.evaluate(()=>shut());
}
async function run(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch(requireLaunch());
 try{
  if(process.argv.includes('--rollback')){await updateDuringWorkout();await rollback();assert.deepEqual(errors,[]);return}
  const p=await open();await ready(p);
  await shots(p);
  if(!process.argv.includes('--shots'))await checks(p);
  assert.deepEqual(errors,[]);
  console.log('PASS',vpDefault);
 }finally{await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

async function updateDuringWorkout(){
 const live=path.join(scratch,'live6');
 fs.mkdirSync(live,{recursive:true});
 for(const f of ['index.html','sw.js','icon-192.png','icon-180.png','icon-512.png','manifest.webmanifest'])
   fs.writeFileSync(path.join(live,f),require('node:child_process').execFileSync('git',['show','origin/main:'+f],{cwd:root,maxBuffer:4000000}));
 assert.equal(fs.readFileSync(path.join(live,'sw.js'),'utf8').replace('workout-6','workout-7'),fs.readFileSync(path.join(root,'sw.js'),'utf8').replaceAll('\r',''));
 version=live;
 const p=await open({serviceWorkers:'allow'});
 await ready(p);
 await p.waitForFunction(async()=>navigator.serviceWorker.controller&&(await caches.keys()).includes('workout-6'));
 await p.evaluate(()=>{
   start('q1d0',1);
   P.i=P.st.findIndex(x=>x.k==='set'&&x.id==='goblet'&&x.j===0);player();
   window.openWorkout=P;
 });
 const log=async()=>{
   await p.locator('#player [data-f=r][data-n="1"]').click();
   await p.locator('#player [data-a=done]').click();
   return p.evaluate(async()=>{await flush();return S.logs[today()].ex.goblet.s.filter(s=>s.d)});
 };
 const first=await log();assert.equal(first.length,1);
 const prior=await p.evaluate(()=>[main.draws,P.i,P.t]);
 assert(prior[2]);
 version=root;
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
 await p.waitForFunction(async()=> (await caches.keys()).join()==='workout-7');
 await p.waitForTimeout(3000);
 assert(await p.evaluate(([n,i])=>window.openWorkout===P&&P.i===i&&P.t&&main.draws>n&&!main.follow,prior));
 await p.locator('#player .go[data-a=next]').click();
 const both=await log();assert.equal(both.length,2);assert.deepEqual(both[0],first[0]);
 const next=await p.evaluate(()=>P.i);
 await p.context().setOffline(true);
 await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.ready);
 assert.deepEqual(await p.evaluate(()=>{
   if(!main.follow||unfinished()!==today()||S.logs[today()].done)return null;
   start('q1d0',1);return [P.i,S.logs[today()].ex.goblet.s.filter(s=>s.d)];
 }),[next,both]);
 await p.context().setOffline(false);
 version=live;
 await p.evaluate(async()=>{
   const r=await navigator.serviceWorker.ready;
   const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true}));
   await r.update();await changed;
 });
 await p.waitForFunction(async()=> (await caches.keys()).join()==='workout-6'&&navigator.serviceWorker.controller?.state==='activated'&&
    !(await (await caches.match('./')).text()).includes('follow(dt)'));
 await p.context().setOffline(true);
 await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.ready);
 assert.deepEqual(await p.evaluate(()=>{
   if(main.follow||unfinished()!==today()||S.logs[today()].done)return [!!main.follow,unfinished(),today(),S.logs[today()]?.done];
   start('q1d0',1);return [P.i,S.logs[today()].ex.goblet.s.filter(s=>s.d)];
 }),[next,both]);
 await p.context().close();
 console.log('PASS 6 -> 7 -> 6 without reload, logged during update, manual offline resume at step',next,JSON.stringify(both));
}
async function rollback(){
 let both;version=base;
 const p=await open({serviceWorkers:'allow'});
 const records=()=>p.evaluate(()=>Object.entries(S.logs[today()]?.ex||{}).flatMap(([id,l])=>l.s.flatMap((s,i)=>s?.d?[[id,i,s.w,s.r]]:[])));
 const add=async(i)=>{
   await p.evaluate(i=>{
     start('q1d0',1);
     P.i=P.st.findIndex(x=>x.id==='goblet'&&x.k==='set'&&x.j===i);
     player();
   },i);
   await p.locator('#player [data-f=r][data-n="1"]').click();
   await p.locator('#player [data-a=done]').click();
   await p.evaluate(async()=>{await flush();shut()});
 };
 const confirm=async v=>{
   await p.waitForFunction(async v=>{
     const keys=(await caches.keys()).filter(k=>k.startsWith('workout-'));
     if(keys.join()!=='workout-'+v||!navigator.serviceWorker.controller)return false;
     const c=await caches.open(keys[0]),page=await c.match('./');
     return (await c.keys()).length===5&&page&&(await page.text()).includes('id="coach-runtime"')===(v===7)
   },v);
   assert.equal(await p.evaluate(()=>!!window.Coach3D),v===7);
 };
 await ready(p);await confirm(3);
 await add(0);const one=await records();assert.equal(one.length,1);
 for(const [dir,v] of [[root,7],[base,3]]){
   version=dir;
   await ready(p);
   await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
   await confirm(v);
   if(v===7){
     assert.deepEqual(await records(),one);await add(1);
     both=await records();assert.equal(both.length,2);assert.deepEqual(both.slice(0,1),one);
   }
   assert.deepEqual(await records(),both);
   await p.context().setOffline(true);
   await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.ready);
   await confirm(v);
   assert.deepEqual(await records(),both);
   if(v===7){await p.evaluate(()=>move('fly'));await p.waitForFunction(()=>document.querySelector('.mvc').st.draws>=2)}
   await p.context().setOffline(false);
   console.log('workout-'+v,'online + offline',JSON.stringify(await records()));
 }
 version=root;await p.context().close();
}
async function checks(p){
 await p.waitForTimeout(420);
 const summary=await p.evaluate(async()=>{
   const active=()=>[...contexts].filter(g=>!g.isContextLost()).length;
   const tick=()=>new Promise(r=>requestAnimationFrame(r));
   const ok=(v,why)=>{if(!v)throw Error(why)};
   let peak=0,pins=0,changed=0;
   const collect=s=>{
     const {cv,x}=s;
     const sample=x.getImageData(0,0,cv.width,cv.height).data;
     let painted=0,hash=0;
     for(let j=0;j<sample.length;j+=16){
       if(sample[j]<85&&sample[j+1]<100&&sample[j+2]>55){painted++;hash=(Math.imul(hash,31)+j)|0}
     }
     ok(painted>30&&s.draws&&!s.failed,'blank '+s.id);
     return hash;
   };
   const validate=s=>{
     const a=s.area,c=Coach3D.camera(s.id,a.pw/a.ph,s.yaw,s.tilt);
     const current=CoachMoves.pose(s.id,s.frame);
     for(const [i,b] of s.pins.entries()){
       const [x,y]=c.project(current.labels[b.i].point);
       ok(Math.abs(b.px-(a.left+a.w*(.5+x/c.cw)))<.01&&Math.abs(b.py-(a.top+a.h*(.5-y/c.ch)))<.01,'pin '+s.id);
       ok(b.a>=b.bw/2&&b.a+b.bw/2<=s.cv.clientWidth&&b.b>=b.bh/2&&b.b+b.bh/2<=s.cv.clientHeight,'cue bounds '+s.id);
       ok(s.pins.slice(0,i).every(q=>Math.abs(q.a-b.a)>=(q.bw+b.bw)/2||Math.abs(q.b-b.b)>=(q.bh+b.bh)/2),'overlap '+s.id);
       pins++;
     }
   };
   const ids=Object.keys(CoachClips);
   ok(ids.length===71,'clip count');
   for(const id of ids){
     const c=CoachClips[id];
     move(c.base);
     if(c.x)document.querySelector('.two2 button:last-child').click();
     const s=document.querySelector('.mvc').st;
     await tick();await tick();
     ok(s.id===id&&s.t>0,'popup motion '+id);
     s.t=0;s.dirty=true;s.draw(0);validate(s);const before=collect(s);
     s.t=c.x?1.7:(id==='w-circles'?62:c.phases[1])/CoachFPS;s.dirty=true;s.draw(0);validate(s);
     ok(collect(s)!==before,'no pixel change '+id);changed++;
     s.orbit([s.yaw+47,34]);s.draw(0);validate(s);
     peak=Math.max(peak,active());ok(peak<=2,'contexts '+peak);
     close();ok(active()<=1,'leaked popup');
   }
   start('q1d0',1);await tick();
   for(const id of ids){
     main.show(id);main.draw(.05);
     const h=collect(main);validate(main);
     const c=CoachClips[id];
     main.t=c.x?1.7:(id==='w-circles'?62:c.phases[1])/CoachFPS;
     main.dirty=true;main.draw(0);validate(main);
     ok(collect(main)!==h,'player motion '+id);
   }
   ok(!CoachRig.faults.length,'pose errors '+CoachRig.faults.join());
   main.show('goblet');move('goblet');await tick();peak=Math.max(peak,active());ok(peak<=2,'over budget');
   return {changed,player:ids.length,pins,peak};
 });
 console.log(summary);
 const frozen=await p.evaluate(()=>main.draws);
 const read=()=>p.evaluate(()=>{const s=document.querySelector('.mvc').st;return [s.yaw,s.tilt,s.t,s.draws]});
 const surface=p.locator('.mvc'),box=await surface.boundingBox(),X=box.x+box.width/2,Y=box.y+box.height*.65;
 const tool=name=>p.locator('#dlg .orbit button').filter({hasText:new RegExp('^'+name+'$')});
 let start=await read();
 await p.mouse.move(X,Y);await p.mouse.down();await p.mouse.move(X+90,Y-75,{steps:6});
 const mid=await read();await p.mouse.up();
 assert(mid[0]>start[0]&&mid[1]>start[1]&&mid[2]>start[2]);
 await p.locator('#dlg .orbit button').first().click();
 const stopped=await read();await p.waitForTimeout(150);
 assert.deepEqual(await read(),stopped);
 await p.locator('#dlg .orbit button').nth(1).click();
 assert.equal(await surface.evaluate(c=>c.st.speed),.5);
 for(const [name,a,t] of [['Front',90,0],['Side',0,0],['Back',-90,0],['Top',0,90],['Reset',27,9]]){
   await tool(name).click();assert.deepEqual((await read()).slice(0,2),[a,t]);
 }
 await tool('Tilt').click();assert((await read())[1]>9);
 const session=await p.context().newCDPSession(p);
 async function swipe(x,y,dx,dy){
   for(let i=0;i<=9;i++){
     await session.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':i===9?'touchEnd':'touchMove',
       touchPoints:i===9?[]:[{x:x+dx*i/8,y:y+dy*i/8}]});
     await p.waitForTimeout(18);
   }
 }
 const settled=()=>p.waitForFunction(()=>!document.querySelector('.mvc').st.aim);
 await swipe(X,Y,105,3);await settled();assert((await read())[0]>50);
 const tiltBox=await tool('Tilt').boundingBox(),yaw=(await read())[0];
 await swipe(tiltBox.x+tiltBox.width/2,tiltBox.y+18,1,-48);
 await settled();
 const tilted=await read();
 assert(Math.abs(tilted[1]-(34+48*.7-3*140/box.height))<.15&&tilted[0]===yaw,'tilt follows target');
 const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
 for(const second of [false,true]){
   await touch('touchStart',[X,Y]);await touch('touchMove',[X+58,Y]);
   await p.waitForFunction(()=>document.querySelector('.mvc').st.dragging);
   if(second)await touch('touchStart',[X+58,Y],[X-40,Y]);
   if(second)await settled();
   await touch('touchCancel');await settled();
   const angle=await read();await p.waitForTimeout(70);
   assert.deepEqual((await read()).slice(0,2),angle.slice(0,2));
 }
 await tool('Front').focus();await p.keyboard.press('Enter');
 assert.deepEqual((await read()).slice(0,2),[90,0]);
 if(vpDefault.width===390){
    const before=await read();await swipe(X,Y,2,-160);
    await p.waitForFunction(()=>document.querySelector('.pn').scrollTop>0);
    assert.equal((await read())[0],before[0]);
 }
 await p.evaluate(()=>{const s=document.querySelector('.mvc').st;
   window.ext=s.host.gpu.gl.getExtension('WEBGL_lose_context');ext.loseContext()});
 await p.waitForFunction(()=>document.querySelector('.mvc').st.host.gpu.lost);
 await p.waitForTimeout(130);
 await p.evaluate(()=>ext.restoreContext());
 await p.waitForFunction(()=>!document.querySelector('.mvc').st.host.gpu.lost&&!document.querySelector('.mvc').st.bar.classList.contains('unavailable'));
 assert.equal(await p.evaluate(()=>main.draws),frozen);
 await p.evaluate(()=>close());
 await p.waitForFunction(n=>main.draws>n,frozen);
 const zone=await p.locator('#player .orbit-area').boundingBox();
 const prior=await p.evaluate(()=>[main.yaw,main.t]);
 await swipe(zone.x+zone.width*.52,zone.y+zone.height*.55,98,0);
 assert(await p.evaluate(([a,t])=>main.yaw>a&&main.t>t,prior));
 await p.getByRole('button',{name:'Top view',exact:true}).click();
 assert.equal(await p.evaluate(()=>main.tilt),90);
 await p.evaluate(()=>shut());
 await p.waitForTimeout(450);
 await swipe(110,360,2,-210);
 await p.waitForFunction(()=>scrollY>0);
 await p.context().close();
 for(const mode of ['noGL','failure','missing','reduced']){
    const q=await open({reducedMotion:mode==='reduced'?'reduce':'no-preference'});
    if(mode==='noGL')await q.addInitScript(()=>{
      const raw=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(t,...a){return t.startsWith('webgl')?null:raw.call(this,t,...a)};
    });
    if(mode==='missing')await q.route(url,rt=>rt.fulfill({contentType:'text/html; charset=utf-8',
      body:fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script id="coach-runtime">[^]*?<\/script>/,'')}));
    await ready(q);
    await q.evaluate(mode=>{if(mode==='failure')Coach3D.create=()=>{throw Error('simulated')};move('row1')},mode);
    await q.waitForFunction(()=>poster.naturalWidth&&!document.querySelector('.mvc').st.dirty);
    const r=await q.evaluate(()=>{
      const s=document.querySelector('.mvc').st;
      const data=s.x.getImageData(0,90,s.cv.width,s.cv.height-90).data;
      return [s.play,!!s.draws,data.some((v,i)=>i%4===0&&v<70)];
    });
    assert(r[2]&&r[1]===(mode==='reduced')&&(mode!=='reduced'||!r[0]),mode+' '+r);
    assert(await q.evaluate(async()=>{
      close();start('q1d0',1);P.i=P.st.findIndex(x=>x.k==='set');player();const x=P.st[P.i];done();await flush();
      return S.logs[today()].ex[x.id].s[x.j].d&&!!P.t;
    }));
    await q.context().close();
 }
}
