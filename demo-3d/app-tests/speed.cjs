// node demo-3d/app-tests/speed.cjs [before|after] [1|4|6|soft] [viewport width]
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const {requireLaunch}=require('./local.cjs'),{open,setup,setBrowser}=require('./sharpness.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const sizes=[[1180,820,2],[820,1180,2],[390,844,3],[2560,1440,1],[3840,2160,1]];
const dir=__dirname+'/../speed/';
// Project the submitted RDL triangles outside the timed loop. Both
// versions have identical RDL geometry and no vertex-shader bending.
// Count both sides and hidden triangles, before early depth rejection.
// Shared tile gutters on the geometry pass are not counted twice.
const {geometry,pieces,dot}=require('../coach.js'),mesh=geometry();
function fragments([frame,eye,scale,quads]){
 const {xyz,indices,meshes}=mesh;
 let area=0;
 pieces(CoachMoves.pose('rdl',frame),(key,basis,paint,id,part,patch)=>{
   const [offset,count]=meshes[key],start=offset/2;
   if(patch)xyz.set(patch,3*indices[start]);
   const x=dot(eye,basis[0]),y=dot(eye,basis[1]),z=dot(eye,basis[2]);
   for(let j=start;j<start+count;j+=3){
     const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3;
     const u=xyz[b]-xyz[a],v=xyz[b+1]-xyz[a+1],w=xyz[b+2]-xyz[a+2];
     const r=xyz[c]-xyz[a],s=xyz[c+1]-xyz[a+1],t=xyz[c+2]-xyz[a+2];
     area+=Math.abs(x*(v*t-w*s)+y*(w*r-u*t)+z*(u*s-v*r));
   }
 });
 return area*.5*scale+quads
}
async function run(version='after',mode='1',width){
 const cfg=requireLaunch(),soft=mode==='soft';
 if(soft)cfg.args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
 const browser=await chromium.launch(cfg);
 setBrowser(browser);
 try{
  for(const size of sizes){
   if(width&&+width!==size[0])continue;
   const page=await open(size,version==='before'?'927c39b':'after');
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await setup(page,'player','rdl',30);
   if(!soft&&+mode>1)await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:+mode});
   const result=await page.evaluate(async soft=>{
    const s=main,gl=s.host.gpu.gl,ext=gl.getExtension('EXT_disjoint_timer_query');
    const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    const tick=()=>new Promise(requestAnimationFrame);
    const stats=a=>{
      a.sort((a,b)=>a-b);
      return [.5,.95].map(q=>+a[Math.ceil(q*a.length)-1]?.toFixed(2));
    };
    const cadence=[];let last=await tick();
    for(let i=0;i<25;i++){const t=await tick();cadence.push(t-last);last=t}
    const refresh=stats(cadence)[0],n=soft?6:40;
    const result={renderer,refresh,n,timer:!!ext};
    let w,h,fill=0,passes=0,quads=0;
    const viewport=gl.viewport,arrays=gl.drawArrays;
    gl.viewport=function(x,y,a,b){w=a;h=b;viewport.call(this,x,y,a,b)};
    // Ink covers the same padded rectangle as the mask. Count both
    // viewports plus the native resolve. No readPixels or GPU waits.
    gl.drawArrays=function(...a){quads+=w*h;fill+=w*h*(passes++%2?1:2);arrays.apply(this,a)};
    for(const spin of [false,true]){
     s.show('rdl');s.play=true;s.orbit(s.initial(),'Reset');s.t=1.4;
     let prev=await tick(),last=prev,miss=0,cpu=[],frames=[],pixels=[],queries=[],scales=[],aa=[],samples=[];
     const warm=soft?2:7;
     for(let i=-warm;i<n;){
       const t=await tick(),dt=Math.min(.05,(t-prev)/1000);prev=t;
       const before=s.draws;
       const q=ext?.createQueryEXT();
       if(q)ext.beginQueryEXT(ext.TIME_ELAPSED_EXT,q);
       fill=passes=quads=0;
       const begin=performance.now();
       if(spin)s.orbit([s.yaw+1.5,s.tilt]);
       present(s,dt);
       const time=performance.now()-begin;
       if(q)ext.endQueryEXT(ext.TIME_ELAPSED_EXT);
       if(s.failed||!s.live)throw Error('player stopped');
       if(before===s.draws){if(q)ext.deleteQueryEXT(q);continue}
       if(i++>=0){
         frames.push(t-last);cpu.push(time);pixels.push(fill);
         scales.push((s.region.pw||s.host.gpu.cv.width)/s.region.width);aa.push(s.region.samples);
         const {cam,width,height,w,h,samples:factor}=s.region,cv=s.host.gpu.cv;
         samples.push([s.frame,cam.eye,factor**2*(s.region.pw||cv.width)*(s.region.ph||cv.height)*w*h/(width*height*cam.cw*cam.ch),quads]);
         miss+=Math.max(0,Math.round((t-last)/refresh)-1);
         if(q)queries.push(q)
       }else if(q)ext.deleteQueryEXT(q);
       last=t;
     }
     await tick();await tick();
     const gpu=queries.filter(q=>ext.getQueryObjectEXT(q,ext.QUERY_RESULT_AVAILABLE_EXT)).map(q=>ext.getQueryObjectEXT(q,ext.QUERY_RESULT_EXT)/1e6);
     queries.forEach(q=>ext.deleteQueryEXT(q));
     result[spin?'spin':'play']={ms:stats(frames),cpu:stats(cpu),gpu:gpu.length&&!gl.getParameter(ext.GPU_DISJOINT_EXT)?stats(gpu):null,
       miss,samples,mp:+(pixels.reduce((a,b)=>a+b)/n/1e6).toFixed(2),minScale:+Math.min(...scales).toFixed(2),aa:[...new Set(aa)]};
    }
    return result;
   },soft);
   assert.deepEqual(errors,[]);
   for(const series of [result.play,result.spin]){
     series.fragments=+(series.samples.reduce((sum,s)=>sum+fragments(s),0)/result.n/1e6).toFixed(2);
     delete series.samples;
   }
   console.log(version,mode,size[0],result.play.ms,result.spin.ms,result.play.fragments);
   fs.mkdirSync(dir,{recursive:true});
   fs.writeFileSync(dir+version+'-'+mode+'-'+size[0]+'.json',JSON.stringify({size,...result},null,2)+'\n');
   if(version==='after'&&mode==='1'){
    assert(result.play.ms[0]<1.25*result.refresh&&result.play.miss<result.n/4,'playback below refresh');
    assert.equal(result.play.minScale,1);
   }
   await page.close()
  }
 }finally{await browser.close()}
}
if(require.main===module)run(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
