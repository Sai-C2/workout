// node demo-3d/app-tests/drag.cjs [before|after] [width] [CPU multiplier]
// Each run uses Chromium touch dispatch, then replays the input schedule
// through the same handlers at three deterministic display rates.
const {requireLaunch,vpDefault}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const {open,setup,setBrowser}=require('./sharpness.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const [which='after',W=vpDefault.width,cpu=1]=process.argv.slice(2);
const size=({390:[390,844,3],1180:[1180,820,2],820:[820,1180,2],1440:[1440,900,1.25]})[W];
const rows=[],errors=[];
function install(){
 const metrics=window.dragStats={};
 const mark=key=>{if(metrics.active)metrics[key]++};
 function hook(proto,key,field){
   const raw=proto[key];
   proto[key]=function(...args){mark(field);return raw.apply(this,args)}
 }
 function prop(proto,key,op,field){
   const d=Object.getOwnPropertyDescriptor(proto,key),raw=d[op];
   d[op]=function(...a){mark(field);return raw.apply(this,a)};
   Object.defineProperty(proto,key,d)
 }
 hook(window,'getComputedStyle','reads');
 hook(Element.prototype,'getBoundingClientRect','reads');
 for(const k of ['clientWidth','clientHeight'])prop(Element.prototype,k,'get','reads');
 for(const k of ['offsetWidth','offsetHeight'])prop(HTMLElement.prototype,k,'get','reads');
 for(const k of ['width','height'])prop(HTMLCanvasElement.prototype,k,'set','resizes');
 for(const k of ['texImage2D','renderbufferStorage'])hook(WebGLRenderingContext.prototype,k,'resizes');
 const crop=Coach3D.crop;
 Coach3D.crop=function(...a){const t=performance.now(),r=crop(...a);metrics.camera+=performance.now()-t;return r};
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
   addEventListener(type,e=>{
     if(e.pointerType!=='touch')return;
     if(type==='pointerdown'){
       Object.assign(metrics,{active:true,down:performance.now(),start:subject.yaw,last:subject.yaw,frames:[],events:[],resizes:0,reads:0,levels:0,probes:0});
       metrics.level=subject.pacer.level;
     }else if(type==='pointermove')metrics.events.push([performance.now()-metrics.down,e.clientX]);
     else metrics.active=false;
   },true)
 }
}
function begin(){
 const s=subject,m=dragStats,target=s.o.full?$('.orbit-area'):s.cv;
 const rect=target.getBoundingClientRect(),w=rect.width,x=rect.left+.18*w,y=rect.top+.61*rect.height;
 if(!target.contains(document.elementFromPoint(x,y)))throw Error('surface covered '+s.id);
 const gpu=s.host.gpu,raw=gpu.renderer.draw,copy=s.x.drawImage;
 const sample=s.pacer.sample;
 s.pacer.sample=function(...a){const prior=this.testing,r=sample.apply(this,a);if(m.active&&!prior&&this.testing)m.probes++;return r};
 gpu.renderer.draw=function(...a){const r=raw.apply(this,a);m.endGL=performance.now();return r};
 s.x.drawImage=function(...a){const t=performance.now(),r=copy.apply(this,a);m.copy=performance.now()-t;m.endCopy=performance.now();return r};
 let prev,raf;
 function step(t){
   const dt=prev?t-prev:7;prev=t;
   const start=performance.now();m.camera=m.copy=m.endCopy=0;
   present(s,dt/1000);
   const end=performance.now();
   if(m.active){
     m.frames.push([end-m.down,dt,s.yaw-m.last,s.yaw-m.start,end-start,m.camera,m.copy,m.endCopy?end-m.endCopy:0]);
     m.last=s.yaw;
     if(s.pacer.level!==m.level)m.levels++;
     m.level=s.pacer.level;
   }
   raf=requestAnimationFrame(step)
 }
 s.lastDraw=0;raf=requestAnimationFrame(step);
 window.finishDrag=()=>{
   cancelAnimationFrame(raf);
   s.x.drawImage=copy;gpu.renderer.draw=raw;s.pacer.sample=sample;
   if(s.failed||m.active||!m.events.length)throw Error('touch not delivered '+s.id);
   return {...m,delta:s.yaw-m.start}
 };
 return {x,y,w}
}
// Reuse the dispatched coordinates including their sub-frame phase.
// Only the display clock is synthetic. The camera integrator runs
// independently of GL so replay cannot introduce scheduler stalls.
function replay({path,hz,x,y,w}){
 const s=subject,el=s.o.full?$('.orbit-area'):s.cv;
 const capture=el.setPointerCapture;el.setPointerCapture=()=>{};
 s.orbit(s.initial(),'Reset');
 const event=clientX=>({clientX,clientY:y,pointerType:'touch',pointerId:1,isPrimary:true,button:0});
 const start=s.yaw,tick=1000/hz,steps=[];
 let prev=start,j=0;
 el.onpointerdown(event(x));
 for(let t=3.7;t<=path.at(-1)[0];t+=tick){
   while(j<path.length&&path[j][0]<=t)el.onpointermove(event(path[j++][1]));
   s.follow?.(tick/1000);
   if(t>=140)steps.push([t,tick,s.yaw-prev,s.yaw-start]);
   prev=s.yaw
 }
 el.onpointerup(event(path.at(-1)[1]));
 for(let n=0;n<hz;n++)s.follow?.(tick/1000);
 el.setPointerCapture=capture;
 return {steps,delta:s.yaw-start}
}
const round=x=>+x.toFixed(3);
function stats(frames,velocity,events){
 // Estimate when the finger crossed each displayed angle by linear
 // interpolation between actual received positions. This excludes
 // CDP transport and input latency before the page receives the event.
 function crossing(angle){
   if(!events)return angle/velocity;
   const i=events.findIndex(e=>e[1]>=angle-1e-6);
   if(i<0)return events.at(-1)[0];
   if(i===0)return events[0][0];
   const [t,x]=events[i-1],[u,y]=events[i];
   return t+(angle-x)*(u-t)/(y-x||1)
 }
 const dist=frames.map(v=>v[2]),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const avg=mean(dist);
 const q=(k,p)=>round(frames.map(f=>f[k]).sort((a,b)=>a-b)[Math.ceil(frames.length*p)-1]);
 return {n:frames.length,still:round(100*dist.filter(v=>Math.abs(v)<1e-6).length/dist.length),
  step:round(avg),cv:round(Math.sqrt(mean(dist.map(x=>(x-avg)**2)))/avg),
  lag:round(mean(frames.map(f=>f[0]-crossing(f[3])))),
  ms:[q(1,.5),q(1,.95),q(1,1)],...(frames[0].length>4?{cpu:[q(4,.5),q(4,.95)],meanCPU:round(mean(frames.map(f=>f[4]))),
    parts:[5,6,7].map(i=>round(mean(frames.map(f=>f[i]))))}:{})}
}
async function test(){
 const browser=await chromium.launch(requireLaunch());setBrowser(browser);
 try{
   const p=await open(size,which==='before'?'80a7018':'after');
   p.on('pageerror',e=>errors.push(e.message));
   const cdp=await p.context().newCDPSession(p);
   await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
   await p.evaluate(install);
   if(+cpu>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:+cpu});
   const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:1}]});
   for(const place of ['player','popup'])for(const id of ['rdl','pushup','sideplank','march'])for(const rate of [60,120]){
     await setup(p,place,id,20);
     await p.evaluate(()=>subject.orbit(subject.initial(),'Reset'));
     await p.waitForTimeout(60);
     const {x,y,w}=await p.evaluate(begin);
     await p.waitForTimeout(75);
     const duration=600,path=[],v=.6*w/duration;
     for(let i=1;i<=duration*rate/1000;i++){
       const t=i*1000/rate+(i===duration*rate/1000?0:1.8*Math.sin(i*2.4));
       path.push([t,x+t*v]);
     }
     const sent=[send('touchStart',x,y)],t0=performance.now();
     for(const [time,pos] of path){
       const wait=time+t0-performance.now();
       if(wait>0)await new Promise(ok=>setTimeout(ok,wait));
       sent.push(send('touchMove',pos,y))
     }
     await Promise.all(sent);await send('touchEnd');
     await p.waitForTimeout(285);
     const m=await p.evaluate(()=>finishDrag());
     const frames=m.frames.filter(f=>f[0]>140&&f[0]<duration);
     assert(frames.length>5,'insufficient frames '+frames.length);
     const row={place,id,rate,events:m.events.length,resizes:m.resizes,reads:m.reads,levels:m.levels,probes:m.probes,delta:round(m.delta),
       live:stats(frames,198/duration,m.events.map(([t,pos])=>[t,(pos-x)*330/w]))};
     for(const hz of [60,120,144]){
       const r=await p.evaluate(replay,{path,hz,x,y,w});
       row[hz]=stats(r.steps,198/duration);
       if(which==='after'){
         if(Math.abs(r.delta-198)>.01||row[hz].still||row[hz].cv>.25||row[hz].lag<25||row[hz].lag>52)errors.push([id,hz,r.delta,row[hz]])
       }
     }
     rows.push(row);
     console.log(place,id,rate,'read/resize',m.reads,m.resizes,'moves',row.events,'frozen',row.live.still,'lag',row.live.lag,'CV',row.live.cv,'angle',row.delta);
     if(row.reads||row.resizes||row.live.still>5||Math.abs(row.delta-198)>.15||row.levels||row.probes)errors.push([id,place,rate,row.live.still,row.delta,row.levels]);
   }
   await p.close();
   fs.writeFileSync(__dirname+'/../speed/drag-'+which+'-'+W+'-'+cpu+'.json',JSON.stringify(rows,null,2)+'\n');
   assert.deepEqual(errors,[],'drag regressions '+JSON.stringify(errors.slice(0,3)));
   console.log('PASS',rows.length,'live drags and',rows.length*3,'replays')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
