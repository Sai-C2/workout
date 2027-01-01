// Run headless interaction checks and render tilt / shoulder studies into scratch.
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
  const group=process.argv[2];
  const ids=await page.evaluate(group=>Object.keys(views).filter(id=>!group||!!clips[id].x===(group==='bad')),group);
  assert.equal(ids.length,group?group==='bad'?31:40:71);
  const studies=await page.evaluate(ids=>{
    const {X,Y,Z,rad,add,unit}=CoachRig;
    const out=document.createElement('canvas'),g=out.getContext('2d');
    function start(w,h){
      out.width=w;out.height=h;
      g.fillStyle='#eef2f5';g.fillRect(0,0,w,h);
      canvas.width=520;canvas.height=520;
    }
    const save=()=>out.toDataURL().split(',')[1];
    start(900,600);
    for(const [i,a] of [0,90,180].entries())for(const [j,yaw] of [90,-90,15].entries()){
      coach.draw(0,yaw,0,'rdl',p=>{
        // Static fit test. Lower torso to fit the reach inside the squat camera.
        for(const v of [p.hip,p.shoulder,p.head[3]])v[2]-=43;
        const d=a*rad;
        for(const b of p.sides){
          for(const v of [b.sh,b.h,b.knee,b.ankle])v[2]-=43;
          const v=unit([Math.sin(d),.06*b.s,-Math.cos(d)]);
          b.elbow=add(b.sh,v,29);b.wrist=add(b.sh,v,58);b.hand=add(b.sh,v,61);
        }
        for(const [i,w] of p.weights.entries())w.c=p.sides[i].hand;
      });
      g.drawImage(canvas,130,122,260,175,i*300,j*200,300,200);
    }
    const arms=save();
    start(1000,170*ids.length);
    for(const [i,id] of ids.entries()){
      const f=clips[id].phases[1]*.86;
      for(let j=0;j<5;j++){
        const labels=coach.draw(f,j*63+8,12+19*j,id);
        if(labels.length!==(clips[id].x?1:clips[id].tips.t.length))throw Error('Missing labels');
        g.drawImage(canvas,200*j,170*i+1,169,169);
      }
    }
    const tilt=save();
    const gl=canvas.getContext('webgl');
    if(CoachRig.faults.length)throw Error(CoachRig.faults.join(' '));
    const pixels=()=>{
      const data=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    };
    for(const id of ids){
      // Check rendered pixels too. A correct tag on a missing mesh,
      // or a decal that never faces the viewer, must fail the study.
      const clip=clips[id],hot=clip.hot;
      for(const region of hot.length?hot:[null]){
        clip.hot=region?[region]:[];
        let visible=false;
        for(const [a,t] of [views[id],[0,0],[90,0],[-90,10],[180,5],[45,82]]){
          coach.draw(clip.phases[1],a,t,id);
          const p=pixels();
          let count=0;
          for(let i=0;i<p.length;i+=4)
            if(p[i]>180&&p[i+1]<100&&p[i+2]<55)count++;
          if(count>20){visible=true;break;}
        }
        if(visible!==!!region)throw Error('Check orange pixels '+id+' '+region);
      }
      clip.hot=hot;
      const preview=coach.draw(clips[id].i,undefined,undefined,id);
      if(!preview.every(l=>Number.isFinite(l.x+l.y)))throw Error('Bad thumbnail '+id);
      coach.draw(23,0,65,id);
      const a=pixels();coach.draw(23,360,65,id);
      const b=pixels();
      if(!a.every((v,i)=>v===b[i]))throw Error('Orbit mismatch '+id);
      coach.draw(21,15,15,id,p=>delete p.sides[0].sh);
      if(!CoachRig.faults.splice(0).length||!pixels().some(v=>v<100))throw Error('Bad fallback');
    }
    return {arms,tilt,error:gl.getError()};
  },ids);
  assert.equal(studies.error,0);
  for(const name of ['arms','tilt'])
    writeFileSync(join(scratch,name+(group||'')+'-review.png'),Buffer.from(studies[name],'base64'));
  await page.goto(pathToFileURL(join(root,'index-demo.html')).href);
  await page.waitForFunction(()=>frame>1);
  for(const id of ids){
    await page.selectOption('#move',id);
    const before=await page.evaluate(()=>frame);
    await page.mouse.move(80,410);await page.mouse.down();
    await page.mouse.move(320,135,{steps:6});await page.mouse.up();
    assert(await page.evaluate(before=>Math.abs(turn-views[move.value][0])>160&&tilt>55&&frame!==before,before));
    await page.click('#toggle');
    const paused=await page.evaluate(()=>frame);
    if(id.startsWith('x-')){
      assert(await page.isVisible('#badge'));
      assert(await page.evaluate(()=>badge.textContent===clips[clips[move.value].base].tips.bad[0]&&!leader.hidden));
    }else await page.click('#cue');
    assert(await page.isVisible('#pin'));
    for(const [name,a,t] of [['Front',90,0],['Side',0,0],['Back',-90,0],['Top',await page.evaluate(()=>CoachMoves.topYaw(move.value)),90]]){
      await page.getByText(name,{exact:true}).first().click();
      assert.deepEqual(await page.evaluate(()=>[turn,tilt,frame]),[a,t,paused]);
    }
    await page.click('#toggle');
  }
  await page.click('#toggle');
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  for(const [type,x,y] of [['touchStart',290,150],['touchMove',80,385],['touchEnd',0,0]]){
    await session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  }
  await page.waitForFunction(()=>turn < -90&&tilt<30);
  const recovery=await page.evaluate(async()=>{
    const gl=canvas.getContext('webgl'),ext=gl.getExtension('WEBGL_lose_context');
    const event=name=>new Promise(r=>canvas.addEventListener(name,r,{once:true}));
    const lost=event('webglcontextlost');
    ext.loseContext();await lost;
    await new Promise(r=>setTimeout(r,100));
    const restored=event('webglcontextrestored');
    ext.restoreContext();await restored;
    const p=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
    return gl.getError()===0&&p.some(v=>v>10&&v<100);
  });
  assert(recovery);
  for(const [width,height] of [[820,1180],[1440,900],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>canvas.width===canvas.clientWidth&&canvas.height===canvas.clientHeight);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(errors,[]);
  console.log(ids.length,'clips: orange pixels, orbit, tilt, labels, fallback, drag, pause, presets, touch, recovery and resize OK');
}finally{await browser.close();}
