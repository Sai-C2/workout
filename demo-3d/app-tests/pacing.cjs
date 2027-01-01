const assert=require('node:assert/strict'),Pacer=require('../stage.js');
const {vpDefault,requireLaunch}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const {open,setup,setBrowser}=require('./sharpness.cjs');
// Vsync-quantised GPU model from reference/pace.cjs. Seeded jitter
// and isolated two-refresh stalls make failures reproducible.
function simulate(name,hz,times,expected,fps,seed,idle=false){
 const p=new Pacer(),tick=1000/hz,log=[],phase=10+seed;
 if(idle)for(let i=0;i<6;i++)p.idle(tick);
 let t=0,n=0,late=0,duration=0,settled=0;
 while(t<20000){
   const level=p.level,work=times[level]??times.at(-1);
   const g=Math.max(1,Math.ceil(work/tick-.02))*tick;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const stall=(++n%113===phase)?2*tick:0;
   const gap=g+(seed/2**32-.5)*.6+stall;
   p.sample(gap,3);t+=g+stall;
   if(p.level!==level)log.push([Math.round(t),p.level]);
   if(!settled&&p.period)settled=Math.round(t);
   if(t>10000){late++;duration+=g+stall}
 }
 const delivered=1000*late/duration;
 assert.equal(p.level,expected,name+' '+JSON.stringify(log));
 assert(Math.abs(delivered-fps)<fps*.04,name+' fps '+delivered);
 assert(settled>0&&settled<=1100&&log.length<=6&&log.every(([t])=>t<=settled),name+' unstable '+JSON.stringify(log));
 return {name,hz,level:p.level,fps:delivered.toFixed(1),ms:settled,changes:log.length};
}
function checkController(){
 const cases=[
   ['Low Power',30,[4],0,30],
   ['light',60,[6],0,60],
   ['light',120,[4],0,120],
   ['10 to 6',120,[10,6],1,120],
   ['25 to 12',60,[25,12],1,60],
   ['needs L3',60,[32,22,18,15,14,13],3,60],
   ['25 to 12',120,[25,12],1,60],
   ['very slow',60,[60,45,40,36,32,30],4,30],
   ['borderline',60,[17.2,12],1,60],
   ['needs L5',60,[32,29,25,22,18,15],5,60],
   ['needs L4',120,[33,32,30,27,22,22],4,40],
   ['idle 30',30,[4],0,30,true],
   ['idle 60',60,[4],0,60,true],
   ['idle 120',120,[4],0,120,true],
   ['busy after idle',60,[25,12],1,60,true],
 ];
 const rows=[];
 for(const [name,hz,times,expected,fps,idle] of cases){
   for(let seed=1;seed<=8;seed++){
     const row=simulate(name,hz,times,expected,fps,seed,idle);
     if(seed===1)rows.push(row);
   }
 }
 console.table(rows);
 // Same busy cadence, but Low Power Mode ends during a hold.
 const switched=new Pacer();
 for(let i=0;i<6;i++)switched.idle(33);
 for(let i=0;i<90;i++)switched.sample(33);
 assert.equal(switched.level,0);
 for(let i=0;i<6;i++)switched.idle(16.67);
 for(let i=0;i<90;i++)switched.sample(switched.level?16.67:33);
 assert.equal(switched.level,1);
 // Three retries after about one, two and four minutes of active time.
 const p=new Pacer(),tries=[];
 for(let i=0;i<60*450;i++){
   const prior=p.level;
   p.sample(prior?1000/60:1000/30,3);
   if(prior&&!p.level)tries.push(i/60)
 }
 assert.equal(tries.length,3);
 assert(tries[0]>=59&&tries[1]-tries[0]>=119&&tries[2]-tries[1]>=239);
 for(let i=0;i<60;i++)p.sample(8.33,3);
 assert.equal(p.level,0,'recover after cadence change');
}
async function run(){
 checkController();
 if(process.argv.includes('--sim'))return;
 const browser=await chromium.launch(requireLaunch());setBrowser(browser);
 try{
  const {width,height}=vpDefault;
  const p=await open([width,height,width===390?3:width===1440?1.25:2],'after');
  await setup(p,'player','rdl',22);
  const stats=await p.evaluate(async()=>{
   const tick=()=>new Promise(requestAnimationFrame);
   const s=main;
   const idle=label=>{
    const n=s.draws;
    for(let i=0;i<12;i++)present(s,1/120);
    if(n!==s.draws||s.failed)throw Error(label);
   };
   const first=await tick(),t0=s.t,n=s.draws;
   let prev=first;
   for(let i=0;i<24;i++){
     const t=await tick();
     present(s,(t-prev)/1000);prev=t;
   }
   const draws=s.draws-n,drift=s.t-t0-(prev-first)/1000;
   const gl=s.host.gpu.gl,viewport=gl.viewport;
   let last=Infinity;
   for(let i=0;i<=5;i++){
     let area=0;
     gl.viewport=function(x,y,w,h){area+=w*h;viewport.call(this,x,y,w,h)};
     s.lastDraw=0;s.pacer.level=i;s.pacer.best=33;s.dirty=true;present(s,.01);
     if(!(area>0&&area<last)||s.host.gpu.cv.width!==s.region.width||s.host.gpu.cv.height!==s.region.height)
       throw Error('sample grid '+i+' '+area+' vs '+last);
     last=area;
   }
   gl.viewport=viewport;
   s.pacer.best=120;s.lastDraw=0;s.dirty=true;present(s,.01);
   if(s.host.gpu.cv.width>=s.region.width)throw Error('slow path');
   s.play=false;present(s,0);
   if(s.host.gpu.cv.width!==s.region.width||s.region.samples<3||s.region.quick)throw Error('pause');
   idle('paused');
   s.play=true;s.t=1.6;Object.defineProperty(document,'hidden',{configurable:true,value:true});
   idle('hidden');delete document.hidden;
   $('#dlg').hidden=false;idle('covered');$('#dlg').hidden=true;
   s.t=.1;s.dirty=true;present(s,0);idle('hold');
   const level=s.pacer.level;
   if(level!==5)throw Error('lost level on pause');
   s.show('pushup');present(s,.01);
   move('rdl');const firstPopup=$('.mvc').st;
   firstPopup.pacer.level=3;present(firstPopup,.01);close();
   move('pushup');const nextPopup=$('.mvc').st;
   if(nextPopup.pacer.level!==3||s.pacer.level!==level)throw Error('lost level across popup');
   close();
   if(s.pacer.level!==level)throw Error('lost level on close');
   return {draws,drift};
  });
  assert.equal(stats.draws,24,'missed active RAF');
  assert(Math.abs(stats.drift)<1e-8);
  await setup(p,'thumbnail','rdl',0);
  assert(await p.evaluate(()=>{
    const n=subject.draws;
    for(let i=0;i<12;i++)present(subject,1/60);
    return n>0&&subject.draws===n
  }));
  console.log('PASS 120 simulations, back-off, native ladder, persistence, 24/24 active RAF, clock, AA recovery and 5 idle cases');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
