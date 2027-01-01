// node demo-3d/look/verify.cjs [id ...]
const assert=require('node:assert/strict');
const {fork,execFileSync}=require('node:child_process');
const {geometry,pieces,ik,faults,X,Y,Z,sub,unit,dot,add,mul,cross,len,rad}=require('../coach.js');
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
  assert.deepEqual(Object.keys(views).sort(),correct,'camera coverage');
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
    pieces(p,(name,[x,y,z,t],key,part,owner)=>{
      for(const pts of parts[name]){
        const v=new Float64Array(pts.length*3);
        const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
        let i=0;
        for(const pt of pts){
          for(let j=0;j<3;j++){
            const q=x[j]*pt[0]+y[j]*pt[1]+z[j]*pt[2]+t[j];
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
    test(p.labels.length===clips[id].tips.t.length,'cue count');
    function contact(part,other,n){
      const a=objects.find(o=>o.name===part);
      const shifted={...a,min:[],max:[],v:a.v.map((x,i)=>x-.01*n[i%3])};
      test(objects.some(o=>o.name===other&&overlap(shifted,o)),part+' off '+other);
    }
    test(objects.some(o=>o.min[2]<.00001),'no floor contact');
    if(id==='superman')test(objects.some(o=>['shirt','shorts'].includes(o.name)&&o.min[2]<.00001),'pelvis floats');
    if(id==='c-child'&&p.contacts.hand1)contact('shorts','sole',Z);
    if(id==='calf'){
      const palm=objects.find(o=>o.name==='mitten');
      test(near(palm.max[0],p.wall),'wall contact');
      test(objects.every(o=>o.max[0]<=p.wall+.00001),'wall penetration');
      test(near(distance(start.sides[1].hand,p.sides[1].hand),0),'wall drift');
    }
    if(id==='bridge')contact('plate','resting',p.body[0]);
    if(id==='c-quad'&&f>=30&&f<=67)contact('fist','shoe',Y);
    if(id==='c-fold')test(objects.some(o=>o.name==='shorts'&&o.min[2]<.01),'seat gap');
    const lock=(k,v)=>{
      if(!locks.has(k))locks.set(k,v);
      test(near(distance(locks.get(k),v),0),'sliding '+k);
    };
    for(const k of locks.keys())if(!(k.split('/')[0] in p.contacts))locks.delete(k);
    for(const [name,point] of Object.entries(p.contacts)){
      test(near(point[2],0),'raised '+name);
      if((id==='calf'||id==='w-walkout')&&name.startsWith('toe')){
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
        if(active('heel')||active('foot')||id==='pushup'){
          for(const v of ['ankle','toe','footUp'])lock(k+s+'/'+v,b[v]);
        }
      }
      for(const k of ['hand','palm'])if(active(k)){
        planted('mitten',s);
        lock(k+s+'/wrist',wrist);lock(k+s+'/hand',hand);
      }
      if(active('instep')){planted('shoe',s);lock('instep'+s+'/ankle',ankle);}
      if(active('knee')){planted(b.kneeling?'kneecap':'thigh',s);lock('knee'+s+'/joint',knee);}
      if(active('elbow')||id==='floorpress'&&(f<=clips[id].phases[0]||f>=clips[id].phases[3]))
        planted(b.palm?'lower':'gripping',s);
      if(id==='pushup'&&f<=13)test(near(sh[0],wrist[0]),'lockout');
      if(id==='pushup')test(near(distance(ankle,sh)**2,130**2+8.5**2),'body line');
      if(id==='floorpress')test(near(dot(unit(sub(hand,elbow)),Z),1),'press wrist stack');
      if(id==='sideplank'&&s===1&&f>=clips[id].phases[1]&&f<=clips[id].phases[2])
        test(near(dot(unit(sub(sh,elbow)),Z),1),'support shoulder stack');
    }
    if('hip' in p.contacts)planted('shorts',p.working);
    if(p.supine){planted('resting');planted('hair');}
    for(const w of p.weights)for(const s of w.owners){
      const b=p.sides.find(v=>v.s===s);
      if(w.cup&&id!=='goblet'){
        const d=sub(b.hand,w.c),h=dot(w.dir,d),r=len(add(d,w.dir,-h));
        if(id==='bridge')test(near(Math.abs(h),17.3001)&&r<=5.6+.00001,'rim grip');
        else test(near(h,-8.2)&&near(r,12.9001),'plate grip');
      }
      if(!w.cup){
        test(near(distance(w.c,b.hand),0),'bell outside hand');
        test(near(dot(sub(b.wrist,b.elbow),w.dir),0),'bent wrist');
      }
    }
    if(p.working)test(!p.marks.some(m=>m.s===-p.working),'supporting arm marked');
    if(id==='row1'){
      const b=p.sides.find(v=>v.s!==p.working);
      const d=unit(sub(b.knee,b.h)),n=unit(add(Z,d,-d[2])),k=3.4/42;
      const plane=add(mul(n,Math.sqrt(1-k*k)),d,k);
      const r=Math.hypot(2.2*dot(plane,b.palm[1]),7*dot(plane,b.palm[2]));
      test(near(dot(sub(b.hand,b.h),plane),9.6+r),'palm off thigh');
    }
  }
  for(;f<clips[id].n;f+=.25)check(pose(id,f));
  const last=pose(id,clips[id].n-.25);
  if(!clips[id].x)for(const k of ['sides','head','body','weights'])assert.deepEqual(last[k],start[k]);
  if(issues.size){console.error(id,[...issues].slice(0,20));process.exitCode=1;}
  else console.log(id,4*f,'samples OK');
}
