// Offline geometry checks on the actual indexed WebGL meshes.
const assert=require('node:assert/strict');
const {geometry,goblet,add,dot,up,forward,unit,mul,fist,plate,fillet}=require('../coach.js');
const {xyz,indices,meshes}=geometry();
function mesh(name){
  const [offset,n]=meshes[name];
  return Array.from(new Set(indices.subarray(offset/2,offset/2+n)),
    i=>Array.from(xyz.subarray(3*i,3*i+3)));
}
const length=v=>Math.hypot(...v);
const sub=(a,b)=>add(a,b,-1);
const shirt=mesh('shirt'),rim=mesh('plate'),sole=mesh('sole');
const toes=goblet(0).sides;
let minClear=Infinity,largestGap=0,gripError=0;
const shirtFront=Math.max(...shirt.map(p=>p[0]));
const rimX=Math.min(...rim.map(p=>p[0]));
const rimAtContact=rim.filter(p=>p[0]===rimX);
const shirtZ=shirt.filter(p=>p[0]===shirtFront).map(p=>p[2]);
const low=Math.min(...shirtZ),high=Math.max(...shirtZ);
assert(shirt.filter(p=>Math.abs(p[1])<1e-5&&p[0]>0&&p[2]>=low&&p[2]<=high)
  .every(p=>p[0]===shirtFront));
const lowerZ=Math.min(...rim.map(p=>p[2]));
for(let i=0;i<74*4;i++){
  const {hip,lean,weight,sides}=goblet(i/4);
  // In the rotating torso frame the front meridian is straight. Both
  // plate support planes must coincide with it, with overlapping Z spans.
  function local(point){
    const d=sub(point,hip);
    return [dot(d,forward(lean)),d[1],dot(d,up(lean))];
  }
  const w=local(weight);
  for(const sign of [-1,1]){
    const separation=w[0]+rimX-shirtFront;
    assert(Math.abs(separation)<1e-5&&Math.abs(w[1])<1e-6);
    const z=rimAtContact.map(p=>w[2]+sign*p[2]);
    assert(Math.min(high,Math.max(...z))-Math.max(low,Math.min(...z))>.5);
    largestGap=Math.max(largestGap,Math.abs(separation));
  }
  for(const [j,b] of sides.entries()){
    assert.deepEqual(b.ankle,toes[j].ankle);
    assert.deepEqual(b.toe,toes[j].toe);
    assert.equal(b.ankle[2]+Math.min(...sole.map(p=>p[2])),0);
    const shin=sub(b.knee,b.ankle);
    assert(Math.abs(dot(shin,b.lateral))<1e-6&&dot(shin,b.toe)>=0);
    for(const [a,c,n] of [[b.knee,b.h,42],[b.knee,b.ankle,40],[b.sh,b.elbow,29],[b.hand,b.elbow,32]])
      assert(Math.abs(length(sub(a,c))-n)<1e-6);
    const hand=local(b.hand),elbow=local(b.elbow),wrist=local(b.wrist);
    const r=Math.hypot(hand[0]-w[0],hand[1]);
    const gap=Math.hypot(r-plate+fillet,w[2]+lowerZ+fillet-hand[2])-fillet-fist;
    assert(Math.abs(gap)<1e-5);
    gripError=Math.max(gripError,Math.abs(gap));
    const axis=unit(sub(wrist,elbow));
    const end=add(elbow,axis,29);
    assert(length(sub(hand,end))<3.1+fist);
    for(const p of shirt){
      const t=Math.min(29,Math.max(0,dot(sub(p,elbow),axis)));
      const clearance=length(sub(p,add(elbow,axis,t)))-(4.6-1.5*t/29);
      minClear=Math.min(minClear,clearance,length(sub(hand,p))-fist);
    }
  }
}
console.log({samples:296,largestGap,gripError,minClear});
assert(minClear>0,'Hand or forearm intersects chest');

