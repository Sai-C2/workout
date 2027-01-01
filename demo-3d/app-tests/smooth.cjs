// Native-pixel profile regression. Run with --crops for joint details.
const {requireLaunch,root,scratch}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const {pathToFileURL}=require('node:url'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch(requireLaunch());
 try{
   const p=await browser.newPage();
   await p.goto(pathToFileURL(root+'/demo-3d/look/index-demo.html').href+'?proof');
   const results=await p.evaluate(()=>{
     // Isolate the actual WebGL draw calls to avoid labelling a legitimate
     // occlusion as a corner. Measure at 12 device pixels per cm.
     const geo=Coach3D.geometry(),gl=canvas.getContext('webgl'),raw=gl.drawElements;
     // Black inspection paint makes coverage independent of muscle
     // decals. Exclude floor shadows in these isolated part renders.
     const vec3=gl.uniform3fv,vec4=gl.uniform4f,array=gl.uniform4fv;
     gl.uniform3fv=(loc,v)=>vec3.call(gl,loc,[0,0,0]);
     gl.uniform4f=(loc,r,g,b,a)=>a===1/255||a===5/255?vec4.call(gl,loc,0,0,0,a):vec4.call(gl,loc,r,g,b,a);
     gl.uniform4fv=(loc,v)=>array.call(gl,loc,v.length===24?v.map((q,i)=>i%4<2?999:1):v);
     let target,index,which;
     gl.drawElements=function(...args){
       if(args[3]===target&&index++===which)raw.apply(this,args);
     };
     const out=document.createElement('canvas'),x=out.getContext('2d',{willReadFrequently:true});
     const w=canvas.width=out.width=480,h=canvas.height=out.height=460;
     const {add,mix,sub,unit,dot,cross}=CoachRig;
     const profiles=[];
     for(const grid of [4,2])for(const [id,f] of [['rdl',0],['pushup',51],['ohp',39],['goblet',34],['sideplank',34]]){
       const pose=CoachMoves.pose(id,f),b=pose.sides[0];
       for(const yaw of [-30,0,32,74]){
         const base=Coach3D.camera(id,w/h,yaw,10);
         for(const mesh of ['shirt','sleeve']){
           const shirt=mesh==='shirt',axis=shirt?pose.body[2]:unit(sub(b.sh,b.elbow));
           if(Math.abs(dot(base.eye,axis))>.52)continue;
           const center=shirt?add(pose.hip,axis,25):add(b.sh,axis,-6);
           const right=unit(cross(base.eye,axis)),vertical=cross(right,base.eye);
           const project=v=>[dot(right,sub(v,center)),dot(vertical,sub(v,center))];
           const cam={...base,project,right,vertical,cw:w/12,ch:h/12,horizon:-100};
           target=geo.meshes[mesh][0];index=0;which=0;
           coach.draw(f,yaw,10,id,undefined,undefined,{cam,w,h,width:w,height:h,left:0,top:0,samples:grid});
           x.drawImage(canvas,0,0);
           const pixels=x.getImageData(0,0,w,h).data;
           const range=shirt?151:76;
           for(const sign of [-1,1]){
             const samples=[];
             for(let y=h/2-range;y<=h/2+range;y++){
               // Integrate fractional coverage across the boundary.
               let j=sign===1?w-1:0;
               const channel=i=>pixels[(y*w+i)*4+2];
               while(j>=0&&j<w&&channel(j)>122)j-=sign;
               if(j<4||j>w-5)throw Error('missing silhouette '+[mesh,id,yaw,y]);
               const outside=channel(j+2*sign),inside=channel(j-2*sign);
               samples.push(j+sign*(outside*2+inside-channel(j-sign)-channel(j)-channel(j+sign))/(outside-inside));
             }
             // A fourth difference cancels the slope and local curvature.
             // A sudden tangent change at a polygon vertex leaves a spike.
             let peak=0,row;
             const avg=i=>(samples[i-1]+2*samples[i]+samples[i+1])/4;
             for(let i=13;i<samples.length-13;i++){
               const residual=avg(i)-(4*(avg(i-6)+avg(i+6))-avg(i-12)-avg(i+12))/6;
               if(Math.abs(residual)>peak){peak=Math.abs(residual);row=i-range}
             }
             profiles.push({grid,id,mesh,yaw,sign,peak,row});
           }
         }
       }
     }
     gl.drawElements=raw;gl.uniform3fv=vec3;gl.uniform4f=vec4;gl.uniform4fv=array;
     return {profiles,vertices:geo.xyz.length/3,faults:CoachRig.faults};
   });
   const {profiles,vertices,faults}=results;
   profiles.sort((a,b)=>b.peak-a.peak);
   console.log(vertices,'vertices',profiles.length,'profiles',profiles.slice(0,6));
   assert.deepEqual(faults,[]);
   for(const grid of [4,2])assert(profiles.filter(q=>q.grid===grid).length>=60);
   assert(profiles.every(q=>q.peak<.42));
   if(process.argv.includes('--crops')){
     const ids=await p.evaluate(()=>Object.keys(clips));
     for(let i=0;i<ids.length;i+=8){
       const data=await p.evaluate(ids=>{
         const out=document.createElement('canvas'),x=out.getContext('2d');
         out.width=1200;out.height=ids.length*178;
         x.fillStyle='#16263f';x.fillRect(0,0,out.width,out.height);
         x.font='bold 14px Arial';x.fillStyle='white';
         ids.forEach((id,j)=>{
           const c=clips[id],keys=c.x?[0,c.i]:CoachMoves.keys[id]||[0,c.phases[1]];
           const flex=(p,b)=>CoachRig.dot(CoachRig.unit(CoachRig.sub(b.sh,b.elbow)),CoachRig.unit(CoachRig.sub(b.hand,b.elbow)))+CoachRig.dot(CoachRig.unit(CoachRig.sub(b.h,b.knee)),CoachRig.unit(CoachRig.sub(b.ankle,b.knee)));
           const deepest=fn=>keys.map(f=>{const p=CoachMoves.pose(id,f);return [Math.max(...p.sides.map(b=>fn(p,b))),f]}).sort((a,b)=>b[0]-a[0])[0][1];
           const [a,t]=views[id];
           for(const [k,f] of [0,deepest(flex)].entries()){
             const r=Coach3D.crop(id,1560,1268,a,t),cam=r.cam,m=CoachMoves.pose(id,f);
             canvas.width=r.width;canvas.height=r.height;
             coach.draw(f,a,t,id,undefined,undefined,r);
             const b=m.sides.slice().sort((u,v)=>CoachRig.dot(cam.eye,CoachRig.sub(v.sh,u.sh)))[0];
             const spots=k?[b.elbow,b.knee,b.hand,b.sh]:[b.sh,CoachRig.mix(m.hip,m.shoulder,.4)];
             spots.forEach((q,l)=>{
               const [u,v]=cam.project(q),left=Math.round(r.w*(.5+u/cam.cw)-r.left),top=Math.round(r.h*(.5-v/cam.ch)-r.top);
               x.drawImage(canvas,Math.min(r.width-196,Math.max(0,left-98)),Math.min(r.height-154,Math.max(0,top-77)),196,154,(2*k+l)*200,j*178+20,196,154);
             });
             x.fillText(id+'  '+f,400*k+4,j*178+15);
           }
         });
         return out.toDataURL().split(',')[1];
       },ids.slice(i,i+8));
       fs.writeFileSync(scratch+'/bends'+i/8+'.png',Buffer.from(data,'base64'));
     }
   }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
