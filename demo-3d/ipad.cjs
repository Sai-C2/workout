// Generate the isolated single-file iPad diagnostic from the shipping HTML.
const fs=require('node:fs'),assert=require('node:assert/strict');
function monitor(){
 const panel=document.createElement('output');
 panel.style.cssText='position:fixed;z-index:2147483647;top:env(safe-area-inset-top,0px);left:50%;transform:translateX(-50%);font:600 11px/15px ui-monospace,monospace;background:#16263fee;color:white;border:1px solid white;border-radius:6px;padding:3px 8px;white-space:pre;pointer-events:none';
 panel.textContent='Test page';
 document.body.append(panel);
 const history=[],touch=[];
 let last=0,update=0,stage,angle,elevation,n=0,resizes=0;
 function count(proto,key){
   const f=proto[key];
   proto[key]=function(...a){resizes++;return f.apply(this,a)}
 }
 if(window.WebGLRenderingContext)for(const k of ['texImage2D','renderbufferStorage'])count(WebGLRenderingContext.prototype,k);
 for(const key of ['width','height']){
   const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,key),set=d.set;
   d.set=function(v){if(this===stage?.host.gpu?.cv)resizes++;set.call(this,v)};
   Object.defineProperty(HTMLCanvasElement.prototype,key,d)
 }
 addEventListener('pointermove',e=>{if(e.pointerType==='touch')touch.push(performance.now())},true);
 function report(t){
   const s=document.querySelector('.mvc')?.st||main;
   if(s!==stage){history.length=0;stage=s;n=s.draws;last=t}
   const drag=!!s.dragging;
   history.push({t,dt:t-last,draw:s.draws!==n,drag,flat:drag&&s.yaw===angle&&s.tilt===elevation,size:resizes});
   n=s.draws;angle=s.yaw;elevation=s.tilt;last=t;
   if(t-update>220){
     update=t;
     while(history[0]?.t<t-2000)history.shift();
     while(touch[0]<t-1000)touch.shift();
     const elapsed=Math.max(1,t-history[0].t),moves=history.filter(f=>f.drag);
     const fps=Math.round(history.slice(1).filter(f=>f.draw).length*1000/elapsed);
     panel.textContent='Test page  '+fps+' fps  worst '+Math.round(Math.max(...history.map(f=>f.dt)))+' ms  L'+(s.pacer?.level??'-')+
      '\nTouch '+touch.length+'/s  still '+Math.round(100*moves.filter(f=>f.flat).length/(moves.length||1))+'%  resizes '+(resizes-history[0].size);
   }
   requestAnimationFrame(report)
 }
 requestAnimationFrame(report)
}
let html=fs.readFileSync(__dirname+'/../index.html','utf8').replaceAll('\r','')
 .replace('<title>Workout</title>',`<title>Workout - Test page</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'">`)
 .replace(/^<link rel="manifest".*$/m,'<link rel="icon" href="data:,">')
 .replaceAll('workout-2027','coach-test-log-v1').replaceAll('workout-sync','coach-test-sync-v1')
 .replace(/^const API=.*$/m,"const API='',WEB=false,CAN=false;")
 .replace(/^const NAT=.*$/m,'const NAT=false;')
 .replace(/^async function api\(.*$/m,"async function api(){throw Error('Offline test page')}")
 .replace(/^async function (listen|hear)\(.*$/gm,'async function $1(){return false}')
 .replace(/^async function startSync\(.*?^async function wake\([^\n]*$/ms,'async function startSync(){}\nasync function wake(){}')
 .replace(/const PUSH=.*?,ub=/,'const PUSH=()=>false,ub=')
 .replace('navigator.storage?.persist?.()','void 0')
 .replace('</body>',()=>'<script>('+monitor.toString()+')()</script>\n</body>');
assert(!/workout-2027|workout-sync|\bfetch\(|serviceWorker|workers\.dev|requestPermission|goSave/.test(html));
const file=__dirname+'/speed/ipad.html';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r',''),html);
else fs.writeFileSync(file,html);
console.log('Test page',Buffer.byteLength(html),'bytes');
