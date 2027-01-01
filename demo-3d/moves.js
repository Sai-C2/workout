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
  rdl:[-30,10],sideplank:[66,15]};
const solvers={},variants={};
const counts={goblet:1,rdl:2,row1:1,floorpress:2};
const titles={},keys={};
function define(id,title,view,count,solve,frames){
  views[id]=view;solvers[id]=solve;counts[id]=count;
  titles[id]=title||clips[id].title;
  if(frames)keys[id]=frames;
}
function variant(id,view,params){
  const {base}=metadata(id);
  variants[id]=params;
  views[id]=view;
  titles[id]=clips[base].title+" - Not this";
}
// Each phase has its own clock, including one-way mistakes and multi-step clips.
// The value between keys stays fixed, e.g. through the entire plank hold.
// Ease only the fractional interval adjoining a straight-limb
// constraint. IK takes a square root there, so ordinary smoothstep
// alone would leave a finite velocity as the joint locks.
const stops={pushup:[13,70],pike:[13,67],climber:[5,17],'w-walkout':[27,69,84,126]};
function timeline(id,frame,ease=true){
  const c=metadata(id),steps=[];
  if(ease&&stops[id])for(const key of stops[id]){
    const d=frame-key,r=abs(d);
    if(r<1)frame=key+d*r*(2-r);
  }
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
solvers.goblet=({t},{pitch=23.5,nod=0})=>{
  const lean=pitch*t,p=torso([-28*t,0,87.8-42.5*t],lean,(12+nod)*t);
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
solvers.pushup=({t},{flare=.54,sag=0,bounce=0})=>{
  // Pivot about the contact on the rounded toe. Both palms stay fixed.
  const pitch=72,toe=forward(pitch),footUp=up(pitch);
  const z=17.33*sin(pitch*rad)+6.37*cos(pitch*rad);
  const start=Math.acos((3.1+sqrt(58**2-4**2)-z)/130)/rad;
  const lean=start+(86.7-start)*t;
  const leg=lean+sag*t-bounce;
  const hip=add([0,0,z],up(leg),82);
  const pitchBack=bounce?target(50,125,v=>58-len(sub(add(hip,up(v),48),
    [130*sin(start*rad),4,3.1]))):Math.acos((z+130*cos(lean*rad)-hip[2])/48)/rad;
  const p=torso(hip,sag||bounce?pitchBack:lean);
  for(const b of p.sides){
    const {s}=b;
    b.ankle=[0,8.5*s,z];b.knee=add(b.ankle,up(leg),40);
    Object.assign(b,{toe,footUp,lateral:Y});
    const wrist=[130*sin(start*rad),21*s,3.1];
    b.elbow=t===0?mix(b.sh,wrist,.5):ik(b.sh,wrist,29,29,[-1,s*flare,0]);
    open(b,wrist,Z,X);
    support(p,'toe'+s,add(add(b.ankle,toe,17.33),footUp,-6.37));
    support(p,'hand'+s,add(b.hand,Z,-2.2));
  }
  return p;
};
solvers.row1=({t},{pitch=61,working=1,nod=0})=>{
  const p=torso([0,0,79],pitch,pitch-5+nod*t);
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
solvers.rdl=({t},{pitch=73,nod=0})=>{
  const x=-28*t,kx=4-3*t;
  const z=7+sqrt(40**2-kx*kx)+sqrt(42**2-(x-kx)**2);
  const p=torso([x,0,z],pitch*t,(pitch*.94+nod)*t);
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

// Shared forward kinematics. The wrist follows the forearm and the
// handle is perpendicular to it throughout pronation and supination.
const down=a=>[sin(a*rad),0,-cos(a*rad)];
const turn=(a,s)=>[0,s*sin(a*rad),-cos(a*rad)];
function upright(lean=0){
  const p=torso([0,0,88.4],lean);
  for(const b of p.sides)stand(p,b,0,b.s*10);
  return p;
}
function arm(p,b,u,v=u,handle){
  b.elbow=add(b.sh,unit(u),29);
  grip(b,add(b.elbow,unit(v),32));
  if(handle)bell(p,b,axis(zero,v,handle)[0]);
}
function reach(b,hand,pole){
  b.elbow=ik(b.sh,hand,29,32,pole);grip(b,hand);
}
function hang(p,b,weighted=true){
  arm(p,b,[.04,.285*b.s,-1],[.07,.12*b.s,-1],weighted?X:null);
}
function press(p,t){
  for(const b of p.sides){
    const s=b.s,a=39+136*t;
    const u=add(turn(a,s),X,.5*(1-t));
    arm(p,b,u,[0,-.16*s*(1-t),1],X);
  }
  return p;
}
define('ohp',null,[69,6],2,({t},{lean=0})=>press(upright(lean*t),t));
define('thruster',null,[37,9],2,({t},{pitch=18,nod=0})=>{
  const p=solvers.goblet({t:1-smooth(0,.75,t)},{pitch,nod});
  p.weights=[];return press(p,smooth(.46,1,t));
},[0,24,34]);
for(const id of ['hammer','curl'])define(id,null,[32,10],2,({t},{lean=0,swing=0})=>{
  const p=upright(lean*t);
  for(const b of p.sides){
    const curl=id==='curl',s=b.s,a=(curl?14:4)+(curl?126:136)*t;
    const u=add(down((curl?7:2)+swing*t),Y,.16*s),v=add(down(a),Y,s*.16*(curl?1-t:1));
    arm(p,b,u,v,curl?[-.85*s*(1-t),1,0]:forward(a));
  }
  return p;
});
define('lateral',null,[78,6],2,({t},{extra=0,shrug=0})=>{
  const p=upright();
  for(const b of p.sides){
    p.shrug=shrug*t;
    b.sh=add(b.sh,Z,p.shrug);
    arm(p,b,turn(15+(78+extra)*t,b.s),add(turn(4+(83+extra)*t,b.s),X,.18),X);
  }
  p.anchors={shoulder:p.sides[0].sh};
  return p;
});
for(const id of ['row','reardelt'])define(id,null,id==='row'?[28,14]:[-66,34],2,({t},{rise=0,nod=0})=>{
  const p=torso([-23,0,78],65-rise*t,60+(nod-rise)*t);
  for(const b of p.sides){
    const s=b.s;stand(p,b,0,s*10);
    if(id==='row'){
      const v=down(5+6*t);
      arm(p,b,add(down(-4-95*t),Y,.39*s),v,X);
    }else arm(p,b,turn(13+84*t,s),turn(8+73*t,s),X);
  }
  return p;
});
function shared(p,dir){
  // Grasp opposite edges of one plate, the other hangs beyond it.
  const mid=mix(...p.sides.map(b=>b.hand),.5);
  p.weights.push({c:add(mid,dir,8.2),dir,owners:[1,-1],cup:true});
}
define('ohtri',null,[28,5],1,({t},{lean=0})=>{
  const p=upright(lean*t),d=up(-10-110*t);
  for(const b of p.sides){
    const e=add(b.sh,up(-9),29);
    b.elbow=e;grip(b,add(add(e,d,sqrt(32**2-4.0999**2)),Y,-b.s*4.0999));
  }
  shared(p,d);return p;
});
function supine(){
  const p=torso([48,0,10],-90);p.supine=true;p.head[3][2]=10.39304924;
  support(p,'back',[12,0,0]);support(p,'hips',[48,0,0]);
  return p;
}
for(const id of ['lytri','pullover','fly'])define(id,null,id==='fly'?[26,26]:[26,18],id==='pullover'?1:2,({t},{swing=0,lock=false})=>{
  const p=supine(),d=up(8-79*t);
  for(const b of p.sides){
    const s=b.s;stand(p,b,84,s*11,Z);
    if(id==='lytri')arm(p,b,add(up(swing*t),Y,.12*s),up((swing-106)*t),forward((swing-106)*t));
    if(lock){
      const u=add(turn(176-83*t,s),X,.17*(1-t));
      arm(p,b,u,unit(mix(add(turn(196-91*t,s),X,-.11),u,t)),X);
    }else if(id==='fly')arm(p,b,add(turn(176-92*t,s),X,.17),add(turn(196-91*t,s),X,-.11),X);
    if(id==='pullover'){
      const h=add(add(b.sh,d,59),Y,-4.0999*s);
      reach(b,h,[0,s,-.5]);
    }
  }
  if(id==='pullover')shared(p,d);
  return p;
});
define('w-circles','Arm circles',[64,12],0,({frame})=>{
  const q=Math.min(1,(frame%90)/89),a=10*PI*q*(frame<90?1:-1);
  const r=(.08+.29*q)*smooth(0,.05,q)*smooth(1,.94,q);
  const p=upright();
  for(const b of p.sides)arm(p,b,[r*sin(a),b.s,r*cos(a)]);
  return p;
},[0,41,68,149]);
define('w-hinge','Hip hinge',[26,8],0,({t})=>{
  const p=solvers.rdl({t},{pitch:68});p.weights=[];
  for(const b of p.sides)reach(b,local(p.body,3,23*b.s,-8+9*t),[-1,b.s*.4,0]);
  return p;
});
define('w-squat','Bodyweight squat',[29,10],0,({t})=>{
  const p=solvers.goblet({t},{});p.weights=[];
  for(const b of p.sides)arm(p,b,add(down(4+82*t),Y,.26*b.s),down(8+86*t));
  return p;
});

// Foot contact on the rounded outsole, with optional lift during swing.
function shoe(b,a,ankle){
  b.ankle=ankle;b.toe=forward(a);b.lateral=Y;b.footUp=up(a);
}
function sole(a){
  const pts=[[-7,16.5,-6.3],[-6.8,17.1,-6.9],[-6.37,17.33,-7.13],[-5.45,17.33,-7.13]];
  return pts.map(([z,x,h])=>at(zero,a,a<0?h:x,0,z)).sort((a,b)=>a[2]-b[2])[0];
}
// As the support changes vertices, unroll the intervening outsole
// edge onto the floor. This keeps the ankle continuous through the roll.
function rollingX(a){
  const r=a*rad;
  let x=16.5;
  if(r>Math.atan2(.2,.6))x+=Math.hypot(.2,.6);
  if(r>Math.atan2(.43,.23))x+=Math.hypot(.43,.23);
  return x-sole(a)[0];
}
function step(p,b,x,y,a,lift=0){
  const offset=sole(a);
  shoe(b,a,[x,y,lift-offset[2]]);
  if(!lift)support(p,(a>=0?'toe':'heel')+b.s,add(b.ankle,offset));
  b.knee=ik(b.h,b.ankle,42,40,a<0?Z:X);
}
for(const id of ['split','lunge'])define(id,null,[25,10],2,({t},{lean=0,roll=0})=>{
  const r=id==='split'?1:smooth(0,.62,t),d=id==='split'?t:smooth(.33,1,t);
  const p=torso([31*(1-r)+.43*roll*d,0,88.3-7.8*r-29*d],3*r+(3+lean)*d);
  p.working=1;
  for(const b of p.sides){
    if(b.s===1&&roll)step(p,b,31+rollingX(roll*d),10,roll*d);
    else if(b.s===1)stand(p,b,31,10);
    else step(p,b,31-(72-.43*roll)*r,-10,53*r,9*sin(PI*r)*(r<1?1:0));
    hang(p,b);
  }
  return p;
});
define('slrdl',null,[24,12],2,({t},{nod=0})=>{
  const p=torso([-10*t,-6*(1-t),88-3*t],80*t,(75+nod)*t);
  p.working=1;
  for(const b of p.sides){
    if(b.s===1)stand(p,b,0,2.5);
    else{
      b.knee=add(b.h,down(-79*t),42);
      shoe(b,15+70*t,add(b.knee,down(-41-45*t),40));
    }
    arm(p,b,[.07*(1-t),.22*b.s,-1],[.07*(1-t),.22*b.s,-1],X);
  }
  return p;
});
function march(time,warm,tilt=0){
  const {steps,frame}=time;
  const p=upright(),q=warm?steps[0]*(1-smooth(7,13,frame))-smooth(13,19,frame)*(1-steps[2]):
    steps[0]*(1-steps[1])-steps[2]*(1-steps[3]);
  const swing=abs(q)<1e-9?0:q;
  if(!warm)p.working=1;
  if(tilt){
    const a=tilt*rad*time.t;
    const body=[X,[0,cos(a),sin(a)],[0,-sin(a),cos(a)],p.hip],q=setup(body,body);
    Object.assign(p,{body,head:q.head,shoulder:q.shoulder});
    p.sides.forEach((b,i)=>b.sh=q.sides[i].sh);
  }
  for(const b of p.sides){
    const a=Math.max(0,-b.s*swing);
    if(a){
      const base=unit(sub(b.knee,b.h)),shin=unit(sub(b.ankle,b.knee));
      b.knee=add(b.h,unit(mix(base,X,a)),42);
      shoe(b,0,add(b.knee,unit(mix(shin,mul(Z,-1),a)),40));
      delete p.contacts['heel'+b.s];delete p.contacts['toe'+b.s];
      p.shadows.splice(b.s===1?0:1,1);
    }
    if(warm)arm(p,b,add(down(-12+16*swing*b.s),Y,.29*b.s),down(35+48*swing*b.s));
    else if(tilt)arm(p,b,[.04,.285*b.s+.49*time.t,-1],[.07,.12*b.s+.20*time.t,-1],b.s===1?X:null);
    else hang(p,b,b.s===1);
  }
  p.anchors={farknee:p.sides[swing<0?0:1].knee};
  return p;
}
define('march',null,[44,9],1,(time,{tilt})=>march(time,false,tilt),[0,12,42]);
define('w-march','High knee march',[32,9],0,time=>march(time,true),[0,6,19]);
define('calf',null,[-21,7],1,({t},{height=38})=>{
  const a=height*t,offset=sole(a),x=rollingX(a),z=-offset[2];
  const p=torso([x,-8.5,z+82],0);p.working=1;
  const [b,l]=p.sides;
  step(p,b,x,0,a);
  hang(p,b);
  l.knee=add(l.h,down(12),42);shoe(l,49,add(l.knee,down(-56),40));
  const w=[44.9,-25,129];
  l.elbow=ik(l.sh,w,29,29,[-.1,-1,-1]);open(l,w,mul(X,-1),Z);
  p.wall=48;
  return p;
});
define('c-quad','Standing quad stretch',[28,11],0,({t})=>{
  const p=torso([0,7*t,88],0);
  const [b,l]=p.sides;
  stand(p,l,0,-8.5);arm(p,l,[.62,-.65,-.48],[1,0,.1]);
  const a=8-7*t;
  b.knee=add(b.h,unit(add(down(a),Y,-.06*t)),42);
  shoe(b,138*t*t,add(b.knee,down(-13-129*t),40));
  const goal=add(add(b.ankle,b.toe,-4),Y,9.165);
  const h=mix(add(b.sh,[0,9/61,-.96],61),goal,smooth(.73,1,t));
  reach(b,add(b.sh,unit(sub(h,b.sh)),Math.min(60.8,len(sub(h,b.sh)))),[-1,.2,0]);p.anchors={knee:b.knee};return p;
});

// Supine pelvis lifts roll on the upper back. Match the resting shirt's
// posterior profile while keeping the head and the hand supports fixed.
function liftBack(a){
  const lean=-90-a;
  const z=Math.max(...[36.5,40,42.8,43.5,45.5,48,50,51.5,52.5,52.8].map(h=>
    Math.min(10,11.6-6.7*smooth(36.5,53,h))*cos(a*rad)-(48-h)*sin(a*rad)));
  const p=torso(add([0,0,z],up(lean),-48),lean,-90);
  p.head[3][2]=10.39304924;p.supine=true;
  support(p,'back',[8,0,0]);return p;
}
function floorArm(p,b){
  const w=[54,b.s*27,3.1];
  b.elbow=ik(b.sh,w,29,29,[0,b.s,.45]);
  open(b,w,Z,X);support(p,'hand'+b.s,add(b.hand,Z,-2.2));
}
function tableLeg(b,a,d){
  b.knee=add(b.h,up(a),42);
  shoe(b,d-90,add(b.knee,up(d),40));
}
define('deadbug',null,[26,24],0,({steps})=>{
  const p=supine(),v=steps[0]*(1-steps[1])-steps[2]*(1-steps[3]);
  for(const b of p.sides){
    const e=Math.max(0,-b.s*v),r=Math.max(0,b.s*v);
    tableLeg(b,76*e,90+6*e);
    arm(p,b,up(-80*r));
  }
  const [a,l]=v<0?[p.sides[1],p.sides[0]]:p.sides;
  p.anchors={hand:a.hand,farheel:l.ankle};
  return p;
},[0,39,94]);
define('revcrunch',null,[25,12],0,({t},{swing=false})=>{
  const p=liftBack(swing?0:23*t);
  for(const b of p.sides){tableLeg(b,(swing?-6:-43)*t,90-(swing?80:34)*t);floorArm(p,b);}
  return p;
});
for(const id of ['bridge','slbridge','hamwalk'])define(id,null,[24,15],+(id==='bridge'),({t,frame},{rise=25,end=15,bend=0})=>{
  const walk=id==='hamwalk';
  const p=liftBack(walk?25+(end-25)*t:rise*t);
  if(id==='slbridge')p.working=1;
  for(const b of p.sides){
    if(walk){
      let x=85,h=0;
      // One short and one long step per heel, reversed on return.
      const f=frame<=43?frame:43-(frame-50)*30/31;
      const steps=b.s===1?[[13,21,12],[28,36,24]]:[[21,28,24],[36,43,12]];
      for(const [a,z,d] of steps){
        const r=smooth(a,z,f);
        x+=d*r;if(r>0&&r<1)h=6*sin(PI*r);
      }
      step(p,b,x,10*b.s,-24,h);
    }else if(b.s===-1&&p.working)tableLeg(b,53,53);
    else stand(p,b,83,b.s*10,Z);
    if(id!=='bridge')floorArm(p,b);
  }
  if(id==='bridge'){
    // The front of the pelvis rises with the arch, carrying the plate.
    p.rackLift=.48*bend*t;
    const c=local(p.body,16.042+p.rackLift,0,12.5);
    p.weights.push({c,dir:Y,ref:p.body[0],cup:true,owners:[1,-1]});
    for(const b of p.sides)reach(b,add(add(c,Y,b.s*17.3001),p.body[0],5.6),[0,b.s,-.3]);
  }
  return p;
},id==='hamwalk'?[0,24,43]:null);
define('c-fold','Seated forward fold',[24,13],0,({t})=>{
  const p=torso([0,0,9.986],8+30*t,12+45*t);
  support(p,'seat',[0,0,0]);
  for(const b of p.sides){
    step(p,b,79,24*b.s,-80);
    const h=[36+34*t,b.s*29,24];
    reach(b,h,[-.5,b.s,-1]);
  }
  return p;
});

function brace(p,b,w,pole=[-1,.5*b.s,0],lift=0){
  b.elbow=ik(b.sh,w,29,29,pole);open(b,w,Z,X);
  if(!lift)support(p,'hand'+b.s,add(b.hand,Z,-2.2));
}
const toeHeight=-sole(72)[2];
function straightLeg(p,b,a){
  step(p,b,0,b.s*8.5,72);
  b.knee=add(b.ankle,up(a),40);
}
define('pike',null,[25,10],0,({t},{drop=0})=>{
  const start=target(28,39,v=>58-len(sub(add(add([0,0,toeHeight],up(v),82),up(129),48),[94,7,3.1])));
  const a=start+(44+drop-start)*t,lean=129+(6-drop)*t;
  const p=torso(add([0,0,toeHeight],up(a),82),lean,lean-5);
  for(const b of p.sides){
    straightLeg(p,b,a);
    brace(p,b,[94,b.s*24,3.1]);
  }
  return p;
});
define('climber',null,[28,20],0,({t,steps},{bounce=0})=>{
  const p=solvers.pushup({t:0},{bounce:bounce*t});
  const v=(1-2*t)*abs(1-2*t);
  if(v){
    const b=p.sides[v>0?1:0],q=abs(v);
    delete p.contacts['toe'+b.s];
    p.shadows.splice(b.s===1?0:2,1);
    const x=(71-.84*bounce)*q,z=toeHeight+2*sin(PI*q)+2*q;
    shoe(b,72+7*sin(PI*q)-11*q,[x,b.s*(8.5+4*q),z]);
    b.knee=ik(b.h,b.ankle,42,40,[1,(.62*sin(PI*q)+.04+.025*bounce*q)*b.s,-1]);
    p.working=b.s;
  }
  p.drive=abs(v);
  return p;
},[0,5,10]);
define('plank',null,[24,13],0,({t},{sag=0})=>{
  const top=Math.asin((33.6-toeHeight)/130),low=Math.asin((6.198007-toeHeight)/40);
  const a=sag?top-sag*t*rad:low+(top-low)*t,k=[40*cos(a),0,toeHeight+40*sin(a)];
  const e=[130*cos(top),0,4.6];
  // A sag rotates straight legs down from the hold. On the regular
  // knee-to-plank transition the thighs stay aligned with the spine.
  const lowHip=add(k,[cos(a),0,sin(a)],42);
  const lean=target(45,90,v=>29-len(sub(add(sag?lowHip:k,up(v),sag?48:90),e)));
  const p=torso(sag?lowHip:add(k,up(lean),42),lean);
  for(const b of p.sides){
    step(p,b,0,b.s*8.5,72);
    b.knee=add(k,Y,b.s*8.5);
    if(!t&&!sag)support(p,'knee'+b.s,add(b.knee,Z,-6.198007));
    b.elbow=add(e,Y,b.s*17);
    open(b,add(b.elbow,[sqrt(29**2-1.5**2),0,-1.5]),Z,X);
    support(p,'elbow'+b.s,add(b.elbow,Z,-4.6));
    support(p,'palm'+b.s,add(b.hand,Z,-2.2));
  }
  return p;
});
define('superman',null,[-26,24],0,({t},{crank=0})=>{
  const a=90-12*t;
  const start=Math.acos(7.6/82)/rad,leg=start+(104-start)*t;
  const seat=Math.max(...Array.from({length:13},(_,i)=>{
    const v=-PI/2+(PI/2+Math.asin(1.6/23.52))*i/12;
    return 10*sin(leg*rad+v);
  }));
  const z=Math.max(seat,9.8*sin(a*rad),11.6*sin(a*rad)-25*cos(a*rad),9.7*sin(a*rad)-6*cos(a*rad));
  const p=torso([0,0,z],a,a-4-crank*t);
  support(p,'belly',[0,0,0]);
  for(const b of p.sides){
    const d=up(leg);
    b.knee=add(b.h,d,-42);shoe(b,180+8*t,add(b.knee,d,-40));
    if(!t)support(p,'instep'+b.s,add(b.ankle,Z,-4));
    const dz=(3.1-11.6)*(1-t)+15*t;
    const dir=[sqrt(58**2-5**2-dz**2),5*b.s,dz];
    b.elbow=add(b.sh,dir,.5);
    open(b,add(b.sh,dir),Z,X);
    if(!t)support(p,'hand'+b.s,add(b.hand,Z,-2.2));
  }
  return p;
});

// Wide-knee child's pose and half kneeling use the tops of the shoes.
function kneel(p,b,knee,ankle){
  b.knee=knee;shoe(b,180,ankle);b.kneeling=true;
  support(p,'knee'+b.s,add(knee,Z,-6.2));
  support(p,'instep'+b.s,add(ankle,Z,-4));
}
define('c-hipflex','Kneeling hip flexor stretch',[155,10],0,({t})=>{
  const x=-4+15*t;
  const p=torso([x,0,6.2+sqrt(42**2-x*x)],-3);
  const [b,l]=p.sides;
  p.anchors={hip:l.h};
  kneel(p,l,[0,-8.5,6.2],[-sqrt(40**2-2.2**2),-8.5,4]);
  stand(p,b,44,11);
  for(const a of p.sides)reach(a,local(p.body,3,a.s*23,-1),[-1,.45*a.s,0]);
  return p;
});
define('c-child',"Child's pose",[25,16],0,({t})=>{
  const y=31,dx=sqrt(42**2-(y-8.5)**2-22**2);
  const z=28.2-5.243*t;
  const p=torso([dx-sqrt(42**2-(y-8.5)**2-(z-6.2)**2),0,z],16+78*t,19+77*t);
  for(const b of p.sides){
    const s=b.s;
    kneel(p,b,[dx,s*y,6.2],[dx-sqrt(40**2-2.2**2-(y-12)**2),12*s,4]);
    const drop=(22.957+48*cos(94*rad)-3.1);
    const wrist=add(b.sh,[40+15*t,4*s,-36*(1-t)-drop*t]);
    brace(p,b,wrist,[0,.6*s,1],1-t);
  }
  return p;
});

// Walk out and back, reversing the same alternating palm placements.
define('w-walkout','Hand walkout',[24,20],0,({frame})=>{
  const f=Math.min(frame,153-frame),fold=smooth(3,27,f),q=Math.max(0,Math.min(1,(f-27)/42));
  const pitch=72*q,off=sole(pitch),x=rollingX(pitch),z=-off[2];
  const end=Math.acos((3.1+sqrt(58**2-4**2)-toeHeight)/130)/rad;
  const angle=end*q+12*fold*(1-q),leg=81.6+.4*fold;
  const hip=add([x,0,z],up(angle),leg);
  const high=57.5+3.46*smooth(.89,1,q);
  const lean=fold*Math.acos((high-hip[2])/48)/rad;
  const p=torso(hip,lean,lean);
  const finish=rollingX(72)+130*sin(end*rad);
  for(const b of p.sides){
    const {s}=b;
    step(p,b,x,8.5*s,pitch);
    if(fold===1)b.knee=add(b.ankle,up(angle),40);
    let pos=60,lift=0;
    for(let i=0;i<4;i++){
      const v=smooth(0,1,q*8-2*i-(s===1?1:0));
      pos+=(finish-60)*v/4;
      if(v>0&&v<1)lift=5*sin(PI*v);
    }
    const w=[p.shoulder[0]+6*(1-fold)+(pos-p.shoulder[0])*fold,s*(21+6*(1-fold)),
      p.shoulder[2]-54.4*(1-fold)+(3.1+lift-high)*fold];
    brace(p,b,w,[-1,.72*s,0],1-fold+lift);
    if(fold<1)open(b,w,up(84*(1-fold)),forward(84*(1-fold)));
  }
  return p;
},[0,27,45,69]);

// A mistake changes only the specified parameters of the shared solver.
// The three holds start in position. Thrusters descend from overhead.
variant('x-pushup',[3,4],{sag:7});
variant('x-floorpress',[0,3],{bend:9});
variant('x-fly',[94,37],{lock:true});
variant('x-pike',[8,6],{drop:19});
variant('x-ohp',[19,5],{lean:-22});
variant('x-lateral',[84,4],{extra:39,shrug:5});
variant('x-ohtri',[6,4],{lean:-14,bend:7});
variant('x-lytri',[10,9],{swing:46});
variant('x-row',[-23,8],{rise:27,bend:-8,nod:26});
variant('x-row1',[-31,12],{bend:-8,nod:24});
variant('x-pullover',[1,4],{bend:9});
variant('x-reardelt',[18,10],{rise:39});
variant('x-curl',[-31,5],{lean:-24});
variant('x-hammer',[9,6],{swing:54});
variant('x-goblet',[8,6],{pitch:42,nod:41,bend:-8,backOnly:true});
variant('x-split',[10,6],{lean:40});
variant('x-lunge',[8,6],{roll:31});
variant('x-hamwalk',[4,4],{end:2});
variant('x-rdl',[4,5],{bend:-8,nod:26});
variant('x-slrdl',[5,5],{bend:-8,nod:26});
variant('x-bridge',[4,4],{rise:32,bend:8,backOnly:true});
variant('x-slbridge',[18,6],{rise:8});
variant('x-calf',[-5,2],{height:17});
variant('x-plank',[3,5],{sag:10});
variant('x-sideplank',[90,6],{rise:20});
variant('x-deadbug',[3,4],{bend:9});
variant('x-revcrunch',[15,9],{swing:true});
variant('x-march',[85,6],{tilt:20});
variant('x-superman',[4,5],{crank:48});
variant('x-thruster',[-20,7],{pitch:43,nod:42,bend:-8});
variant('x-climber',[7,8],{bounce:20});

function frameAt(id,seconds){
  const c=metadata(id);
  if(!c.x)return (seconds*global.CoachFPS%c.n+c.n)%c.n;
  const [out,hold,back,rest,total]=global.CoachClock;
  const t=(seconds%total+total)%total;
  const ease=x=>x<.5?4*x*x*x:1-4*(1-x)**3;
  return (c.n-1)*(t<out?ease(t/out):t<out+hold?1:t<total-rest?1-ease((t-out-hold)/back):0);
}
function comparison(id,f){
  const c=metadata(id),[a,b]=metadata(c.base).phases;
  const u=Math.min(1,Math.max(0,f/(c.n-1)));
  if(['x-sideplank','x-plank'].includes(id))return b;
  if(id==='x-thruster')return b-(b-a)*u;
  if(id==='x-climber')return (a+b)/2+(b-a)*u/2;
  return a+(b-a)*u;
}
function mistake(id,frame,t){
  const options=variants[id],base=clips[id].base;
  const time=timeline(base,comparison(id,frame),false);
  if(id==='x-plank')time.t=t;
  if(id==='x-sideplank')time.t=1-t*(lift-options.rise)/(lift-restingHip);
  const p=solvers[base](time,id==='x-sideplank'?{}:options);
  if(options.bend){
    p.bend=options.bend*t;
    p.backOnly=options.backOnly;
  }
  return p;
}

// Ovals use world positions and anatomical facing normals. The side filter
// applies to every unilateral pose, including marks on the shared shirt.
function annotate(p,id){
  const [F,R,U]=p.body,shirt=[p.supine?'resting':'shirt'];
  const base=clips[id].base;
  if(base==='c-hipflex')p.working=-1;
  if(base==='c-quad')p.working=1;
  for(const b of p.sides){
    const {s,h,knee,sh,elbow}=b;
    const leg=['shorts','thigh'],arm=['upper','sleeve'];
    // The patella still faces forward when the toes point back in kneeling.
    const out=mul(R,s),thigh=axis(h,sub(knee,h),cross(sub(knee,h),R));
    for(const region of clips[id].hot){
      if(p.working&&p.working!==s&&!(base==='climber'&&region!=='quads'))continue;
      const mark=(parts,c,dir,normal,length,width)=>
        p.marks.push({region,parts,c,dir:unit(dir),normal:unit(normal),length,width,s:parts===shirt?0:s,side:s});
      switch(region){
      case 'quads':case 'hams':{
        const sign=region==='quads'?1:-1,n=mul(thigh[0],sign);
        mark(leg,add(mix(h,knee,.56),n,3.1),thigh[2],add(add(n,F,sign*.85),out,.48),14.7,4.35);
        break;
      }
      case 'glutes':mark(leg,add(add(h,F,-4.25),U,-1.95),add(U,F,-.17),mul(F,-1),6.6,5.1);break;
      case 'chest':mark(shirt,local(p.body,8.8,7*s,37),R,F,5.4,4.35);break;
      case 'delts':mark(arm,mix(sh,elbow,.14),sub(elbow,sh),add(out,F,base==='reardelt'?-.8:.3),5,3.9);break;
      case 'triceps':mark(arm,add(mix(sh,elbow,.57),F,-1.4),sub(elbow,sh),add(out,F,-1),8,2.8);break;
      case 'biceps':{
        const n=base.startsWith('row')?X:F;
        mark(arm,add(mix(sh,elbow,.59),n,2),sub(elbow,sh),add(n,out,.55),8,3);break;
      }
      case 'forearms':mark(['gripping'],mix(elbow,b.wrist,.35),sub(b.wrist,elbow),out,7,2.6);break;
      case 'abs':mark(shirt,local(p.body,8,5*s,17),U,add(F,out,.6),9,3.6);break;
      case 'lowback':mark(shirt,local(p.body,-7+(p.bend||0),5*s,20),U,add(out,F,-2),9,3.6);break;
      case 'calves':mark(['shin','calf'],add(mix(knee,b.ankle,.32),X,-2),sub(knee,b.ankle),mul(X,-1),9,3.7);break;
      case 'back':mark(shirt,local(p.body,-6,8*s,31),U,add(out,F,-1.65),12,4.8);break;
      case 'obliques':mark(shirt,local(p.body,3,9*s,19),U,add(out,F,.55),9,4.2);break;
      }
    }
  }
  const b=p.sides.find(v=>v.s===(p.working||1)),other=p.sides.find(v=>v!==b);
  p.points={...b,hip:p.hip,shoulder:p.shoulder,head:p.head[3],
    farknee:other.knee,farheel:add(other.ankle,other.toe,-5),belly:local(p.body,9,0,15),
    weight:p.weights[0]?.c,
    farhand:other.hand,elbowdown:b.elbow,chest:local(p.body,10,0,37),
    upback:local(p.body,-10,0,37),lowback:local(p.body,-9+(p.bend||0),0,20),
    heel:add(b.ankle,b.toe,-5),...p.anchors};
}
function checkPose(p){
  const point=v=>{if(!vec(v))throw Error('Missing or nonfinite point');};
  const basis=m=>{
    for(let i=0;i<4;i++){
      point(m[i]);if(i<3&&abs(len(m[i])-1)>1e-6)throw Error('Invalid basis');
    }
  };
  if(!Number.isFinite(p.bend??0)||!Number.isFinite(p.rackLift??0)||!Number.isFinite(p.shrug??0))throw Error('Invalid back curve');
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
  const p=c.x?mistake(id,frame,time.t):solvers[base](time,{});
  if(override)override(p);
  if(p.weights.length!==(counts[base]||0))
    throw Error('Missing or extra weight');
  annotate(p,id);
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
function topYaw(id){return ['w-circles','lateral','reardelt','ohp'].includes(metadata(id).base)?90:0;}
global.CoachMoves={keys,titles,comparison,frameAt,topYaw,clips,metadata,views,solvers,variants,variant,timeline,pose,goblet,
  setup,torso,stand,support,open,grip,bell};
})(globalThis);
