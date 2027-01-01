// The page owns 2D presentation canvases. A detached WebGL surface can
// present to either the home figure or a hovered card. Modals own a second,
// short-lived surface. No GL resources belong to thumbnail stages.
(function(){
'use strict';
const sky='#EEF2F5',ink='#16263F',font='system-ui, sans-serif';
const {min,max,round,hypot}=Math;
const clamp=(x,a,b)=>min(b,max(a,x));
const pool={};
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
  const bar=s.bar=document.createElement('div');
  bar.className='orbit';bar.setAttribute('role','group');bar.setAttribute('aria-label','Exercise view');
  const btn=(name,title,run)=>{
    const b=document.createElement('button');b.type='button';b.textContent=name;b.title=title;b.setAttribute('aria-label',title);
    b.onclick=()=>{run();s.syncButtons()};bar.append(b);return b;
  };
  s.pause=btn('II','Pause demo',()=>{s.play=!s.play});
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
  function drag(target,tilting){
    let d;
    target.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||e.clientX<18||e.clientX>innerWidth-18){d=null;return}
      d={id:e.pointerId,x:e.clientX,y:e.clientY,a:s.yaw,t:s.tilt};
      if(e.pointerType==='mouse')target.setPointerCapture(d.id);
    };
    target.onpointermove=e=>{
      if(!d||e.pointerId!==d.id)return;
      const x=e.clientX-d.x,y=e.clientY-d.y;
      if(!d.active){
        if(hypot(x,y)<5)return;
        if(!tilting&&e.pointerType!=='mouse'&&Math.abs(y)>Math.abs(x)){d=null;return}
        d.active=true;
        target.setPointerCapture(d.id);
      }
      s.orbit([d.a+(tilting?0:x*330/surface.clientWidth),clamp(d.t-y*140/(tilting?200:surface.clientHeight),0,90)]);
    };
    target.onpointercancel=()=>d=null;
    target.onpointerup=()=>{if(tilting&&d?.active){
      const cancel=e=>{e.stopImmediatePropagation();e.preventDefault()};
      target.addEventListener('click',cancel,{once:true,capture:true});
      setTimeout(()=>target.removeEventListener('click',cancel,true),400);
    }d=null};
  }
  drag(surface,false);drag(tilt,true);
  s.syncButtons();
}
// Use projected, depth-ordered body samples for occlusion. Keep text
// outside the silhouette, reserving the top strip for the phase caption.
function notes(s,x,labels,frame,r){
  const {w,h,left,top}=r,c=CoachMoves.clips[s.id];
  const {dot,mix}=CoachRig;
  const p=CoachMoves.pose(s.id,frame),cam=Coach3D.camera(s.id,s.host.gpu.cv.width/s.host.gpu.cv.height,s.yaw,s.tilt);
  const scale=max(w/cam.cw,h/cam.ch),blocks=[],taken=[];
  const xy=v=>{const [a,b]=cam.project(v);return [left+w/2+a*scale,top+h/2-b*scale]};
  function point(v,radius){
    const [a,b]=xy(v);
    blocks.push([a,b,radius*scale,dot(cam.eye,v)]);
  }
  const bone=(a,b,r)=>{for(let i=0;i<=6;i++)point(mix(a,b,i/6),r)};
  point(p.head[3],13);bone(p.hip,p.shoulder,15);
  for(const b of p.sides){
    bone(b.sh,b.elbow,6);bone(b.elbow,b.hand,5);
    bone(b.h,b.knee,10);bone(b.knee,b.ankle,6);
    bone(b.ankle,CoachRig.add(b.ankle,b.toe,14),8);
  }
  for(const d of p.weights)bone(CoachRig.add(d.c,d.dir,-10),CoachRig.add(d.c,d.dir,10),9);
  const size=clamp(round(w/31),13,18),lh=size+3;
  x.textBaseline='middle';x.textAlign='center';x.font='650 '+size+'px '+font;
  if(!c.x){
    const [,title,breath]=CoachMoves.timeline(s.id,frame).caption;
    const cue=breath?'breathe '+breath:'',gap=cue?10:0;
    const b=x.measureText(cue).width;
    x.font='750 '+(size+1)+'px '+font;
    const a=x.measureText(title).width;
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
    const hidden=blocks.some(([a,b,r,z])=>z-depth>max(8,r/scale*.95)&&hypot(px-a,py-b)<r*.76);
    if(hidden&&!c.x)continue;
    const lines=[''],limit=min(190,w*(c.x?.46:.29));
    for(const word of l.text.split(' ')){
      const k=lines.length-1,t=(lines[k]+' '+word).trim();
      if(lines[k]&&x.measureText(t).width>limit)lines.push(word);else lines[k]=t;
    }
    const bw=max(...lines.map(t=>x.measureText(t).width))+14,bh=lh*lines.length+8;
    let best=Infinity,box;
    const test=(a,b,bias=0)=>{
      const dx=px-a,dy=py-b;
      let cost=hypot(dx,dy)+bias;
      // Prefer short leaders that leave the body directly.
      if(cost<best)for(const [u,v,r] of blocks){
        const q=clamp(((px-u)*dx+(py-v)*dy)/(dx*dx+dy*dy||1),0,1);
        if(q>.15&&q<.9&&hypot(u-px+dx*q,v-py+dy*q)<r)cost+=5;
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
    if(prior&&prior.w===w&&prior.h===h)test(prior.a,prior.b,-70);
    for(let j=0;j<=12;j++)for(let k=0;k<=9;k++)
      test(left+6+bw/2+(w-12-bw)*k/9,top+bh/2+(h-bh)*j/12);
    if(!box){
      if(c.x){x.fillStyle=col;x.fillText(l.text,left+w/2,top-r.caption/2,w-80)}
      continue;
    }
    const {a,b}=box;taken.push(box);s.boxes[i]={...box,w,h};
    s.pins.push({...box,px,py,i,hidden});
    if(!hidden){
      x.lineCap='round';x.beginPath();x.moveTo(px,py);x.lineTo(clamp(px,a-bw/2+9,a+bw/2-9),b);
      x.lineWidth=4;x.strokeStyle='white';x.stroke();x.lineWidth=2;x.strokeStyle=col;x.stroke();
      x.beginPath();x.arc(px,py,4.5,0,7);x.fillStyle=col;x.fill();x.lineWidth=2;x.strokeStyle='white';x.stroke();
    }
    x.fillStyle=c.x?col:'white';x.beginPath();if(x.roundRect)x.roundRect(a-bw/2,b-bh/2,bw,bh,12);else x.rect(a-bw/2,b-bh/2,bw,bh);x.fill();
    x.fillStyle=c.x?'white':ink;
    lines.forEach((t,j)=>x.fillText(t,a,b+lh*(j-(lines.length-1)/2)));
  }
}
window.makeStage=Poster=>class extends Poster {
  constructor(...args){
    super(...args);
    this.host=this.o.full||this.o.still?pool:{};
    this.speed=1;
    this.play=!this.o.still&&!RM;
    this.elapsed=0;
  }
  initial(){return window.CoachMoves?.views?.[this.id]||[0,0]}
  orbit([yaw,tilt],name){
    this.yaw=yaw;this.tilt=tilt;this.view=name;this.dirty=true;this.boxes=[];
    this.syncButtons();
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
    if(id!==this.id){
      super.show(id);this.t=0;this.elapsed=0;
      this.orbit(this.initial(),'Reset');
    }
    this.dirty=true;
    if(!this.o.still&&(!this.o.full||P)){
      try{controls(this,this.o.full?$('#player'):this.cv.parentNode)}catch{this.failed=true}
    }
  }
  get live(){
    if(document.hidden||!this.on||!this.id)return false;
    if(this.host===pool&&(!$('#dlg').hidden||this.o.still&&P))return false;
    if(!this.dirty&&(!this.play||this.failed||this.host.gpu?.lost||this.host.gpu?.failed))return false;
    if(!this.o.full){
      const r=this.cv.getBoundingClientRect();
      if(!r.height||r.bottom<0||r.top>innerHeight)return false;
    }
    return true;
  }
  end(){super.end();if(this.host!==pool)release(this.host)}
  draw(dt){
    const interactive=!this.o.still&&(!this.o.full||P);
    if(this.o.still&&(!this.play||RM)){super.draw();return}
    if(interactive)controls(this,this.o.full?$('#player'):this.cv.parentNode);
    if(!window.CoachMoves||!CoachMoves.clips[this.id])this.failed=true;
    if(this.failed)return this.fallback();
    const g=acquire(this.host);
    if(g.failed||g.lost)return this.fallback();
    this.elapsed+=dt;
    if(!this.dirty&&this.elapsed<1/30-.001)return;
    if(this.play)this.t+=this.elapsed*this.speed;
    this.elapsed=0;
    const c=CoachMoves.clips[this.id];
    const f=this.frame=RM&&!this.play&&!this.t?c.i:CoachMoves.frameAt(this.id,this.t);
    const r=this.prepare(),{left,top,w,h}=r;
    const ratio=min(1.5,devicePixelRatio||1,900/max(w,h));
    const pw=max(1,round(w*ratio)),ph=max(1,round(h*ratio));
    if(g.cv.width!==pw||g.cv.height!==ph){g.cv.width=pw;g.cv.height=ph}
    const labels=g.renderer.draw(f,this.yaw,this.tilt,this.id);
    if(!labels)return this.fallback();
    const x=this.x;
    // Continue the flat floor band across the home backdrop.
    if(this.o.full&&!P){
      x.drawImage(g.cv,0,0,1,ph,0,top,this.cv.clientWidth,h);
    }
    x.drawImage(g.cv,left,top,w,h);
    if(this.dimTo){x.fillStyle='rgba(238,242,245,.48)';x.fillRect(left,top,w,h)}
    if(interactive)notes(this,x,labels,f,r);
    this.bar?.classList.remove('unavailable');
    this.draws=(this.draws||0)+1;
    this.dirty=false;
  }
  fallback(){this.bar?.classList.add('unavailable');super.draw()}
};
})();
