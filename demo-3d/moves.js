// Pose definitions. No mesh buffers, camera transforms or browser dependencies.
// A pose has a torso and head basis, two independently solved limbs per side,
// named supports, optional weights, anatomical markings and cue anchors.
(function(global){
'use strict';
if(typeof module!=='undefined'){require('./rig.js');require('./clips.js');}
const {X,Y,Z,zero,add,sub,mul,len,dot,cross,unit,mix,smooth,up,forward,at,fixed,local,
  vec,fault,axis,ik,chest,plate,fist,fillet,rad}=global.CoachRig;
const {sin,cos,sqrt,abs,PI}=Math;
const clips=global.CoachClips||{};
function metadata(id){
  const c=clips[id];
  if(c&&Number.isInteger(c.n)&&c.n>0&&Number.isInteger(c.i)&&c.i>=0&&c.i<c.n&&
    Array.isArray(c.phases)&&c.phases.length%2===0&&c.phases.every(Number.isFinite)&&
    (c.x||Array.isArray(c.cap)&&c.cap.length&&c.cap.every(a=>Array.isArray(a)&&
      Number.isFinite(a[0])&&typeof a[1]==='string'&&typeof a[2]==='string')))return c;
  fault('Missing clip data '+id);
  return {base:id,n:1,i:0,phases:[],cap:[]};
}
const views={goblet:[27,9],pushup:[26,16],row1:[27,12],floorpress:[27,24],
  rdl:[27,10],sideplank:[66,15]};
const solvers={},variants={};
function variant(id,params){
  const {base}=metadata(id);
  variants[id]=params;
  views[id]=views[base];
}
// Each phase has its own clock, including one-way mistakes and multi-step clips.
// The value between keys stays fixed, e.g. through the entire plank hold.
function timeline(id,frame){
  const c=metadata(id),steps=[];
  for(let i=0;i<c.phases.length;i+=2)steps.push(smooth(c.phases[i],c.phases[i+1],frame));
  const t=(steps[0]||0)*(1-(steps[1]||0));
  let caption;
  for(const line of c.cap||[])if(frame>=line[0])caption=line;
  return {t,steps,frame,caption};
}
function target(lo,hi,error){
  for(let i=0;i<45;i++){
    const mid=(lo+hi)/2;
    if(error(mid)>0)hi=mid;else lo=mid;
  }
  const x=(lo+hi)/2;
  if(abs(error(x))>1e-5)fault('No root in pose range');
  return x;
}
function torso(hip,lean,gaze=lean){
  const body=fixed(hip,lean);
  return setup(body,fixed(zero,gaze),lean,gaze);
}
function setup(body,face,lean,gaze){
  const hip=body[3],shoulder=local(body,0,0,48);
  const head=[...face.slice(0,3),add(shoulder,face[2],22.5)];
  const sides=[1,-1].map(s=>({s,h:local(body,0,8.5*s),sh:local(body,0,s*17,48)}));
  return {body,head,hip,lean,gaze,shoulder,sides,weights:[],contacts:{},shadows:[],marks:[]};
}
function support(p,name,point,shadow=true){
  p.contacts[name]=point;
  if(shadow)p.shadows.push([point[0],point[1],0]);
}
function stand(p,b,x,y,pole=X,angle=0){
  b.ankle=[x,y,7];b.toe=[cos(angle*rad),sin(angle*rad),0];
  b.lateral=cross(Z,b.toe);b.footUp=Z;
  b.knee=ik(b.h,b.ankle,42,40,pole);
  support(p,'heel'+b.s,add(add(b.ankle,Z,-7),b.toe,-4),false);
  support(p,'toe'+b.s,add(add(b.ankle,Z,-7),b.toe,14),false);
  p.shadows.push(add([x,y,0],b.toe,4));
}
function grip(b,hand){
  b.hand=hand;
  b.wrist=add(b.elbow,unit(sub(hand,b.elbow)),29);
}
function bell(p,b,dir){
  p.weights.push({c:b.hand,dir:unit(dir),owners:[b.s]});
}
function open(b,wrist,normal,dir){
  b.wrist=wrist;b.hand=add(add(wrist,dir,5),normal,-.9);
  b.palm=[cross(normal,dir),normal,dir,b.hand];
}
const bar=chest+plate,barZ=-14,gripX=15.4,gripZ=-9.15;
const gripRadius=plate-fillet+sqrt((fist+fillet)**2-(barZ+6.6+fillet-gripZ)**2);
const gripY=sqrt(gripRadius**2-(bar-gripX)**2);
solvers.goblet=({t},{pitch=23.5})=>{
  const lean=pitch*t,p=torso([-28*t,0,87.8-42.5*t],lean,12*t);
  const {shoulder}=p;
  p.weight=at(shoulder,lean,bar,0,barZ);
  p.weights.push({c:p.weight,dir:up(lean),owners:[1,-1],cup:true});
  for(const b of p.sides){
    const {s,h,sh}=b;
    stand(p,b,0,16*s,X,15*s);
    const offset=dot(sub(h,b.ankle),b.lateral);
    b.knee=ik(add(h,b.lateral,-offset),b.ankle,sqrt(42**2-offset**2),40,b.toe);
    const hand=at(shoulder,lean,gripX,s*gripY,gripZ);
    b.elbow=ik(sh,hand,29,32,at(zero,lean,-.32+.50*t,s*.3,-1));
    grip(b,hand);
    b.wrist=add(b.elbow,unit(sub(add(hand,at(zero,lean,-1.45,s*3,-.85)),b.elbow)),29);
  }
  return p;
};
solvers.pushup=({t},{flare=.54})=>{
  // Pivot about the contact on the rounded toe. Both palms stay fixed.
  const pitch=72,toe=forward(pitch),footUp=up(pitch);
  const z=17.33*sin(pitch*rad)+6.37*cos(pitch*rad);
  const start=target(60,88,a=>57.94-len([130*sin(a*rad)-108,10,z+130*cos(a*rad)-3.1]));
  const lean=start+(86.7-start)*t;
  const p=torso(add([0,0,z],up(lean),82),lean);
  for(const b of p.sides){
    const {s}=b;
    b.ankle=[0,8.5*s,z];b.knee=add(b.ankle,up(lean),40);
    Object.assign(b,{toe,footUp,lateral:Y});
    const wrist=[108,27*s,3.1];
    b.elbow=ik(b.sh,wrist,29,29,[-1,s*flare,0]);
    open(b,wrist,Z,X);
    support(p,'toe'+s,add(add(b.ankle,toe,17.33),footUp,-6.37));
    support(p,'hand'+s,add(b.hand,Z,-2.2));
  }
  return p;
};
solvers.row1=({t},{pitch=61,working=1})=>{
  const p=torso([0,0,79],pitch,pitch-5);
  p.working=working;
  for(const b of p.sides){
    const {s}=b;
    if(s===working){
      stand(p,b,-37,s*17,[1,s*.16,0],s*12);
      const a=(3+106*t)*rad,d=(2+7*sin(PI*t)+5*t)*rad;
      b.elbow=add(b.sh,unit([-sin(a),s*.23,-cos(a)]),29);
      grip(b,add(b.elbow,[sin(d),0,-cos(d)],32));
      bell(p,b,[cos(d),0,sin(d)]);
    }else{
      stand(p,b,35,s*11);
      const dir=unit(sub(b.knee,b.h)),n=axis(zero,dir,Z)[0];
      // Tangency between the oval palm and the tapered thigh.
      const palmDir=unit(add(dir,n,-.092)),normal=axis(zero,palmDir,n)[0];
      const k=3.4/42,contact=add(mul(n,sqrt(1-k*k)),dir,k);
      const reach=Math.hypot(2.2*dot(contact,normal),7*dot(contact,palmDir));
      const offset=(9.6+reach-30*k-5*dot(contact,palmDir)+.9*dot(contact,normal))/dot(contact,n);
      const wrist=add(add(b.h,dir,30),n,offset);
      b.elbow=ik(b.sh,wrist,29,29,[-1,s*1.6,0]);
      open(b,wrist,normal,palmDir);
    }
  }
  return p;
};
solvers.floorpress=({t},{flare=45})=>{
  const p=torso([48,0,10],-90);p.supine=true;
  p.head[3][2]=10.39304924;
  support(p,'back',[12,0,0]);support(p,'hips',[48,0,0]);
  for(const b of p.sides){
    const {s}=b;
    stand(p,b,84,11*s,Z);
    const start=Math.asin((4.6-10)/29),a=start+(88*rad-start)*t;
    b.elbow=add(b.sh,[cos(a)*cos(flare*rad),s*cos(a)*sin(flare*rad),sin(a)],29);
    grip(b,add(b.elbow,Z,32));
    bell(p,b,Y);
  }
  return p;
};
// In side projection the inner rim brushes the front contour. Each
// tapered capsule is a sweep of linearly changing spheres.
function brush(b,z){
  function extent(a,d,l,r,end){
    const k=(end-r)/l;
    const edge=t=>{
      const dz=z-a[2]-d[2]*t,R=r+plate+t*k;
      return abs(dz)>R?-Infinity:a[0]+t*d[0]+sqrt(R*R-dz*dz);
    };
    // Restrict to the intersecting section, then maximise its concave arc.
    const dz=z-a[2],lo=Math.max(0,(dz+r+plate)/(d[2]-k)),
      hi=Math.min(l,(dz-r-plate)/(d[2]+k));
    if(lo>hi)return -Infinity;
    let u=lo,v=hi;
    for(let i=0;i<22;i++){
      const a=(2*u+v)/3,b=(u+2*v)/3;
      if(edge(a)>edge(b))v=b;else u=a;
    }
    return Math.max(edge(lo),edge(hi),edge((u+v)/2));
  }
  const d=unit(sub(b.knee,b.h));
  return Math.max(extent(b.h,d,23.52,10,8.4),extent(b.h,d,42,9.6,6.2),
    extent(b.knee,unit(sub(b.ankle,b.knee)),40,6,3.6));
}
solvers.rdl=({t},{pitch=73})=>{
  const x=-28*t,kx=4-3*t;
  const z=7+sqrt(40**2-kx*kx)+sqrt(42**2-(x-kx)**2);
  const p=torso([x,0,z],pitch*t,pitch*t*.94);
  for(const b of p.sides){
    const {s}=b;
    stand(p,b,0,s*8.5);
    let dx=18-b.sh[0];
    for(let i=0;i<12;i++)dx=brush(b,b.sh[2]-sqrt(61**2-dx*dx))-b.sh[0];
    const dir=[dx,0,-sqrt(61**2-dx*dx)];
    b.elbow=add(b.sh,dir,29/61);
    grip(b,add(b.sh,dir));bell(p,b,Y);
  }
  return p;
};

// Four-bar linkage in the YZ plane. The outward-facing shoe rests on
// its rim. Hips and shoulders travel in arcs around fixed feet and elbow.
function sideBasis(a,hip){
  return [X,[0,sin(a),-cos(a)],[0,cos(a),sin(a)],hip];
}
function pelvis(z){
  const leg=(s,d)=>[0,sqrt(82**2-(z-s*d-(13-s*6.5))**2),z-s*d];
  const d=target(7,9,r=>len(sub(leg(1,r),leg(-1,r)))-17);
  return [leg(1,d),leg(-1,d)];
}
const high=target(.1,.5,a=>13+130*sin(a)-17*cos(a)-33.6);
const lift=13+82*sin(high);
// At rest the lower hip lies on the first full ring of the shorts.
const restingHip=target(18,19,z=>{
  const h=pelvis(z)[0],slope=Math.asin(1.6/23.52);
  return h[2]-10*cos(slope-Math.asin((h[2]-6.5)/82));
});
const pivot=local(sideBasis(high,mix(...pelvis(lift),.5)),0,17,48);
pivot[2]=4.6;
solvers.sideplank=({t},{rise=lift})=>{
  const hips=pelvis(restingHip+(rise-restingHip)*t),hip=mix(...hips,.5);
  const a=target(0,1,v=>len(sub(local(sideBasis(v,hip),0,17,48),pivot))-29);
  const body=sideBasis(a,hip),p=setup(body,body);
  p.working=1;
  if(t===0)support(p,'hip',[0,hips[0][1],0]);
  for(const b of p.sides){
    const {s}=b;
    b.h=hips[s===1?0:1];b.ankle=[0,0,13-s*6.5];
    b.knee=mix(b.h,b.ankle,42/82);
    b.toe=X;b.lateral=mul(Z,-1);b.footUp=Y;
    if(s===1){
      b.elbow=pivot;
      open(b,add(add(pivot,X,sqrt(29**2-1.5**2)),Z,-1.5),Z,X);
      support(p,'elbow'+s,add(b.elbow,Z,-4.6));
      support(p,'palm'+s,add(b.hand,Z,-2.2));
      support(p,'foot'+s,add(add(b.ankle,Z,-6.5),[5.1,-5.45,0]));
    }else{
      const hand=add(b.h,unit([.55,0,1]),14.3);
      b.elbow=ik(b.sh,hand,29,32,[-.25,-.1,1]);
      grip(b,hand);
    }
  }
  return p;
};

// Ovals use world positions and anatomical facing normals. The side filter
// applies to every unilateral pose, including marks on the shared shirt.
function annotate(p,id){
  const [F,R,U]=p.body;
  for(const b of p.sides){
    const {s,h,knee,sh,elbow}=b;
    if(p.working&&p.working!==s)continue;
    const mark=(parts,c,dir,normal,length,width,side=s)=>
      p.marks.push({parts,c,dir:unit(dir),normal:unit(normal),length,width,s:side});
    const leg=['shorts','thigh'],arm=['upper','sleeve'];
    const out=mul(R,s),thigh=axis(h,sub(knee,h),b.toe);
    if(id==='goblet'||id==='rdl'){
      const n=mul(thigh[0],id==='goblet'?1:-1);
      mark(leg,add(mix(h,knee,.56),n,3.1),thigh[2],n,14.7,4.35);
      p.marks[p.marks.length-1].normal=unit(add(n,F,id==='goblet'?.85:-.85));
      mark(leg,add(add(h,F,-4.25),U,-1.95),add(U,F,-.17),mul(F,-1),6.6,5.1);
    }
    if(id==='pushup'||id==='floorpress'){
      mark(['shirt','resting'],local(p.body,8.8,7*s,37),R,F,5.4,4.35,0);
      mark(arm,add(mix(sh,elbow,.55),F,-2),sub(elbow,sh),mul(F,-1),8,2.7);
      mark(arm,mix(sh,elbow,.12),sub(elbow,sh),add(out,F,.35),4,3.4);
    }
    if(id==='row1'){
      mark(arm,add(mix(sh,elbow,.6),X,1.7),sub(elbow,sh),X,8,2.7);
      mark(['shirt'],local(p.body,-6,8*s,31),U,add(out,F,-1.65),12,4.8,0);
    }
    if(id==='sideplank')mark(['shirt'],local(p.body,3,9*s,19),U,add(out,F,.55),9,4.2,0);
  }
  const b=p.sides.find(v=>v.s===(p.working||1)),other=p.sides.find(v=>v!==b);
  p.points={...b,hip:p.hip,shoulder:p.shoulder,head:p.head[3],
    farknee:other.knee,farheel:add(other.ankle,other.toe,-5),belly:local(p.body,9,0,15),
    weight:p.weights[0]?.c,
    farhand:other.hand,elbowdown:b.elbow,chest:local(p.body,10,0,37),
    upback:local(p.body,-10,0,37),lowback:local(p.body,-9,0,15),
    heel:add(b.ankle,b.toe,-5),...p.anchors};
}
function checkPose(p){
  const point=v=>{if(!vec(v))throw Error('Missing or nonfinite point');};
  const basis=m=>{
    for(let i=0;i<4;i++){
      point(m[i]);if(i<3&&abs(len(m[i])-1)>1e-6)throw Error('Invalid basis');
    }
  };
  basis(p.head);basis(p.body);point(p.hip);point(p.shoulder);
  if(p.sides.length!==2)throw Error('Missing limb data');
  for(const s of [1,-1]){
    const b=p.sides.find(v=>v.s===s);
    for(const k of ['sh','elbow','hand','wrist','h','knee','ankle','toe','lateral','footUp'])point(b[k]);
    basis([b.toe,b.lateral,b.footUp,b.ankle]);
    if(b.palm)basis(b.palm);
    else if(len(sub(b.hand,b.wrist))>fist+3.1)throw Error('Disconnected hand');
  }
  for(const w of p.weights){
    point(w.c);point(w.dir);
    if(abs(len(w.dir)-1)>1e-6||!w.owners.length)throw Error('Invalid dumbbell');
  }
  if(!Object.keys(p.contacts).length)throw Error('Missing contacts');
  for(const m of p.marks){
    point(m.c);point(m.dir);point(m.normal);
    if(![m.width,m.length].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid mark');
  }
  for(const l of p.labels){
    point(l.point);if(!l.text)throw Error('Missing cue');
  }
  for(const v of [...p.shadows,...Object.values(p.contacts)])point(v);
  return p;
}
function build(id,frame,override){
  const c=metadata(id),base=c.base;
  if(!Number.isFinite(frame)||!Number.isFinite(c.n)||!c.phases.every(Number.isFinite))
    throw Error('Missing or nonfinite timing');
  const time=timeline(id,frame);
  if(!c.x&&!time.caption)throw Error('Missing caption');
  if(c.x&&!variants[id])throw Error('Missing mistake parameters');
  const p=solvers[base](time,c.x?variants[id]:{});
  if(override)override(p);
  if(p.weights.length!==({goblet:1,rdl:2,row1:1,floorpress:2}[base]||0))
    throw Error('Missing or extra weight');
  annotate(p,base);
  const tips=clips[base].tips;
  if(!tips.t.length)throw Error('Missing tips');
  p.labels=(c.x?[tips.bad]:tips.t).map(([text,key])=>({text,key,point:p.points[key]}));
  p.caption=time.caption;
  return checkPose(p);
}
// Never send invalid transforms to the GPU. Keep the last good sample.
const good=new Map();
const rest=solvers.goblet({t:0},{});
rest.labels=[];
function pose(id,frame,override){
  try{
    const p=build(id,frame,override);
    if(!override)good.set(id,p);
    return p;
  }catch(e){
    fault(id+' '+frame+' '+e.message);
    return good.get(id)||rest;
  }
}
const goblet=frame=>pose('goblet',frame);
global.CoachMoves={clips,metadata,views,solvers,variants,variant,timeline,pose,goblet,
  setup,torso,stand,support,open,grip,bell};
})(globalThis);
