// The page owns 2D presentation canvases. A detached WebGL surface can
// present to either the home figure or a hovered card. Modals own a second,
// short-lived surface. No GL resources belong to thumbnail stages.
(function(){
'use strict';
const sky='#EEF2F5',ink='#16263F',font='system-ui, sans-serif';
const {min,max,round,hypot}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const pool={};
// Submission time cannot distinguish a busy GPU from a limited RAF
// clock. Compare actual delivery at successively cheaper sample grids.
class Pacer {
  constructor(){
    this.level=this.count=this.elapsed=this.changed=0;
    this.wait=60000;
  }
  idle(ms){
    // A hold lets us observe the display with no GPU work in flight.
    if(!(ms>0))return;
    if(!this.idleCount){this.idleA=ms;this.idleCount=1;return}
    if(this.idleCount===1){this.idleB=ms;this.idleCount=2;return}
    this.idleCount=0;
    const refresh=this.median(this.idleA,this.idleB,ms);
    // A newly faster idle clock invalidates an old display limit.
    if(this.period&&this.refresh>=this.period*.89&&refresh<this.period*.76){
      this.period=this.count=0;
    }
    this.refresh=refresh;
  }
  median(a,b,c){return a+b+c-min(a,b,c)-max(a,b,c)}
  select(level){
    this.skip=this.level!==level;
    this.level=level;
  }
  settle(level,period){
    this.select(level);
    this.period=period;
    this.testing=false;
    this.elapsed=this.changed=0;
  }
  sample(gap){
    if(!(gap>0))return;
    if(this.skip){this.skip=false;return} // ignore the switch/queued frame
    this.elapsed+=gap;
    if(!this.count){this.a=gap;this.count=1;return}
    if(this.count===1){this.b=gap;this.count=2;return}
    this.count=0;
    const ms=this.median(this.a,this.b,gap);
    if(this.testing){
      // Keep the highest quality in the fastest vsync bucket.
      if(ms<this.best*.89){this.best=ms;this.winner=this.level}
      if(this.level===5&&this.best>80){
        this.settle(5,ms);
      }else if(this.level===5||ms<19||this.aaOnly){
        this.settle(this.winner,this.best);
      }else this.select(ms>80?5:this.level+1);
      return;
    }
    if(this.period){
      // Isolated late frames and borderline jitter never trigger a scan.
      this.changed=ms>this.period*1.28||ms<this.period*.76?this.changed+1:0;
      if(this.changed<3){
        if(this.elapsed<this.wait||!this.level&&this.period<19)return;
        this.wait=min(480000,this.wait*2);
      }
      const faster=ms<this.period*.76;
      this.period=0;
      // Under increasing load continue down from the current setting.
      if(this.level&&(this.changed<3||faster)){
        this.select(0);
        return;
      }
    }
    this.best=ms;this.winner=this.level;
    this.aaOnly=ms<19;
    // Never degrade when empty RAF callbacks have the same cadence.
    if(ms<=this.refresh*1.12&&this.level&&ms>=29){
      this.settle(0,ms);
      return;
    }
    if(ms<13||ms<=this.refresh*1.12||this.aaOnly&&this.level||this.level===5){
      this.settle(this.level,ms);
      return;
    }
    this.testing=true;
    this.select(this.level+1);
  }
  // Only extreme sustained overload (e.g. software GL) needs a smaller
  // presentation buffer. The ordinary probe only changes supersampling.
  get scale(){return this.level===5&&this.best>80 ? .88 : 1}
  get grid(){return this.level?(192-12*this.level)/100:2}
}
if(typeof module!=='undefined'){module.exports=Pacer;return}
const popupPacer=new Pacer();
function release(host){
  const g=host.gpu;
  if(!g)return;
  host.gpu=null;
  g.dead=true;
  try{g.renderer?.dispose()}catch{}
  try{g.gl?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
}
function acquire(host){
  if(host.gpu)return host.gpu;
  const cv=document.createElement('canvas'),g=host.gpu={cv};
  const invalidate=()=>stages.forEach(s=>{if(s.host===host)s.dirty=true});
  try{
    if(!window.Coach3D)throw Error('Renderer unavailable');
    g.renderer=Coach3D.create(cv);
    g.gl=cv.getContext('webgl');
    cv.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      if(!g.dead){g.lost=true;invalidate()}
    });
    cv.addEventListener('webglcontextrestored',()=>{
      if(!g.dead){g.lost=false;invalidate()}
    });
  }catch{
    g.failed=true;
    try{g.gl=cv.getContext('webgl');g.gl?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}
  }
  return g;
}
function controls(s,el){
  if(s.bar?.isConnected)return;
  s.backdrop=null;
  const bar=s.bar=document.createElement('div');
  bar.className='orbit';bar.setAttribute('role','group');bar.setAttribute('aria-label','Exercise view');
  const btn=(name,title,run)=>{
    const b=document.createElement('button');b.type='button';b.textContent=name;b.title=title;b.setAttribute('aria-label',title);
    b.onclick=()=>{run();s.syncButtons()};bar.append(b);return b;
  };
  s.pause=btn('II','Pause demo',()=>{s.play=!s.play;if(!s.play){if(s.aim){s.yaw=s.aim.a;s.tilt=s.aim.t;s.cancelDrag()}s.turnTime=0;s.dirty=true;present(s,0)}});
  s.speedButton=btn('1x','Playback speed',()=>{s.speed=s.speed===1?.5:s.speed===.5?.75:1});
  s.views=[];
  for(const [name,yaw] of [['Front',90],['Side',0],['Back',-90],['Top',0],['Reset',null]]){
    const b=btn(name,name==='Reset'?'Starting view':name+' view',()=>{
      const top=name==='Top';
      s.orbit(yaw===null?s.initial():[top?CoachMoves.topYaw(s.id):yaw,top?90:0],name);
    });
    s.views.push(b);
  }
  const tilt=btn('Tilt','Raise or lower view',()=>s.orbit([s.yaw,s.tilt>=80?0:min(90,s.tilt+25)]));
  const surface=s.o.full?document.createElement('div'):s.cv;
  if(s.o.full){surface.className='orbit-area';el.append(surface);el.append(bar)}
  else surface.after(bar);
  surface.setAttribute('aria-label','Drag sideways to turn. Drag Tilt up or down.');
  // Events update one target. Integration happens on the display clock.
  let gesture;
  function cancel(){
    gesture=null;s.pointerHeld=s.dragging=false;s.aim=null;s.dirty=true;
    document.removeEventListener('pointerdown',second,true);
  }
  function second(e){if(gesture&&e.pointerId!==gesture.id)cancel()}
  function drag(target,tilting){
    target.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||e.clientX<18||e.clientX>s.screenW-18||!s.area)return;
      s.pointerHeld=true;
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,a:s.yaw,t:s.tilt,
        w:s.area.w,h:s.o.full?s.area.h+s.area.caption:s.layout.H};
      document.addEventListener('pointerdown',second,true);
      if(e.pointerType==='mouse')target.setPointerCapture(e.pointerId);
    };
    target.onpointermove=e=>{
      const d=gesture;
      if(!d||e.pointerId!==d.id)return;
      const x=e.clientX-d.x,y=e.clientY-d.y;
      if(!d.active){
        if(hypot(x,y)<5)return;
        if(!tilting&&e.pointerType!=='mouse'&&Math.abs(y)>Math.abs(x)){cancel();return}
        d.active=s.dragging=true;
        target.setPointerCapture(d.id);
        s.aim={a:d.a,t:d.t,u:s.yaw,v:s.tilt,first:true};
      }
      if(!s.aim)return;
      s.aim.rest=false;
      s.aim.a=d.a+(tilting?0:x*330/d.w);
      s.aim.t=clamp(d.t-y*140/(tilting?200:d.h),0,90);
      s.dirty=true;
    };
    target.onpointercancel=cancel;
    target.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)cancel()};
    target.onpointerup=e=>{
      if(gesture?.id!==e.pointerId)return;
      if(gesture.active&&s.aim)target.onpointermove(e);
      if(tilting&&gesture.active){
        const stop=e=>{e.stopImmediatePropagation();e.preventDefault()};
        target.addEventListener('click',stop,{once:true,capture:true});
        setTimeout(()=>target.removeEventListener('click',stop,true),400);
      }
      document.removeEventListener('pointerdown',second,true);
      s.pointerHeld=s.dragging=false;gesture=null;
    };
  }
  s.cancelDrag=cancel;
  drag(surface,false);drag(tilt,true);
  s.syncButtons();
}
// Use projected, depth-ordered body samples for occlusion. Keep text
// outside the silhouette, reserving the top strip for the phase caption.
function notes(s,x,labels,r){
  const {w,h,left,top}=r,c=CoachMoves.clips[s.id];
  const {dot}=CoachRig;
  const {pose:p,cam}=s.region;
  const widths=s.widths;
  const measure=t=>{
    const k=x.font+' '+t;
    if(!widths.has(k))widths.set(k,x.measureText(t).width);
    return widths.get(k);
  };
  const scale=max(w/cam.cw,h/cam.ch),blocks=s.blocks,taken=[];
  let count=0;
  // Linear orthographic projection lets us interpolate in screen
  // space. Reuse the occlusion samples and project only endpoints.
  function bone(a,b,r){
    const [x,y]=cam.project(a),[u,v]=cam.project(b);
    const z=dot(cam.eye,a),d=dot(cam.eye,b)-z;
    for(let i=0;i<=(a===b?0:6);i++){
      const t=i/6,block=blocks[count]??(blocks[count]=[]);
      block[0]=left+w/2+(x+(u-x)*t)*scale;
      block[1]=top+h/2-(y+(v-y)*t)*scale;
      block[2]=r*scale;block[3]=z+d*t;
      count++;
    }
  }
  bone(p.head[3],p.head[3],13);bone(p.hip,p.shoulder,15);
  for(const b of p.sides){
    bone(b.sh,b.elbow,6);bone(b.elbow,b.hand,5);
    bone(b.h,b.knee,10);bone(b.knee,b.ankle,6);
    bone(b.ankle,CoachRig.add(b.ankle,b.toe,14),8);
  }
  for(const d of p.weights)bone(CoachRig.add(d.c,d.dir,-10),CoachRig.add(d.c,d.dir,10),9);
  blocks.length=count;
  const size=clamp(round(w/31),13,18),lh=size+3;
  x.textBaseline='middle';x.textAlign='center';x.font='650 '+size+'px '+font;
  if(!c.x){
    const [,title,breath]=p.caption;
    const cue=breath?'breathe '+breath:'',gap=cue?10:0;
    const b=measure(cue);
    x.font='750 '+(size+1)+'px '+font;
    const a=measure(title);
    x.save();x.translate(left+w/2,top-r.caption/2);
    x.scale(min(1,(w-(s.o.full?12:78))/(a+b+gap)),1);
    x.fillStyle=ink;x.fillText(title,-(b+gap)/2,0);
    x.font='600 '+size+'px '+font;x.fillStyle='#56637A';x.fillText(cue,(a+gap)/2,0);x.restore();
  }
  x.font='650 '+size+'px '+font;
  s.pins=[];
  const col=c.x?'#D23F1A':'#0B7A74';
  for(const [i,l] of labels.entries()){
    const px=left+l.x*w,py=top+l.y*h,depth=dot(cam.eye,p.labels[i].point);
    const margin=s.occluded[i] ? .8 : .76;
    const hidden=s.occluded[i]=blocks.some(([a,b,r,z])=>z-depth>max(8,r/scale*.95)&&(px-a)**2+(py-b)**2<(r*margin)**2);
    if(hidden&&!c.x){if(s.boxes[i])s.boxes[i].alpha=0;continue}
    if(s.wrap[i]?.w!==w){
      const lines=[''],limit=min(190,w*(c.x?.46:.29));
      for(const word of l.text.split(' ')){
        const k=lines.length-1,t=(lines[k]+' '+word).trim();
        if(lines[k]&&measure(t)>limit)lines.push(word);else lines[k]=t;
      }
      s.wrap[i]={lines,w,bw:max(...lines.map(measure))+14,bh:lh*lines.length+8};
    }
    const {lines,bw,bh}=s.wrap[i];
    let best=Infinity,box;
    const test=(a,b,bias=0)=>{
      const dx=px-a,dy=py-b;
      let cost=hypot(dx,dy)+bias;
      // Prefer short leaders that leave the body directly.
      if(cost>=best)return;
      for(const [u,v,r] of blocks){
        const q=clamp(((px-u)*dx+(py-v)*dy)/(dx*dx+dy*dy||1),0,1);
        if(q>.15&&q<.9&&(u-px+dx*q)**2+(v-py+dy*q)**2<r*r){
          cost+=5;if(cost>=best)return;
        }
      }
      if(cost>=best||Math.abs(dx)<bw/2+5&&Math.abs(dy)<bh/2+5)return;
      if(taken.some(t=>Math.abs(t.a-a)<(t.bw+bw)/2+4&&Math.abs(t.b-b)<(t.bh+bh)/2+4))return;
      if(blocks.some(([u,v,r])=>{
        const dx=max(0,Math.abs(u-a)-bw/2),dy=max(0,Math.abs(v-b)-bh/2);
        return dx*dx+dy*dy<(r+3)**2;
      }))return;
      box={a,b,bw,bh};best=cost;
    };
    const prior=s.boxes[i];
    if(prior&&prior.area===r&&prior.bw===bw)test(prior.a,prior.b,-70);
    if(!box||!s.aim&&best>min(w,h)*.38)for(let j=0;j<=12;j++)for(let k=0;k<=9;k++)
      test(left+6+bw/2+(w-12-bw)*k/9,top+bh/2+(h-bh)*j/12);
    if(!box){
      if(c.x){x.fillStyle=col;x.fillText(l.text,left+w/2,top-r.caption/2,w-80)}
      continue;
    }
    const {a,b}=box;taken.push(box);
    const alpha=s.aim?min(1,(prior?.a===a&&prior.b===b?prior.alpha:0)+s.fade):1;
    s.boxes[i]={...box,area:r,alpha};
    x.globalAlpha=alpha;
    s.pins.push({...box,px,py,i,hidden});
    if(!hidden){
      x.lineCap='round';x.beginPath();x.moveTo(px,py);x.lineTo(clamp(px,a-bw/2+9,a+bw/2-9),b);
      x.lineWidth=4;x.strokeStyle='white';x.stroke();x.lineWidth=2;x.strokeStyle=col;x.stroke();
      x.beginPath();x.arc(px,py,4.5,0,7);x.fillStyle=col;x.fill();x.lineWidth=2;x.strokeStyle='white';x.stroke();
    }
    x.fillStyle=c.x?col:'white';x.beginPath();if(x.roundRect)x.roundRect(a-bw/2,b-bh/2,bw,bh,12);else x.rect(a-bw/2,b-bh/2,bw,bh);x.fill();
    x.fillStyle=c.x?'white':ink;
    lines.forEach((t,j)=>x.fillText(t,a,b+lh*(j-(lines.length-1)/2)));
    x.globalAlpha=1;
  }
}
window.makeStage=Poster=>class extends Poster {
  constructor(...args){
    super(...args);
    // The underlying stage is frozen while a dialog is open. Its 2D
    // canvas stays visible, but its GL workspace is no longer needed.
    if(!this.o.full&&!this.o.still&&pool.gpu?.renderer&&!pool.gpu.lost){
      try{
        pool.gpu.renderer.trim();
        pool.gpu.cv.width=pool.gpu.cv.height=1;
      }catch{ /* Reuse the existing buffers if shrinking fails. */ }
    }
    this.host=this.o.full||this.o.still?pool:{};
    if(this.host!==pool&&window.IntersectionObserver){
      this.visibility=new IntersectionObserver(entries=>{this.offscreen=!entries[entries.length-1].isIntersecting});
      this.visibility.observe(this.cv);
    }
    this.speed=1;
    this.play=!this.o.still&&!RM;
    this.pacer=this.host===pool?new Pacer():popupPacer;
    this.widths=new Map();this.blocks=[];
  }
  initial(){return window.CoachMoves?.views?.[this.id]||[0,0]}
  // Exact solution of two cascaded 18 ms low-pass filters. Both
  // stages are monotone for a step. Release keeps the last target.
  follow(dt){
    const p=this.aim;
    if(!p)return;
    if(p.first){
      dt=min(dt,.016);p.first=false;
      if(this.view){
        this.views?.find(b=>b.textContent===this.view)?.setAttribute('aria-pressed','false');
        this.view=undefined;
      }
    }
    const k=dt/.018,e=Math.exp(-k);
    const approach=(x,u,a)=>clamp(a+((x-a)+(u-a)*k)*e,min(x,a),max(x,a));
    this.yaw=approach(this.yaw,p.u,p.a);
    this.tilt=approach(this.tilt,p.v,p.t);
    p.u=p.a+(p.u-p.a)*e;p.v=p.t+(p.v-p.t)*e;
    if(hypot(this.yaw-p.a,this.tilt-p.t)<.004){
      this.yaw=p.a;this.tilt=p.t;
      p.rest=true;
      if(!this.dragging)this.aim=null;
    }
    this.dirty=true;
  }
  orbit([yaw,tilt],name){
    if(this.aim||this.pointerHeld)this.cancelDrag();
    this.turnTime=name?0:performance.now();
    this.yaw=yaw;this.tilt=tilt;this.dirty=true;
    if(name){this.boxes=[];this.occluded=[]}
    if(this.view!==name){this.view=name;this.syncButtons()}
  }
  syncButtons(){
    if(!this.pause)return;
    const title=this.play?'Pause demo':'Play demo';
    this.pause.textContent=this.play?'\u2161':'\u25b6';
    this.pause.setAttribute('aria-label',title);this.pause.title=title;
    this.speedButton.textContent=this.speed===1?'1x':this.speed===.5?'\u00bdx':'\u00bex';
    for(const b of this.views)b.setAttribute('aria-pressed',b.textContent===this.view);
  }
  show(id){
    this.layout=null;
    if(id!==this.id){
      this.lastDraw=0;this.region=null;this.widths.clear();this.wrap=[];
      super.show(id);this.t=0;
      this.orbit(this.initial(),'Reset');
    }
    this.dirty=true;
    if(!this.o.still&&(!this.o.full||P)){
      try{controls(this,this.o.full?$('#player'):this.cv.parentNode)}catch{this.failed=true}
    }
  }
  get live(){
    if(document.hidden||!this.on||!this.id){this.lastDraw=0;return false}
    if(this.host===pool&&(!$('#dlg').hidden||this.o.still&&P)){this.lastDraw=0;return false}
    if(!this.dirty&&this.dragging&&this.aim?.rest&&!this.play)return false;
    if(!this.play&&this.moving&&(!this.turnTime||performance.now()-this.turnTime>110))this.dirty=true;
    if(!this.dirty&&!this.aim&&(!this.play||this.failed||this.host.gpu?.lost||this.host.gpu?.failed))return false;
    if(this.offscreen&&!this.aim)return false;
    if(this.o.still&&!this.aim){
      const r=this.cv.getBoundingClientRect();
      if(!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)return false;
    }
    return true;
  }
  end(){this.visibility?.disconnect();this.cancelDrag?.();super.end();clearTimeout(this.refine);if(this.host!==pool)release(this.host)}
  draw(dt){
    const interactive=!this.o.still&&(!this.o.full||P);
    const still=this.o.still&&(!this.play||RM);
    if(interactive&&!this.bar?.isConnected)controls(this,this.o.full?$('#player'):this.cv.parentNode);
    if(!window.CoachMoves||!CoachMoves.clips[this.id])this.failed=true;
    if(this.failed)return this.fallback();
    const g=acquire(this.host);
    if(g.failed||g.lost)return this.fallback();
    const c=CoachMoves.clips[this.id];
    const now=performance.now(),tracking=!!this.aim;
    if(tracking)this.follow(dt);
    const turning=tracking||this.turnTime&&now-this.turnTime<110;
    const moving=!!(this.play&&!still||turning);
    if(this.play&&!still)this.t+=dt*this.speed;
    const f=still||RM&&!this.play&&!this.t?c.i:CoachMoves.frameAt(this.id,this.t);
    // Advance the clock through holds, repaint only on a pose or cue change.
    let hold=-1,caption;
    if(!c.x){
      for(let j=0;j<=c.phases.length;j+=2){
        if(f>=(j?c.phases[j-1]:0)&&f<=(c.phases[j]??c.n)){hold=j;break}
      }
      for(const cue of c.cap)if(f>=cue[0])caption=cue;
    }
    if(!this.dirty&&moving===this.moving&&(f===this.frame||
        hold>=0&&hold===this.hold&&caption===this.caption)){
      if(!this.lastDraw&&this.play)this.pacer.idle(dt*1000);
      this.lastDraw=0;
      return;
    }
    this.frame=f;this.hold=hold;this.caption=caption;
    if(!this.layout)this.screenW=innerWidth;
    const r=this.prepare();
    if(!this.region||this.region.w!==r.pw||this.region.h!==r.ph||
        this.angle!==this.yaw||this.elevation!==this.tilt){
      this.region=Coach3D.crop(this.id,r.pw,r.ph,this.yaw,this.tilt);
      this.angle=this.yaw;this.elevation=this.tilt;
    }
    const region=this.region,{cam,width,height}=region;
    region.cssPixel=cam.ch/r.h;
    if(moving&&this.lastDraw){
      const gap=now-this.lastDraw;
      if(!tracking&&!this.pointerHeld)this.pacer.sample(gap);
      else{
        this.late=gap>21?(this.late||0)+1:0;
        if(this.late>=4||this.dragTrial){
          this.pacer.sample(gap);
          this.dragTrial=this.pacer.testing;
        }
      }
    }
    if(!tracking){this.late=0;this.dragTrial=false}
    this.lastDraw=moving?now:0;
    this.moving=moving;
    // Short phone viewports have the thinnest strokes. Retain the
    // dense grid there until the first sign of sustained pressure.
    region.samples=moving?(r.ph<=760&&!this.pacer.level?4:this.pacer.grid):width*height>1000000?3:4;
    region.quick=moving&&this.pacer.level>0;
    const quality=moving?this.pacer.scale:1;
    const pw=max(1,round(width*quality)),ph=max(1,round(height*quality));
    clearTimeout(this.refine);
    if(turning&&!tracking&&!this.play){
      this.refine=setTimeout(()=>{this.turnTime=0;this.dirty=true},125);
    }
    region.fixed=!!interactive;
    region.pw=pw;region.ph=ph;
    const W=interactive?r.pw:pw,H=interactive?r.ph:ph;
    if(g.cv.width!==W)g.cv.width=W;
    if(g.cv.height!==H)g.cv.height=H;
    const labels=g.renderer.draw(f,this.yaw,this.tilt,this.id,undefined,undefined,region);
    if(!labels)return this.fallback();
    const x=this.x;
    x.save();x.resetTransform();
    const floor=r.py+(.5-cam.horizon/cam.ch)*r.ph;
    const half=.25*r.ph/cam.ch;
    const ground=floor-half<r.py+r.ph;
    if(ground){
      x.fillStyle='#D5DDE4';x.fillRect(0,Math.ceil(floor),this.cv.width,this.cv.height);
      x.fillStyle='#A9B7C3';x.fillRect(0,floor-half,this.cv.width,2*half);
    }
    // The player bar sits on the same canvas, including during rest.
    const backdrop=this.o.full?'transparent':ground?'#D5DDE4':sky;
    if(this.bar&&this.backdrop!==backdrop)this.bar.style.background=this.backdrop=backdrop;
    const dx=r.px+region.left,dy=r.py+region.top;
    x.drawImage(g.cv,0,H-ph,pw,ph,dx,dy,width,height);
    if(this.dimTo){x.fillStyle='rgba(238,242,245,.48)';x.fillRect(0,0,this.cv.width,this.cv.height)}
    x.restore();
    this.fade=dt*10;
    if(interactive)notes(this,x,labels,r);
    if(this.unavailable){this.bar?.classList.remove('unavailable');this.unavailable=false}
    this.draws=(this.draws||0)+1;
    this.dirty=false;
  }
  fallback(){this.unavailable=true;this.bar?.classList.add('unavailable');super.draw()}
};
})();
