// node demo-3d/look/proof.mjs
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('.',import.meta.url)),scratch=resolve(root,'../../../workout-3d-tools');
const {chromium}=createRequire(import.meta.url)(join(scratch,'node_modules/playwright-core'));
const temp=join(scratch,'tmp');
process.env.TEMP=process.env.TMP=temp;
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>{console.log(e);errors.push(e.message)});
  page.on('console',e=>{if(e.type()!=='log')console.log(e.text())});
  await page.goto(pathToFileURL(join(root,'index-demo.html')).href+'?proof');
  const refs=[0,46].map(f=>'data:image/png;base64,'+readFileSync(join(scratch,'reference/demo-3d-reference/look-2d','goblet-'+f+'.png')).toString('base64'));
  const proof=await page.evaluate(async refs=>{
    const targets=await Promise.all(refs.map(async url=>{
      const img=new Image(); img.src=url; await img.decode();return img;
    }));
    const out=document.createElement('canvas'),ctx=out.getContext('2d');
    const width=540,height=930;
    const web=document.querySelector('canvas');
    web.width=800;web.height=1262;
    function render(f,a,x,y,w,h){
      coach.draw(f,a);ctx.drawImage(web,x,y,w,h);
    }
    function init(w,h){
      out.width=w;out.height=h;
      ctx.fillStyle='#eef2f5';ctx.fillRect(0,0,w,h);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.imageSmoothingQuality='high';
    }
    function title(t,x,y,size=39){
      ctx.fillStyle='#16263f';ctx.font='bold '+size+'px Arial';ctx.fillText(t,x,y);
    }
    function copy(w){
      const c=document.createElement('canvas');
      c.width=w;c.height=out.height*w/out.width;
      const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(out,0,0,c.width,c.height);
      return c.toDataURL().split(',')[1];
    }
    init(1080,2530);
    // Keep the same physical scale and floor baseline in both columns.
    for(const [j,f] of [0,46].entries()){
      const y=946*j;
      title('2D  /  '+(j?'Squat':'Standing'),270,y+40);
      title('3D  /  '+(j?'Squat':'Standing'),810,y+40);
      const h=852,w=540;
      const crop=w*1500/h;
      ctx.drawImage(targets[j],1053-crop/2,0,crop,1500,0,y+80,w,h);
      render(f,0,540,y+80,w,h);
    }
    web.width=540;web.height=930;
    for(const [j,a] of [45,90,270].entries()){
      title(['45\u00b0','Front','Back'][j],180+j*360,1926);
      render(46,a,24+360*j,1960,312,312*height/width);
    }
    const compare=copy(1080),small=copy(600);
    init(6*260,4*425);
    for(const [j,f] of [0,46].entries())for(let i=0;i<12;i++){
      const x=(i%6)*260,y=(2*j+Math.floor(i/6))*425;
      title(i*30+'\u00b0',x+130,y+15,23);
      render(f,i*30,x+16,y+30,228,228*height/width);
    }
    const turns=copy(1320);
    const orbit=out.cloneNode();orbit.height=out.height*1.5;
    const g=orbit.getContext('2d');g.drawImage(out,0,0);
    init(6*260,2*425);
    for(let i=0;i<12;i++){
      const x=(i%6)*260,y=Math.floor(i/6)*425;
      title((15+i*30)+'\u00b0',x+130,y+15,23);
      render(29.5,15+i*30,x+16,y+30,228,228*height/width);
    }
    const mid=copy(1320);
    g.drawImage(out,0,2*out.height);
    return {compare,small,turns,mid,orbit:orbit.toDataURL().split(',')[1],
      error:web.getContext('webgl').getError()};
  },refs);
  assert.equal(proof.error,0);
  assert.deepEqual(errors,[]);
  for(const k of ['compare','small','turns','mid'])
    writeFileSync(join(k==='compare'?root:scratch,'goblet-'+k+'.png'),Buffer.from(proof[k],'base64'));
  writeFileSync(join(root,'goblet-turns.png'),Buffer.from(proof.orbit,'base64'));
  console.log('Rendered comparison and rotations');
  if(process.argv.includes('--sweep')){
    console.log(await page.evaluate(()=>{
      const c=document.createElement('canvas');
      c.width=canvas.width=176;c.height=canvas.height=310;
      const g=c.getContext('2d',{willReadFrequently:true});
      return [0,29.5,46].map(f=>{
        const changes=[];
        let first,prev;
        for(let angle=0;angle<=360;angle++){
          coach.draw(f,angle);
          g.drawImage(canvas,0,0);
          const pix=g.getImageData(0,0,c.width,c.height).data;
          if(!angle)first=pix;
          if(prev){
            let count=0;
            for(let k=0;k<pix.length;k+=4)if(Math.abs(pix[k]-prev[k])>48)count++;
            changes.push({angle,count});
          }
          prev=pix;
        }
        if(!first.every((v,i)=>v===prev[i]))throw Error('Turn does not loop');
        changes.sort((a,b)=>b.count-a.count);
        return {frame:f,peak:changes[0],median:changes[180].count};
      });
    }));
  }
  await page.goto(pathToFileURL(join(root,'index-demo.html')).href);
  await page.waitForFunction(()=>frame>1);
  const before=await page.evaluate(()=>frame);
  await page.mouse.move(90,300);await page.mouse.down();
  await page.mouse.move(300,315,{steps:6});await page.mouse.up();
  assert(await page.evaluate(before=>Math.abs(turn)>180&&frame!==before,before));
  await page.click('#toggle');
  const paused=await page.evaluate(()=>frame);
  for(const a of [90,0,-90]){
    await page.click('[data-angle="'+a+'"]');
    assert.deepEqual(await page.evaluate(()=>[turn,frame]),[a,paused]);
  }
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  for(const [type,x] of [['touchStart',290],['touchMove',135],['touchEnd',0]]){
    await session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:300}]:[]});
  }
  await page.waitForFunction(()=>turn < -180);
  const recovery=await page.evaluate(async()=>{
    const gl=canvas.getContext('webgl');
    const ext=gl.getExtension('WEBGL_lose_context');
    const event=name=>new Promise(r=>canvas.addEventListener(name,r,{once:true}));
    const lost=event('webglcontextlost');
    ext.loseContext();await lost;
    await new Promise(r=>setTimeout(r,100));
    const restored=event('webglcontextrestored');
    ext.restoreContext();await restored;
    const p=new Uint8Array(4);
    coach.draw(0,0);
    gl.readPixels(Math.floor(canvas.width/2),Math.round(canvas.height*(.144+119/222.55)),
        1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
    return gl.getError()===0&&p[0]<230&&p[0]>0;
  });
  assert(recovery);
  for(const [width,height] of [[820,1180],[1440,900],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>canvas.width===canvas.clientWidth&&canvas.height===canvas.clientHeight);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.click('#toggle');
  await page.waitForFunction(f=>frame!==f,paused);
  assert.deepEqual(errors,[]);
  console.log('Playback, mouse and touch turning, view buttons, recovery, resize and resume passed');
} finally {await browser.close()}
