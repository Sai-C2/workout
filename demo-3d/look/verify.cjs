// node demo-3d/look/verify.cjs [id ...]
const assert=require('node:assert/strict');
const {fork,execFileSync}=require('node:child_process');
const {camera,smooth,geometry,pieces,ik,faults,X,Y,Z,sub,unit,dot,add,mul,cross,len,rad}=require('../coach.js');
const {pose,clips,views}=CoachMoves;
const ids=process.argv.slice(2);
if(!process.env.COACH_WORKER){
  execFileSync(process.execPath,[require.resolve('../extract.cjs'),'--check'],{stdio:'inherit'});
  execFileSync(process.execPath,[require.resolve('./check.cjs')],{stdio:'inherit'});
  assert.equal(Object.keys(clips).length,71);
  for(const id in clips)CoachMoves.metadata(id);
  const correct=Object.keys(clips).filter(id=>!id.startsWith('x-')).sort();
  assert.equal(correct.length,40);
  assert.deepEqual(Object.keys(CoachMoves.solvers).sort(),correct,'solver coverage');
  assert.deepEqual(Object.keys(views).sort(),Object.keys(clips).sort(),'camera coverage');
  assert.deepEqual(Object.keys(CoachMoves.variants).sort(),Object.keys(clips).filter(k=>clips[k].x).sort(),'mistake coverage');
  for(const id of correct)assert.equal(typeof CoachMoves.solvers[id],'function',id);
  assert.deepEqual(faults,[]);
  for(const test of [()=>ik(X,Y,1,10,Z),()=>ik(),()=>ik(X,[NaN,1,2],1,1,Z),
    ()=>pose('floorpress',0,p=>p.weights.pop()),()=>pose('row1',NaN),()=>pose('rdl',0,p=>delete p.sides[0].knee),
    ()=>pose('pushup',0,p=>p.head[0][0]=NaN)]){
    const result=test();
    assert(result&&faults.length,'silent repair');faults.length=0;
  }
  const queue=ids.length?ids:Object.keys(views);
  function next(){
    if(!queue.length)return;
    const child=fork(__filename,[queue.shift()],{env:{...process.env,COACH_WORKER:'1'}});
    child.on('exit',code=>{if(code!==0)process.exitCode=1;next();});
  }
  next();next();next();
}else verify(ids[0]);

