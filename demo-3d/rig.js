// Centimetres. Forward X, person's right Y, vertical Z.
(function (global) {
'use strict';
const {sin,cos,sqrt,PI,hypot,min,max}=Math, rad=PI/180;
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], zero=[0,0,0];
const add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k);
const mul=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const unit=a=>mul(a,1/(hypot(...a)||1));
const mix=(a,b,t)=>add(mul(a,1-t),b,t);
function smooth(a,b,x) {
  const t=min(1,max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
const up=a=>[sin(a*rad),0,cos(a*rad)];
const forward=a=>[cos(a*rad),0,-sin(a*rad)];
const at=(o,a,x,y,z)=>add(add(add(o,forward(a),x),Y,y),up(a),z);
const fixed=(o,a=0)=>[forward(a),Y,up(a),o];
const sub=(a,b)=>add(a,b,-1), len=a=>hypot(...a);
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const local=([f,r,u,o],x=0,y=0,z=0)=>add(add(add(o,f,x),r,y),u,z);
const faults=[];
function fault(reason){
  if(faults.length<50)faults.push(String(reason));
}
function axis(o,d,ref=X) {
  if(!vec(o)||!vec(d)||!vec(ref)||len(d)<1e-8){
    fault('Invalid axis');return fixed(vec(o)?o:zero);
  }
  const z=unit(d);
  if(len(cross(z,ref))<1e-6)ref=Math.abs(z[0])<.8?X:Y;
  const y=unit(cross(z,ref));
  return [cross(y,z),y,z,o];
}
// Clamp only for preview. The verifier rejects any recorded repair.
function ik(a,b,u,v,pole) {
  if(!vec(a)||!vec(b)||!vec(pole)||![u,v].every(n=>Number.isFinite(n)&&n>0)){
    fault('Missing or invalid IK input');return vec(a)?a.slice():zero.slice();
  }
  const d=sub(b,a),distance=len(d);
  if(!Number.isFinite(distance)){fault('Invalid IK distance');return a.slice();}
  const l=max(1e-8,Math.abs(u-v),min(u+v,distance));
  if(Math.abs(distance-l)>1e-7||distance<1e-8)fault('Unreachable '+distance+' for '+u+' + '+v);
  const n=distance>1e-8?unit(d):X;
  const x=min(u,max(-u,(u*u-v*v+l*l)/(2*l)));
  const p=add(pole,n,-dot(pole,n));
  const result=add(add(a,n,x),len(p)>1e-7?unit(p):axis(a,n)[0],sqrt(max(0,u*u-x*x)));
  if(!vec(result)){fault('Invalid IK result');return a.slice();}
  return result;
}
const chest=11.6,plate=8.6,fist=4.3,fillet=1.1;
global.CoachRig={X,Y,Z,zero,add,sub,mul,len,dot,cross,unit,mix,smooth,up,forward,at,fixed,
  local,vec,fault,faults,axis,ik,chest,plate,fist,fillet,rad};
})(globalThis);
