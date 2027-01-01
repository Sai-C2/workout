const assert=require('node:assert/strict');
require('../moves.js');
const {clips,pose,frameAt}=CoachMoves;
const fps=CoachFPS;
const old={CoachClips,CoachClock,CoachFPS,CoachRig};
require('node:vm').runInNewContext(require('node:child_process').execFileSync('git',['show','927c39b:demo-3d/moves.js'],{encoding:'utf8'}),old);
let count=0,peak=0,keys=0;
const errors=[];
for(const [id,c] of Object.entries(clips)){
 const points=p=>{
  return [p.hip,p.shoulder,p.head[3],...p.sides.flatMap(b=>[b.sh,b.elbow,b.wrist,b.hand,b.h,b.knee,b.ankle,b.toe,b.footUp]),...p.weights.flatMap(w=>[w.c,w.dir])].flat()
 };
 const sample=f=>points(pose(id,frameAt(id,f/fps)));
 for(let i=0;i<c.n;i++){
  const a=points(old.CoachMoves.pose(id,i)),b=points(pose(id,i));
  const diff=Math.max(...a.map((v,k)=>Math.abs(v-b[k])));
  if(diff>1e-4)errors.push([id,i,diff]);
  keys++;
 }
 const marks=new Set();
 if(!c.x)for(let i=0;i<c.n;i++)marks.add(i);
 else {
  const [out,hold,back,rest,total]=CoachClock;
  for(let i=0;i<total*fps;i++)marks.add(i);
  for(const t of [out,out+hold,total-rest,total])marks.add(t*fps);
  for(let i=0;i<c.n;i++){
   const y=i/(c.n-1),t=y<.5?Math.cbrt(y/4):1-Math.cbrt((1-y)/4);
   marks.add(t*out*fps);marks.add((out+hold+(1-t)*back)*fps)
  }
 }
 let worst=0,where;
 for(const f of marks){
  // Centered on the exact key, compare one-sided quadratic estimates
  // of velocity, including the wrapped loop and both ends of holds.
  const h=.0003,[a,b,m,d,e]=[-2,-1,0,1,2].map(k=>sample(f+k*h));
  for(let j=0;j<m.length;j++){
   const jump=Math.abs(a[j]-4*b[j]+6*m[j]-4*d[j]+e[j])*fps/(2*h);
   assert(Number.isFinite(jump));
   if(jump>worst){worst=jump;where=[f,j,b[j],m[j],d[j]]}
  }
  count++
 }
 if(worst>.1)errors.push([id,worst,where]);
 peak=Math.max(peak,worst)
}
console.log(keys,"integer poses,",count,'boundaries, largest velocity mismatch',peak, JSON.stringify(errors));
assert.deepEqual(CoachRig.faults,[]);
assert.equal(errors.length,0);
