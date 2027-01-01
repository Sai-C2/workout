// node demo-3d/app-tests/sharpness.cjs [--proof] [--bench] [--slow] [1180 ...]
// Screenshots come from Chrome's compositor in device pixels. No scaling
// in the proof sheets, even for the old, visibly upscaled player.
const {root,fixture,requireLaunch}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const sizes=[[1180,820,2],[390,844,3],[820,1180,2],[1440,900,1.25],[2560,1440,1],[3840,2160,1],[2560,1440,1.5]];
const places=['player','popup','home','thumbnail'];
const frames={rdl:36,goblet:34,pushup:30,sideplank:23};
// Chromium's canvas encoder uses a very fast deflate level. Repack
// the same PNG scanlines without changing a single channel.
function compact(png){
 const {inflateSync,deflateSync,crc32}=require('node:zlib');
 const chunks=[];
 let end=0,start;
 for(let i=8;i<png.length;){
   const len=png.readUInt32BE(i);
   if(png.toString('ascii',i+4,i+8)==='IDAT'){
     start??=i;end=i+len+12;
     chunks.push(png.subarray(i+8,end-4));
   }
   i+=len+12;
 }
 const data=deflateSync(inflateSync(Buffer.concat(chunks)),{level:9});
 const block=Buffer.alloc(data.length+12);
 block.writeUInt32BE(data.length);block.write('IDAT',4);data.copy(block,8);
 block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4);
 return Buffer.concat([png.subarray(0,start),block,png.subarray(end)]);
}
const out=path.join(__dirname,'../sharpness');
const args=process.argv.slice(2),proof=args.includes('--proof'),bench=args.includes('--bench'),slow=args.includes('--slow');
const filters=args.filter(x=>!x.startsWith('--'));
const rows=[],errors=[];
let browser,renderer,count=0;
async function open([width,height,deviceScaleFactor],version){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor,serviceWorkers:'block'});
 p.on('pageerror',e=>errors.push(e.message));
 const file=version==='after'?path.join(root,'index.html'):fixture(version);
 await p.route('**/*',r=>r.request().url()==='http://localhost/'?r.fulfill({path:file,contentType:'text/html; charset=utf-8'}):r.fulfill({status:204}));
 await p.addInitScript(()=>{
   // Fix the training day without virtualising RAF or performance.now().
   const Clock=Date,day=+new Date(2027,0,4,14);
   window.Date=class extends Clock{
     constructor(...a){super(...(a.length?a:[day]))}
     static now(){return day}
   };
   localStorage.setItem('workout-2027',JSON.stringify({v:1,start:'2027-01-04',prep:{s30:1},logs:{},step:1,max:11,savedAt:5}));
   // Drive the same present() loop manually on RAF for reproducible poses.
   const raf=requestAnimationFrame;
   window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);
   const timer=setInterval;
   window.setInterval=(f,t,...a)=>t===5000?0:timer(f,t,...a);
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
     if(src instanceof HTMLCanvasElement){
       const g=src.getContext('webgl'),m=this.getTransform();
       if(g)this.copyInfo=[g.drawingBufferWidth,g.drawingBufferHeight,...a,m.a,m.d,m.e,m.f];
     }
     return draw.call(this,src,...a);
   };
 });
 await p.goto('http://localhost/');
 await p.waitForFunction(()=>document.documentElement.dataset.ready);
 await p.addStyleTag({content:'*{transition:none!important;animation:none!important;scroll-behavior:auto!important}'});
 await p.evaluate(async()=>{if(window.Coach3D)await poster.decode()});
 return p;
}
async function setup(p,place,id,f){
 return p.evaluate(({place,id,f})=>{
   if(!$('#dlg').hidden){close();document.querySelectorAll('.out').forEach(o=>o.remove())}
   if(P&&place!=='player'){shut();$('#player').hidden=true}
   if(place==='player'&&!P)start('q1d1',1);
   if(place==='player'){
     const i=P.st.findIndex(v=>v.id===id&&v.k==='set');
     if(i>=0)P.i=i;
     player();
   }
   if(place==='popup')move(id);
   if(place==='home'){tab='today';render();scrollTo(0,0)}
   if(place==='thumbnail'&&tab!=='moves'){tab='moves';render()}
   const cv=place==='thumbnail'?document.querySelector('.tc[data-f="'+id+'"]'):place==='popup'?$('.mvc'):$('#fig');
   const s=window.subject=cv===main.cv?main:cv.st;
   if(place==='thumbnail')cv.scrollIntoView({block:'center'});
   s.show(id,true);s.on=true;s.k=1;s.cam=null;s.boxes=[];s.dimTo=s.dim=0;
   s.play=place!=='thumbnail';
   s.t=s.play?Math.max(0,(f-1)/15):s.c?s.c.i/FPS:0;
   s.dirty=true;s.draw(s.play&&f?1/15:0);
   if(!s.cv.width||s.failed)throw Error('draw failed '+place+' '+id);
   const box=cv.getBoundingClientRect();
   return {w:box.width,h:box.height,x:box.left,y:box.top};
 },{place,id,f});
}
async function check(p,place){
 const row=await p.evaluate(place=>{
   const s=subject,{gl,cv}=s.host.gpu,a=s.area,b=s.cv.getBoundingClientRect(),r=devicePixelRatio;
   const dim=(w,h)=>w+'x'+h;
   const fail=msg=>{throw Error([s.id,place,msg].join(' '))};
   const display=dim(Math.round(b.width*r),Math.round(b.height*r)),canvas=dim(s.cv.width,s.cv.height);
   if(display!==canvas)fail(display+' != '+canvas);
   const w=Math.round(a.w*r),h=Math.round(a.h*r);
   const q=s.region;
   if(!q||Math.abs(w-q.w)>1||Math.abs(h-q.h)>1||q.samples<2)fail('undersized camera');
   const copy=s.x.copyInfo,expected=[q.fixed?q.w:q.width,q.fixed?q.h:q.height,0,q.fixed?q.h-q.height:0,q.width,q.height,a.px+q.left,a.py+q.top,q.width,q.height,1,1,0,0];
   if(!copy||copy.some((n,i)=>n!==expected[i]||!Number.isInteger(n))||copy.length!==14)fail('GL copy '+copy+' expected '+expected);
   if(q.width+2*q.left<q.w-1||q.height+2*q.top<q.h-1)fail('crop');
   if(s.id==='rdl'&&['player','popup'].includes(place)){
     const bg=s.x.getImageData(a.px+3,a.py+a.ph-2,1,1).data;
     if(bg[0]!==213||getComputedStyle(s.bar).backgroundColor!==(place==='player'?'rgba(0, 0, 0, 0)':'rgb(213, 221, 228)'))fail('floor '+bg);
     if(place==='player'&&s.x.getImageData(4,s.cv.height-2,1,1).data[0]!==213)fail('floor ends early');
   }
   const ext=gl.getExtension('WEBGL_debug_renderer_info');
   return {display,canvas,camera:dim(q.w,q.h),gl:dim(copy[0],copy[1]),samples:q.samples,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
 },place);
 renderer=row.renderer;delete row.renderer;count++;
 return row;
}
async function capture(p,dpr){
 const clip=await p.evaluate(r=>{
   const {x,cv}=subject,{width:w,height:h}=cv,box=cv.getBoundingClientRect();
   const a=x.getImageData(0,0,w,h).data;
   // Centre on the upper shirt, away from the overlay text.
   let sx=0,sy=0,n=0;
   for(let y=0;y<h;y+=3)for(let j=0;j<w;j+=3){
     let i=(y*w+j)*4;
     if(Math.abs(a[i]-43)<8&&Math.abs(a[i+1]-65)<8&&Math.abs(a[i+2]-98)<9){sx+=j;sy+=y;n++}
   }
   if(!n)throw Error('no shirt '+subject.id);
   // Choose a busy detail near that centre. Prefer skin and navy
   // together and keep a real outside edge in view at 4K.
   const width=Math.ceil(192/r),height=Math.ceil(156/r);
   const dx=width*w/box.width/12,dy=height*h/box.height/12;
   let tx=sx/n,ty=sy/n,best=-Infinity;
   for(let y=ty-9*dy;y<=ty+9*dy;y+=dy)for(let j=tx-11*dx;j<=tx+11*dx;j+=dx){
     let shirt=0,skin=0,sky=0,hot=0,dark=0;
     for(let v=-5;v<=5;v++)for(let u=-5;u<=5;u++){
       const i=(Math.round(y+v*dy)*w+Math.round(j+u*dx))*4;
       const red=a[i],green=a[i+1],blue=a[i+2];
       if(red<60&&green>40&&blue>70)shirt++;
       if(red>140&&red<230&&green>100&&blue<170)skin++;
       if(red>230&&green>230)sky++;
       if(red>176&&green<108)hot++;
       if(red<75&&blue<84)dark++;
     }
     const score=Math.min(23,shirt)*2+Math.min(20,skin)+Math.min(20,sky)+Math.min(14,hot)+Math.min(15,dark)-.045*(((j-tx)/dx)**2+((y-ty)/dy)**2);
     if(score>best){best=score;sx=j*n;sy=y*n}
   }
   const start=(a,b,c)=>Math.max(0,Math.min(c-b,Math.round(a-b/2)));
   return {x:start(box.x+sx/n*box.width/w,width,innerWidth),y:start(box.y+sy/n*box.height/h,height,innerHeight),width,height};
 },dpr);
 return (await p.screenshot({clip,scale:'device'})).toString('base64');
}
async function saveSheet(p,name,place,shots,poses){
 const data=await p.evaluate(async({shots,name,place,poses})=>{
   const cv=document.createElement('canvas'),x=cv.getContext('2d');
   const images=await Promise.all(shots.flat().map(async s=>{
     const img=new Image();img.src='data:image/png;base64,'+s;await img.decode();return img;
   }));
   const w=images[0].width,h=images[0].height;
   cv.width=w*3+16;cv.height=54+poses.length*(h+24);
   x.fillStyle='#16263f';x.fillRect(0,0,cv.width,cv.height);
   x.fillStyle='white';x.textAlign='center';x.font='bold 15px system-ui';
   x.fillText(name+'    /    '+place+'    /    100% device pixels',cv.width/2,20);
   ['2D   723b4f2','Before   5dc3f6f','Native   workout-5'].forEach((t,j)=>{
     const left=4+j*(w+4);x.fillText(t,left+w/2,44);
     poses.forEach(([id,f],i)=>{
       const y=54+i*(h+24);
       if(!j)x.fillText(id+(place==='thumbnail'?'   still':'   f'+f),cv.width/2,y+15);
       x.drawImage(images[j*poses.length+i],left,y+20);
     });
   });
   return cv.toDataURL().split(',')[1];
 },{shots,name,place,poses});
 fs.mkdirSync(path.join(out,name),{recursive:true});
 fs.writeFileSync(path.join(out,name,place+'.png'),compact(Buffer.from(data,'base64')));
}
async function measure(p,place,spin){
 return p.evaluate(async({spin,slow})=>{
   const s=subject,frames=[];
   const tick=()=>new Promise(r=>requestAnimationFrame(r));
   s.play=true;s.orbit(s.initial(),'Reset');s.lastDraw=0;
   let prev=await tick(),last=prev,min=1;
   while(frames.length<(slow?14:36)){
     const now=await tick();
     if(spin)s.orbit([s.yaw+3,s.tilt]);
     const before=s.draws;
     present(s,Math.min(.05,(now-prev)/1000));prev=now;
     if(s.failed||!s.live)throw Error('not live '+s.id);
     if(before===s.draws)continue;
     frames.push(now-last);last=now;
     min=Math.min(min,s.region.pw/s.region.width);
   }
   s.play=false;await new Promise(r=>setTimeout(r,170));present(s,0);
   const sorted=frames.slice(4).sort((a,b)=>a-b);
   const q=p=>Number(sorted[Math.ceil(p*sorted.length)-1].toFixed(1));
   return [q(.5),q(.95),+min.toFixed(2)];
 },{spin,slow});
}
async function changeScale(p,size){
 const [width,height,dpr]=size;
 await setup(p,'popup','rdl',0);
 await p.evaluate(()=>{subject.play=false;frame(performance.now())});
 const session=await p.context().newCDPSession(p);
 const change=async(deviceScaleFactor)=>{
   await session.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false});
   await p.evaluate(()=>frame(performance.now()));
   assert.equal(await p.evaluate(()=>devicePixelRatio),deviceScaleFactor);
 };
 await change(dpr===2?1.25:2);
 await check(p,'popup');
 await change(dpr);
 await check(p,'popup');
 await setup(p,'thumbnail','rdl',0);
 const cv=p.locator('.grid .tc[data-f=rdl]').first();
 await cv.hover();
 await p.evaluate(()=>{frame(performance.now()+50);if(!subject.play)throw Error('no hover')});
 await check(p,'hover');
 await p.mouse.move(1,1);
 await p.evaluate(()=>{frame(performance.now()+100);if(subject.play||subject.frame!==CoachClips.rdl.i)throw Error('still')});
 await check(p,'thumbnail');
}
async function run(size){
 const [w,h,dpr]=size,name=w+'x'+h+'@'+dpr;
 const versions=proof?['723b4f2','5dc3f6f','after']:['after'];
 const photos={};
 for(const version of versions){
   const p=await open(size,version);
   for(const place of places){
     if(slow&&place!=='player')continue;
     const shots=[],poses=Object.entries(frames);
     if(place==='player')poses.unshift(['rdl',0]);
     for(const [id,f] of poses){
       if(slow&&f!==0)continue;
       await setup(p,place,id,f);
       if(version==='after')await check(p,place);
       if(proof){
         shots.push(await capture(p,dpr));
         if(version==='after'&&f===0&&w===1180){
           fs.mkdirSync(path.join(out,name),{recursive:true});
           const image=await p.screenshot({clip:{x:0,y:0,width:780,height:820}});
           fs.writeFileSync(path.join(out,name,'rdl-start.png'),compact(image));
         }
       }
     }
     if(proof){
       (photos[place]??=[]).push(shots);
       if(version==='after')await saveSheet(p,name,place,photos[place],poses);
     }
     if(version==='after'&&(bench||slow)){
       await setup(p,place,'rdl',0);
       const info=await check(p,place);
       const play=await measure(p,place,false),spin=await measure(p,place,true);
       await check(p,place);
       if(slow)assert(spin[2]<1,'slow path not exercised');
       rows.push({name,place,...info,play,spin});console.log(JSON.stringify(rows.at(-1)));
     }
   }
   if(!slow&&version==='after')await changeScale(p,size);
   await p.close();
 }
 console.log('PASS',name,count);
}
module.exports={open,setup,check,compact,setBrowser:b=>browser=b};
if(require.main===module)(async()=>{
 const config=requireLaunch();
 if(slow)config.args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
 browser=await chromium.launch(config);
 try{
   for(const size of sizes.filter(a=>slow?a[0]===1180:!filters.length||filters.includes(String(a[0]))))await run(size);
   assert(count>0);assert.deepEqual(errors,[]);
   console.log(renderer);
   if(slow||bench&&!filters.length){
     fs.mkdirSync(out,{recursive:true});
     fs.writeFileSync(path.join(out,slow?'../speed/software.json':'results.json'),JSON.stringify({renderer,rows},null,2)+'\n');
   }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

