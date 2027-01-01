const fs=require('node:fs'),{requireLaunch}=require('./local.cjs');
const {chromium}=require('../../../workout-3d-tools/node_modules/playwright-core');
const {open,setup,setBrowser,compact}=require('./sharpness.cjs');
const turn=process.argv.includes('--turn');
const subjects=[['rdl',0,'sh'],['rdl',34.4,'elbow'],['goblet',37.6,'hand'],['pushup',42.5,'elbow']];
async function main(){
 const browser=await chromium.launch(requireLaunch());setBrowser(browser);
 try{
 for(const size of [[1180,820,2],[390,844,3],[3840,2160,1]]){
  const [width,height,dpr]=size,images=[],labels=[];
  const w=300,h=192;
  for(const version of [turn?'80a7018':'927c39b','after']){
   const p=await open(size,version);
   for(const [id,f,key] of subjects){
    await setup(p,'player',id,f);
    const [x,y]=await p.evaluate(({id,f,key,turn})=>{
      const s=subject;
      s.play=!!f;s.t=f/15;s.dirty=true;s.draw(0);
      if(turn&&f){
        const a=s.yaw,dt=1/120;
        s.t-=8*dt;
        if(s.follow)s.aim={a:a+20,t:s.tilt,u:a,v:s.tilt,first:true};
        for(let i=1;i<=8;i++){
          const k=i*dt/.018;
          if(!s.follow)s.orbit([a+20*(1-(1+k)*Math.exp(-k)),s.tilt]);
          s.draw(dt);
        }
        s.aim=null;
      }
      const b=CoachMoves.pose(id,s.frame).sides[0],a=s.area,c=s.region.cam,[u,v]=c.project(b[key]);
      return [a.left+a.w*(.5+u/c.cw),a.top+a.h*(.5-v/c.ch)]
    },{id,f,key,turn});
    const clip={x:Math.round(x-w/2/dpr),y:Math.round(y-h/2/dpr),width:w/dpr,height:h/dpr};
    images.push('data:image/png;base64,'+(await p.screenshot({clip,scale:'device'})).toString('base64'));
    labels.push(id+' '+(f?(turn?'turning ':'playing ')+f:'paused')+' / '+version);
   }
   if(version==='after'){
    const result=await p.evaluate(async({images,labels,w,h})=>{
     const cv=document.createElement('canvas');cv.width=w*2+4;cv.height=4*(h+24);
     const x=cv.getContext('2d');x.fillStyle='#16263f';x.fillRect(0,0,cv.width,cv.height);
     x.font='14px system-ui';x.fillStyle='white';
     for(const [i,url] of images.entries()){
       const im=new Image();im.src=url;await im.decode();
       if(im.width!==w||im.height!==h)throw Error('scaled');
       const a=i<4?0:w+4,b=(i%4)*(h+24);
       x.fillText(labels[i],a+6,b+17);x.drawImage(im,a,b+24)
     }
     return cv.toDataURL().split(',')[1];
    },{images,labels,w,h});
    fs.writeFileSync(__dirname+'/../speed/'+(turn?'turn-':'')+width+'.png',compact(Buffer.from(result,'base64')));
   }
   await p.close();
  }
 }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
