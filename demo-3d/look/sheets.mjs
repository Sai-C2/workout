// node demo-3d/look/sheets.mjs [id ...]   (Chrome + Playwright)
import {deflateSync,crc32} from 'node:zlib';
function uint(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;}
function chunk(type,data){
  const payload=Buffer.concat([Buffer.from(type),data]);
  return Buffer.concat([uint(data.length),payload,uint(crc32(payload))]);
}
function png({width,height,pixels,palette}){
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([uint(width),uint(height),Buffer.from([8,3,0,0,0])])),
    chunk('PLTE',Buffer.from(palette)),
    chunk('IDAT',deflateSync(Buffer.from(pixels,'base64'),{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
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
  const ids=process.argv.length>2?process.argv.slice(2):await page.evaluate(()=>Object.keys(views));
  for(const id of ids){
    const result=await page.evaluate(id=>{
      const out=document.createElement('canvas'),ctx=out.getContext('2d');
      const c=clips[id],flat=['pushup','floorpress','sideplank','plank','lytri','fly','pullover','climber','deadbug','revcrunch','hamwalk','superman','slbridge','bridge','c-child'].includes(c.base);
      const keys=c.x?[0,c.i]:CoachMoves.keys[id]||[0,c.phases[1]];
      const cell=450,blocks=keys.length===4?2:1,width=cell*keys.length/blocks;
      const [yaw,pitch]=views[id];
      const rows=c.x?[[clips[c.base].tips.bad[0],yaw,pitch],['Turned',yaw+(yaw>55?-38:36),pitch+18],['On the way',yaw,pitch]]:[['Default',...views[id]],['Front',90,0],['Side',0,0],['Back',-90,0],['Top',CoachMoves.topYaw(id),90]];
      const sizes=c.x?flat?[282,282,282]:[440,440,440]:flat?[258,225,245,225,245]:[442,442,442,442,285];
      const height=blocks*sizes.reduce((a,b)=>a+b+50,100);
      out.width=width;out.height=height;
      ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
      for(let block=0;block<blocks;block++){
        const frames=blocks===2?keys.slice(block*2,block*2+2):keys;
        ctx.save();ctx.translate(0,block*height/blocks);
        ctx.fillStyle='#16263f';ctx.font='bold 40px Arial';ctx.fillText(CoachMoves.titles[c.base]||clips[c.base].title,width/2,28,width-20);
        ctx.font=frames.length>2?'bold 36px Arial':'bold 30px Arial';

        for(const [i,f] of frames.entries()){
          const line=CoachMoves.timeline(id,f).caption;
          if(c.x&&i)ctx.fillStyle='#D23F1A';
          ctx.fillText(c.x?(i?'Not this':'Correct'):line[1]+'  /  '+f,cell*(i+.5),77,cell-18);
        }
        let y=100;
        for(const [j,[name,a,t]] of rows.entries()){
          ctx.fillStyle=c.x&&!j?'#bc3518':'#2b4162';ctx.fillRect(0,y,width,50);
          ctx.fillStyle='white';ctx.font=frames.length>2?'bold 36px Arial':'bold 29px Arial';ctx.fillText(name,width/2,y+26);y+=50;
          canvas.width=cell*2;canvas.height=sizes[j]*2;
          for(const [i,f] of frames.entries()){
            const sample=j===2?c.i*.62:c.i;
            const labels=c.x?i?coach.draw(sample,a,t,id,undefined,c.base):
              coach.draw(CoachMoves.comparison(id,sample),a,t,c.base,undefined,id):coach.draw(f,a,t,id);
            if(!labels.every(l=>[l.x,l.y].every(x=>x>=0&&x<=1)))throw Error('Offscreen label');
            ctx.drawImage(canvas,i*cell,y,cell,sizes[j]);
            if(c.x&&i&&!j){
              const l=labels[0];
              ctx.beginPath();ctx.arc(cell*(i+l.x),y+l.y*sizes[j],7.5,0,Math.PI*2);
              ctx.fillStyle='#D23F1A';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
            }
          }
          ctx.fillStyle='white';for(let x=cell;x<width;x+=cell)ctx.fillRect(x-2,y,4,sizes[j]);y+=sizes[j];
        }
        ctx.restore();
      }
      // Indexed PNG. Preserve frequent flat colours, then add distant
      // colours for the anti-aliased fringe of each paint transition.
      const data=ctx.getImageData(0,0,width,height).data;
      const hist=new Map(),lookup=new Map(),palette=[];
      const key=i=>data[i]*65536+data[i+1]*256+data[i+2];
      for(let i=0;i<data.length;i+=4)hist.set(key(i),(hist.get(key(i))||0)+1);
      for(const [rgb] of [...hist].sort((a,b)=>b[1]-a[1])){
        const r=rgb>>16,g=(rgb>>8)&255,b=rgb&255;
        let best=Infinity,n;
        for(let i=0;i<palette.length;i+=3){
          const d=(r-palette[i])**2+(g-palette[i+1])**2+(b-palette[i+2])**2;
          if(d<best){best=d;n=i/3;}
        }
        if(best>70&&palette.length<768){n=palette.length/3;palette.push(r,g,b);}
        lookup.set(rgb,n);
      }
      const bytes=new Uint8Array((width+1)*height);
      for(let i=0;i<width*height;i++)bytes[i+Math.floor(i/width)+1]=lookup.get(key(i*4));
      let raw='';
      for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
      const small=document.createElement('canvas');small.width=220*keys.length/blocks;small.height=height*220/cell;
      small.getContext('2d').drawImage(out,0,0,small.width,small.height);
      out.width=800;out.height=232;canvas.width=720;canvas.height=430;
      for(let i=0;i<2;i++){
        const f=i?keys[keys.length-1]:(c.phases[0]+c.phases[1])/2;
        coach.draw(f,i?-38:42,i?28:35,id);
        ctx.drawImage(canvas,400*i,0,398,232);
      }
      const detail=out.toDataURL().split(',')[1];
      return {detail,width,height,pixels:btoa(raw),palette,small:small.toDataURL().split(',')[1],faults:CoachRig.faults};
    },id);
    assert.deepEqual(result.faults,[]);
    const buffer=png(result);
    writeFileSync(join(root,'../sheets',id+'.png'),buffer);
    writeFileSync(join(scratch,id+'-review.png'),Buffer.from(result.small,'base64'));
    writeFileSync(join(scratch,id+'-detail.png'),Buffer.from(result.detail,'base64'));
    console.log(id,buffer.length);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