// Convex support mapping on the rendered vertices. Split the shirt at the
// waist so the hull doesn't bridge the hollow in the small of the back.
function extreme(o,d){
  const v=o.v;
  let best=-Infinity,k=0;
  for(let i=0;i<v.length;i+=3){
    const n=v[i]*d[0]+v[i+1]*d[1]+v[i+2]*d[2];
    if(n>best){best=n;k=i;}
  }
  return [v[k],v[k+1],v[k+2]];
}
function overlap(a,b){
  for(let i=0;i<3;i++)if(a.max[i]<=b.min[i]||b.max[i]<=a.min[i])return false;
  const support=d=>sub(extreme(a,d),extreme(b,mul(d,-1)));
  let s=[support(X)],d=mul(s[0],-1);
  for(let i=0;i<64;i++){
    const p=support(d);
    if(dot(p,d)<.001*len(d))return false;
    // Reduce to the nearest Voronoi region of the enlarged simplex.
    const simplex=[p,...s];
    let best=Infinity;
    function consider(v,pts){
      const e=dot(v,v);
      if(e<best){best=e;s=pts;d=mul(v,-1);}
    }
    let inside=simplex.length===4;
    for(let j=0;j<simplex.length;j++){
      const q=simplex[j];
      consider(q,[q]);
      for(let k=j+1;k<simplex.length;k++){
        const r=simplex[k],u=sub(r,q),t=-dot(q,u)/dot(u,u);
        if(t>0&&t<1)consider(add(q,u,t),[q,r]);
        for(let l=k+1;l<simplex.length;l++){
          const h=simplex[l],v=sub(h,q),n=cross(u,v),nn=dot(n,n);
          if(nn<1e-20){inside=false;continue;}
          if(inside&&dot(n,sub(simplex[6-j-k-l],q))*dot(n,q)>0)inside=false;
          const a=-dot(cross(q,v),n)/nn,b=-dot(cross(u,q),n)/nn;
          if(a>=0&&b>=0&&a+b<=1)consider(mul(n,dot(n,q)/nn),[q,r,h]);
        }
      }
    }
    if(inside||best<1e-18)return true;
  }
  throw Error('Unresolved collision '+a.name+' '+b.name);
}
function verify(id){
  const {base,x:bad}=clips[id];
  const {xyz,indices,meshes}=geometry(),parts={};
  for(const [key,[offset,count]] of Object.entries(meshes)){
    const pts=Array.from(new Set(indices.subarray(offset/2,offset/2+count)),
      i=>Array.from(xyz.subarray(3*i,3*i+3)));
    parts[key]=[pts];
    // Attached roots blend into the torso. Check the distal sections
    // separately, including across the two legs.
    const cut={thigh:19,shorts:19,upper:12,sleeve:12}[key];
    if(cut){
      const body=pts.filter(p=>p[2]<=cut),end=pts.filter(p=>p[2]>cut);
      const z0=Math.max(...body.map(v=>v[2])),z1=Math.min(...end.map(v=>v[2]));
      const a=body.filter(v=>v[2]===z0),b=end.filter(v=>v[2]===z1);
      const ring=a.map(([x,y],i)=>{
        const t=(cut-z0)/(z1-z0);
        return [x+t*(b[i][0]-x),y+t*(b[i][1]-y),cut];
      });
      parts[key]=[body.concat(ring),ring.concat(end)];
    }
    if(['shirt','resting'].includes(key))parts[key]=[pts.filter(p=>p[2]<=16.81),
      pts.filter(p=>p[2]>=16.79&&p[2]<=36.5),pts.filter(p=>p[2]>=36.5&&p[2]<=42.81),
      pts.filter(p=>p[2]>=42.79)];
  }
  const issues=new Map();
  let f=0;
  function test(ok,msg){
    if(!ok&&!issues.has(msg))issues.set(msg,f);
  }
  const near=(x,y)=>Math.abs(x-y)<1e-5;
  const distance=(a,b)=>len(sub(a,b));
  const angle=(a,b,c)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(a,b)),unit(sub(c,b))))))/rad;
  const start=pose(id,0);
  const cameras=[.64,1.75].map(r=>camera(id,r,...views[id]));
  const coverage=cameras.map(()=>[Infinity,-Infinity,Infinity,-Infinity]);
  const groups={shirt:'body',resting:'body',waist:'body',neck:'head',skull:'head',hair:'head',nose:'head',ear:'head',
    kneecap:'leg',thigh:'leg',shorts:'leg',shin:'shin',calf:'shin',shoe:'foot',sole:'foot',
    sleeve:'arm',upper:'arm',gripping:'forearm',lower:'forearm',mitten:'hand',fist:'hand',plate:'bell',rim:'bell',shaft:'bell'};
  function adjacent(a,b){
    const A=a.group,B=b.group;
    if(A==='bell'||B==='bell'){
      const [d,o]=A==='bell'?[a,b]:[b,a];
      if(o.group==='bell')return d.owner===o.owner;
      return d.name==='shaft'&&o.group==='hand'&&d.owner.owners.includes(o.s);
    }
    if(A===B&&(a.s===b.s||A==='leg'&&a.root&&b.root))return true;
    const pair=(x,y)=>(A===x&&B===y)||(A===y&&B===x);
    if(pair('body','leg')&&(a.root||b.root)||pair('body','head')||pair('body','arm')&&(a.root||b.root)||pair('head','arm')&&(a.name==='neck'||b.name==='neck'))return true;
    return a.s===b.s&&(pair('leg','shin')||pair('shin','foot')||pair('arm','forearm')||pair('forearm','hand'));
  }
  function meshesAt(p){
    const objects=[];
    pieces(p,(name,[x,y,z,t],key,part,owner,patch)=>{
      if(patch){
        groups[name]=name.startsWith('knee')?'leg':'arm';
        parts[name]=[Array.from({length:patch.length/3},(_,i)=>patch.subarray(i*3,i*3+3))];
      }
      for(const pts of parts[name]){
        const v=new Float64Array(pts.length*3);
        const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
        let i=0;
        for(const pt of pts){
          const u=Math.max(0,Math.min(1,(pt[2]-6)/(p.supine?30.5:40)));
          const bow=4*u*(1-u),front=smooth(-9,4,pt[0]);
          const dx=part===1&&p.bend?p.bend*bow*(1-(p.backOnly?1:.28)*front)
            +(p.rackLift||0)*front*Math.min(1,bow/.24):0;
          const dz=part===1&&p.shrug?p.shrug*smooth(34,46,pt[2])*smooth(5,17,Math.abs(pt[1])):0;
          for(let j=0;j<3;j++){
            const q=x[j]*(pt[0]+dx)+y[j]*pt[1]+z[j]*(pt[2]+dz)+t[j];
            v[i++]=q;
            if(q<min[j])min[j]=q;
            if(q>max[j])max[j]=q;
          }
        }
        test(min[2]>=-.00001,'floor '+name+' '+min[2].toFixed(2));
        const root=['thigh','shorts','upper','sleeve'].includes(name)&&pts===parts[name][0];
        const o={name,min,max,v,owner,root,group:groups[name],s:owner?.s};
        for(const b of objects){
          // Shared tangent plane on the chest - also checked analytically in check.cjs.
          if(owner?.cup&&name==='plate'&&b.group==='body'){
            const n=p.body[0];
            if(dot(n,sub(extreme(o,mul(n,-1)),extreme(b,n)))>=-1e-5)continue;
          }
          if(!adjacent(o,b)&&overlap(o,b))test(false,'collision '+name+(o.s||'')+' '+b.name+(b.s||''));
        }
        objects.push(o);
      }
    });
    return objects;
  }
  // Each new support interval locks its own anchor. A swing releases it,
  // so walking, changing hands and kneeling need no special timeline.
  const locks=new Map();
  function check(p){
    test(faults.length===0,'repair '+faults[0]);
    const objects=meshesAt(p);
    if(f%1===0)for(const [i,{cw,ch,project,right,vertical}] of cameras.entries()){
      const box=coverage[i];
      for(const o of objects)for(const [j,d,k] of [[0,right,cw],[1,vertical,ch]]){
        const lo=project(extreme(o,mul(d,-1)))[j]/k,hi=project(extreme(o,d))[j]/k;
        box[2*j]=Math.min(lo,box[2*j]);box[2*j+1]=Math.max(hi,box[2*j+1]);
        test(lo>-.5&&hi<.5,'default crop '+o.name);
      }
    }
    test(p.labels.length===(bad?1:clips[base].tips.t.length),'cue count');
    function contact(part,other,n){
      const a=objects.find(o=>o.name===part);
      const shifted={...a,min:[],max:[],v:a.v.map((x,i)=>x-.01*n[i%3])};
      test(objects.some(o=>o.name===other&&overlap(shifted,o)),part+' off '+other);
    }
    if(bad){
      const [l]=p.labels;
      test(l.text===clips[base].tips.bad[0]&&l.key===clips[base].tips.bad[1],'wrong marker');
      if(base==='climber')for(const b of p.sides)test(near(distance(b.sh,b.wrist),58),'bent climber arm');
    }
    test(objects.some(o=>o.min[2]<.00001),'no floor contact');
    if(base==='superman')test(objects.some(o=>['shirt','shorts'].includes(o.name)&&o.min[2]<.00001),'pelvis floats');
    if(base==='c-child'&&p.contacts.hand1)contact('shorts','sole',Z);
    if(base==='calf'){
      const palm=objects.find(o=>o.name==='mitten');
      test(near(palm.max[0],p.wall),'wall contact');
      test(objects.every(o=>o.max[0]<=p.wall+.00001),'wall penetration');
      test(near(distance(start.sides[1].hand,p.sides[1].hand),0),'wall drift');
    }
    if(base==='goblet'){
      contact('plate','shirt',p.body[0]);
      for(const b of p.sides){
        const w=p.weights[0],d=sub(b.hand,w.c),h=dot(w.dir,d);
        test(h>0&&near(distance(b.hand,w.c),distance(start.sides[0].hand,start.weights[0].c)),'goblet grip');
      }
    }
    if(base==='bridge')contact('plate','resting',p.body[0]);
    if(base==='c-quad'&&f>=30&&f<=67)contact('fist','shoe',Y);
    if(base==='c-fold')test(objects.some(o=>o.name==='shorts'&&o.min[2]<.01),'seat gap');
    const lock=(k,v)=>{
      if(!locks.has(k))locks.set(k,v);
      test(near(distance(locks.get(k),v),0),'sliding '+k);
    };
    for(const k of locks.keys())if(!(k.split('/')[0] in p.contacts))locks.delete(k);
    for(const [name,point] of Object.entries(p.contacts)){
      test(near(point[2],0),'raised '+name);
      if((base==='calf'||base==='w-walkout'||id==='x-lunge'&&name==='toe1')&&name.startsWith('toe')){
        // Lock the unrolled arc coordinate, and independently check the
        // material point on the actual shoe that is touching the ground.
        const b=p.sides.find(v=>name==='toe'+v.s);
        const rim=[[16.5,-7],[17.1,-6.8],[17.33,-6.37]];
        let arc=0,found=false;
        for(const [i,[x,z]] of rim.entries()){
          if(i)arc+=Math.hypot(x-rim[i-1][0],z-rim[i-1][1]);
          if(near(distance(point,add(add(b.ankle,b.toe,x),b.footUp,z)),0)){
            lock(name,add(point,X,-arc));found=true;break;
          }
        }
        test(found,'invalid toe pivot');
      }else lock(name,point);
    }
    test(near(distance(p.hip,p.shoulder),48),'spine length');
    test(near(distance(p.sides[0].h,p.sides[1].h),17),'pelvis width');
    test(near(distance(p.sides[0].sh,p.sides[1].sh),34),'shoulder width');
    test(dot(p.body[2],p.head[2])>=Math.cos(55*rad),'neck angle');
    const planted=(name,s)=>test(objects.some(o=>o.name===name&&o.s===s&&near(o.min[2],0)),'missing support '+name);
    for(const b of p.sides){
      const {sh,h,elbow,hand,knee,wrist,ankle,s}=b;
      const sleeve=objects.find(o=>o.name==='sleeve'&&o.s===s&&o.root);
      test(objects.some(o=>o.group==='body'&&overlap(o,sleeve)),'detached sleeve');
      for(const [a,c,d,label] of [[sh,elbow,29,'upper'],[elbow,wrist,29,'forearm'],[h,knee,42,'thigh'],[knee,ankle,40,'shin']])
        test(near(distance(a,c),d),'length '+label);
      test(angle(sh,elbow,wrist)>=25,'elbow flexion');
      test(angle(h,knee,ankle)>=25,'knee flexion');
      test(angle(knee,h,p.shoulder)>=35,'hip flexion');
      test(angle(knee,ankle,add(ankle,b.toe))>=40,'ankle flexion');
      if(!b.palm)test(near(distance(elbow,hand),32),'grip reach');
      const active=key=>key+s in p.contacts;
      for(const k of ['toe','heel','foot'])if(active(k)){
        planted('sole',s);
        if(active('heel')||active('foot')||base==='pushup'){
          for(const v of ['ankle','toe','footUp'])lock(k+s+'/'+v,b[v]);
        }
      }
      for(const k of ['hand','palm'])if(active(k)){
        planted('mitten',s);
        lock(k+s+'/wrist',wrist);lock(k+s+'/hand',hand);
      }
      if(active('instep')){planted('shoe',s);lock('instep'+s+'/ankle',ankle);}
      if(active('knee')){planted(b.kneeling?'kneecap':'thigh',s);lock('knee'+s+'/joint',knee);}
      if(active('elbow')||base==='floorpress'&&(f<=clips[id].phases[0]||f>=clips[id].phases[3]))
        planted(b.palm?'lower':'gripping',s);
      if(base==='pushup'&&f<=clips[id].phases[0])test(near(sh[0],wrist[0]),'lockout');
      // Only x-pushup intentionally breaks the shoulder-hip-ankle line.
      if(base==='pushup'&&(id!=='x-pushup'||!f))test(near(distance(ankle,sh)**2,130**2+8.5**2),'body line');
      if(base==='floorpress')test(near(dot(unit(sub(hand,elbow)),Z),1),'press wrist stack');
      // x-sideplank drops from the stacked position with elbow and feet fixed.
      if(base==='sideplank'&&s===1&&(bad?!f:f>=clips[id].phases[1]&&f<=clips[id].phases[2]))
        test(near(dot(unit(sub(sh,elbow)),Z),1),'support shoulder stack');
    }
    if('hip' in p.contacts)planted('shorts',p.working);
    if(p.supine){planted('resting');planted('hair');}
    for(const w of p.weights)for(const s of w.owners){
      const b=p.sides.find(v=>v.s===s);
      if(w.cup&&base!=='goblet'){
        const d=sub(b.hand,w.c),h=dot(w.dir,d),r=len(add(d,w.dir,-h));
        if(base==='bridge')test(near(Math.abs(h),17.3001)&&r<=5.6+.00001,'rim grip');
        else test(near(h,-8.2)&&near(r,12.9001),'plate grip');
      }
      if(!w.cup){
        test(near(distance(w.c,b.hand),0),'bell outside hand');
        test(near(dot(sub(b.wrist,b.elbow),w.dir),0),'bent wrist');
      }
    }
    const hot=[...new Set(p.marks.map(m=>m.region))].sort();
    test(JSON.stringify(hot)===JSON.stringify(clips[id].hot),'wrong orange regions');
    for(const region of clips[id].hot){
      const sides=p.working&&(base!=='climber'||region==='quads')?[p.working]:[1,-1];
      const marks=p.marks.filter(m=>m.region===region);
      test(marks.length===sides.length&&sides.every(s=>marks.some(m=>m.side===s)),'wrong side '+region);
      if(region==='quads'||region==='hams')for(const m of marks){
        const b=p.sides.find(b=>b.s===m.side);
        const front=unit(cross(sub(b.knee,b.h),p.body[1]));
        test((region==='quads'?1:-1)*dot(sub(m.c,b.h),front)>3,'wrong thigh surface');
      }
    }
    for(const m of p.marks){
      test(objects.some(o=>m.parts.includes(o.name)&&(!m.s||o.s===m.s)),'missing surface '+m.region);
    }
    if(base==='rdl')for(const w of p.weights){
      // Exact mesh contact within 1 mm. A separate unshifted test above rejects penetration.
      const bottom=f>=clips[id].phases[1]&&(bad||f<=clips[id].phases[2]);
      const leg=objects.filter(o=>o.s===w.owners[0]&&(o.name==='shin'||!bottom&&o.group==='leg'));
      test(objects.some(o=>o.owner===w&&o.name==='plate'&&leg.some(l=>overlap(l,
        {...o,min:[],max:[],v:o.v.map((x,i)=>i%3?x:x-.1)}))),'weight off leg');
    }
    if(['curl','hammer'].includes(base))for(const b of p.sides){
      test(Math.abs(b.elbow[1]-b.sh[1])<5,'flared elbow');
      if(!f)test(angle(add(b.sh,Z),b.sh,b.hand)>165,'wide start');
    }
    if(base==='row1'){
      const b=p.sides.find(v=>v.s!==p.working);
      const d=unit(sub(b.knee,b.h)),n=unit(add(Z,d,-d[2])),k=3.4/42;
      const plane=add(mul(n,Math.sqrt(1-k*k)),d,k);
      const r=Math.hypot(2.2*dot(plane,b.palm[1]),7*dot(plane,b.palm[2]));
      test(near(dot(sub(b.hand,b.h),plane),9.6+r),'palm off thigh');
    }
  }
  for(;f<clips[id].n;f+=.25)check(pose(id,f));
  const fills=coverage.map(([a,b,c,d])=>Math.max(b-a,d-c));
  test(Math.min(...fills)>.75,'default too small '+fills);
  if(base==='sideplank'){
    const {cw,project}=camera(id,1.75,CoachMoves.topYaw(id),90);
    const p=pose(id,clips[id].i),a=project(p.sides[0].ankle),b=project(p.head[3]);
    test(Math.abs(a[0]-b[0])>.76*cw&&Math.abs(a[1]-b[1])<1e-5,'top orientation');
  }
  if(bad){
    const {frameAt,comparison}=CoachMoves;
    const [out,hold,back,rest,total]=CoachClock;
    test(near(out+hold+back+rest,total),'duration');
    const end=clips[id].n-1;
    for(const [s,u] of [[0,0],[out/2,.5],[out,1],[out+hold,1],[out+hold+back/2,.5],[total-rest,0],[total,0]])
      test(near(frameAt(id,s),u*end),'mistake clock');
    const p=pose(id,end),normal=pose(base,comparison(id,end));
    const [b]=p.sides,[g]=normal.sides;
    const rise=p.shoulder[2]-normal.shoulder[2];
    const delta=p.hip[2]-normal.hip[2];
    const lean=p.lean-normal.lean;
    // Only the intended deviation may distinguish the fault. In particular
    // a change in colouring or camera alone cannot satisfy any of these.
    const expected={
      pushup:delta<-8, floorpress:p.bend>7, fly:angle(b.sh,b.elbow,b.wrist)>179,
      pike:delta<-18,ohp:lean<-17,lateral:b.sh[2]-g.sh[2]>4&&b.hand[2]>p.head[3][2],
      ohtri:p.bend>5,lytri:b.elbow[0]-g.elbow[0]>17,
      row:p.bend<-6&&rise>14,row1:p.bend<-6,pullover:p.bend>7,reardelt:rise>18,
      curl:lean<-18,hammer:b.elbow[0]-g.elbow[0]>18,
      goblet:p.bend<-6&&lean>15,split:lean>32,
      lunge:b.knee[0]-g.knee[0]>11&&b.ankle[2]-g.ankle[2]>6,
      hamwalk:delta<-7,rdl:p.bend<-6,slrdl:p.bend<-6,
      bridge:p.bend>6,slbridge:delta<-9,calf:delta<-3&&p.hip[2]>start.hip[2]+3,
      plank:delta<-11,sideplank:delta<-12,deadbug:p.bend>7,
      revcrunch:near(p.hip[2],start.hip[2])&&b.ankle[2]>g.ankle[2]+10,
      march:p.shoulder[1]<-13,superman:p.gaze<normal.gaze-40,
      thruster:p.bend<-6&&lean>18,climber:delta>20
    };
    test(expected[base],'missing intended fault');
    for(const k of ['sides','head','body','weights'])assert.deepEqual(pose(id,frameAt(id,total))[k],start[k]);
  }
  const last=pose(id,clips[id].n-.25);
  if(!clips[id].x)for(const k of ['sides','head','body','weights'])assert.deepEqual(last[k],start[k]);
  if(issues.size){console.error(id,[...issues].slice(0,20));process.exitCode=1;}
  else console.log(id,4*f,'samples OK');
}
