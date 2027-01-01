/* ---------- the 3D person: x = forward, y = up, z = the person's right, in cm ---------- */
const V={a:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],s:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],k:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],d:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],x:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l:a=>Math.hypot(a[0],a[1],a[2]),
 n(a){const l=V.l(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},m:(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],ma:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],
 /* part of a at right angles to unit vector u */
 p(a,u){return V.n(V.ma(a,u,-V.d(a,u)))},
 /* turn one direction into another at an even rate */
 t(a,b,k){const c=Math.max(-1,Math.min(1,V.d(a,b))),w=Math.acos(c);if(w<.01)return V.n(V.m(a,b,k));if(w>3.1)return V.n(V.m(a,V.a(b,[.01,.01,.01]),k));const s=Math.sin(w);return V.n(V.a(V.k(a,Math.sin((1-k)*w)/s),V.k(b,Math.sin(k*w)/s)))}};
const RAD=Math.PI/180,UA=29,FA=25,GR=6,TH=42,SH=40,TO=48,smo=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
/* two bones from a to b; the joint bends toward pole */
function ik(a,b,l1,l2,pole){const v=V.s(b,a),D=V.l(v)||1e-6,e=V.k(v,1/D),d=Math.min(l1+l2-.01,Math.max(Math.abs(l1-l2)+.5,D)),u=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-u*u)),j=V.ma(V.ma(a,e,u),V.p(pole,e),h);return{j,end:V.ma(a,e,d),miss:Math.abs(D-d)}}
/* frame for a body angle in degrees (90 = upright): u = toward the head, f = chest side, r = right */
function fr(a,tilt,F){const c=Math.cos(a*RAD),s=Math.sin(a*RAD);let u=[c,s,0],f=F||[s,-c,0],r=V.x(f,u);if(tilt){const k=Math.cos(tilt*RAD),q=Math.sin(tilt*RAD),u2=V.a(V.k(u,k),V.k(r,q));r=V.x(f,u2);u=u2}return{u,f,r}}
const at=(o,F,v)=>[0,1,2].map(i=>o[i]+F.f[i]*v[0]+F.u[i]*v[1]+F.r[i]*v[2]),dirIn=(F,v)=>at([0,0,0],F,v),mir=v=>v&&[v[0],v[1],-v[2]];
/* pose -> joints */
function solve(p){const P0=fr(p.a0??p.a??90,p.t0||0,p.F),P1=fr(p.a1??p.a??90,p.t1??p.t0??0,p.F),sp=[];let q=[0,0,0];for(let i=0;i<=12;i++){const t=i/12;sp.push(q);q=V.ma(q,V.t(P0.u,P1.u,smo(.12,.8,t+1/24)),TO/12)}
 const o=p.top?V.s(p.top,sp[12]):p.hip,J={sp:sp.map(x=>V.a(x,o)),P0,P1,miss:{}},top=J.top=J.sp[12],hip=J.hip=J.sp[0];
 const hd=fr(p.hd??p.a1??p.a??90,p.th??p.t1??p.t0??0,p.F);J.H=hd;J.head=V.ma(V.ma(top,P1.u,3),hd.u,19.5);J.arm={};J.leg={};J.db=[];
 for(const s of['R','L']){const z=s==='R'?1:-1,A=p['A'+s]||(s==='L'&&p.AR&&!p.A?null:p.A),m=(p['A'+s]?v=>v:z>0?v=>v:mir),L=A.loc?A.loc==='p'?[hip,P0]:[top,P1]:null,g=A.m||'fist',flat=g==='flat';
  const h=L?at(L[0],L[1],m(A.h)):m(A.h),pole=L?dirIn(L[1],m(A.p)):m(A.p);let sh=at(top,P1,[0,-1,16.5*z]);
  /* the shoulder blade lifts as the arm goes overhead */
  const el=Math.max(0,V.d(V.n(V.s(h,sh)),P1.u));sh=at(top,P1,[0,-1+4*el+(p.shrug||0),(16.5-2.5*el)*z]);const I=ik(sh,h,UA,flat?FA:FA+GR,pole);J.miss['A'+s]=I.miss;
  const fd=V.n(V.s(I.end,I.j)),wr=V.ma(I.j,fd,FA),ax=A.x?V.n(L?dirIn(L[1],m(A.x)):m(A.x)):V.p(P1.r,fd);
  J.arm[s]={sh,el:I.j,wr,hd:flat?V.n(L?dirIn(L[1],m(A.d||[1,0,0])):m(A.d||[1,0,0])):fd,ax:flat?V.n(m(A.n||[0,1,0])):ax,g:g==='flat'?1:0,o:g==='open'?1:0,po:V.p(pole,V.n(V.s(I.end,sh)))};
  if(A.db)J.db.push({c:V.ma(wr,fd,GR),x:ax})}
 for(const s of['R','L']){const z=s==='R'?1:-1,G=p['G'+s]||p.G,m=p['G'+s]?v=>v:z>0?v=>v:mir,h0=at(hip,P0,[0,0,8.5*z]);let an=m(G.f).slice();const pit=(G.pit||0)*RAD,yw=(G.yaw??8)*RAD*z,air=G.air;
  let fw=[Math.cos(pit)*Math.cos(yw),Math.sin(pit),Math.cos(pit)*Math.sin(yw)],up=[-Math.sin(pit)*Math.cos(yw),Math.cos(pit),-Math.sin(pit)*Math.sin(yw)],toe=fw;
  if(!air&&!G.w&&G.pit<-12){an[1]=2-11*Math.sin(pit)+5*Math.cos(pit);toe=[Math.cos(yw),0,Math.sin(yw)]}
  const pole=m(G.p||[1,0,.14]),I=ik(h0,an,TH,SH,pole);J.miss['G'+s]=I.miss;const sd=V.n(V.s(I.end,I.j)),po=V.p(pole,V.n(V.s(I.end,h0)));
  if(air){const k=(air===1?0:air)*RAD,fr=V.p(V.ma(po,sd,V.l(V.s(I.end,h0))<TH+SH-2?-.0:0),sd);fw=V.a(V.k(fr,Math.cos(k)),V.k(sd,Math.sin(k)));up=V.a(V.k(sd,-Math.cos(k)),V.k(fr,Math.sin(k)));toe=fw}
  J.leg[s]={hp:h0,kn:I.j,an:I.end,fw,up,toe,po}}
 if(p.D){const D=p.D,F=D.loc==='p'?[hip,P0]:[top,P1];if(D.loc)J.db.push({c:at(F[0],F[1],D.c),x:dirIn(F[1],D.x)});else{const w=V.m(V.ma(J.arm.R.wr,V.n(V.s(J.arm.R.wr,J.arm.R.el)),GR),V.ma(J.arm.L.wr,V.n(V.s(J.arm.L.wr,J.arm.L.el)),GR),.5);J.db.push({c:V.a(w,D.c),x:D.x})}}
 return J}
/* in-between poses. Planted hands and feet keep their place; free limbs swing in arcs */
const mixN=(a,b,k)=>typeof a==='number'?a+(b-a)*k:a.map((x,i)=>x+(b[i]-x)*k);
function limb(a,b,k,f){if(a===b)return a;const o={...a};for(const q of['h','f','d','n','p','x','pit','yaw','w'])if(a[q]!=null&&b[q]!=null)o[q]=mixN(a[q],b[q],k);if(a.air||b.air)o.air=(a.air===1?0:a.air||b.air)+((b.air===1?0:b.air||a.air)-(a.air===1?0:a.air||b.air))*k||1;if(f&&a.lift!==0)o.h||(o.f[1]+=(b.lift||0)*Math.sin(Math.PI*k)*(V.l(V.s(a.f,b.f))>6?1:0));return o}
const sides=(p,K)=>({R:p[K+'R']||p[K],L:p[K+'L']||(p[K]&&{...p[K],...Object.fromEntries(['h','f','d','n','p','x','w'].filter(q=>p[K][q]).map(q=>[q,mir(p[K][q])]))})});
function inter(a,b,k,ka=k){if(a===b||k===0&&ka===0)return solve(a);const p={...a};for(const q of['hip','top'])if(a[q]&&b[q])p[q]=mixN(a[q],b[q],k);for(const[q,f]of[['a0','a'],['a1','a'],['t0'],['t1','t0'],['shrug']]){const g=o=>o[q]??o[f]??(f==='a'?90:0);p[q]=g(a)+(g(b)-g(a))*k}
 const hd=o=>o.hd??o.a1??o.a??90;p.hd=hd(a)+(hd(b)-hd(a))*k;const A1=sides(a,'A'),A2=sides(b,'A'),G1=sides(a,'G'),G2=sides(b,'G');for(const s of['R','L']){p['A'+s]=limb(A1[s],A2[s],ka);p['G'+s]=limb(G1[s],G2[s],k,1)}delete p.A;delete p.G;if(a.D&&b.D)p.D={...a.D,c:mixN(a.D.c,b.D.c,k),x:V.n(mixN(a.D.x,b.D.x,k))};
 const J=solve(p),Ja=a.J||(a.J=solve(a)),Jb=b.J||(b.J=solve(b)),V2=(F,v)=>[V.d(v,F.f),V.d(v,F.u),V.d(v,F.r)];
 for(const s of['R','L']){const x=A1[s],y=A2[s];if(x.m!=='flat'&&!x.fix&&x!==y){const m=Ja.arm[s],n=Jb.arm[s],c=J.arm[s],T=(u,v,via)=>{u=V2(Ja.P1,V.n(u));v=V2(Jb.P1,V.n(v));return dirIn(J.P1,via?V.t(V.t(u,via,ka),V.t(via,v,ka),ka):V.t(u,v,ka))},W=b.via||a.via,z=s==='R'?1:-1,w=W&&W.map(v=>V.n([v[0],v[1],v[2]*z]));
   c.sh=V.a(J.top,dirIn(J.P1,V.m(V2(Ja.P1,V.s(m.sh,Ja.top)),V2(Jb.P1,V.s(n.sh,Jb.top)),ka)));c.el=V.ma(c.sh,T(V.s(m.el,m.sh),V.s(n.el,n.sh),w&&w[0]),UA);const fd=T(V.s(m.wr,m.el),V.s(n.wr,n.el),w&&w[1]);c.wr=V.ma(c.el,fd,FA);c.hd=fd;const ax=V.t(m.ax,n.ax,ka);c.ax=ax;c.po=T(m.po,n.po)}}
  for(const s of['R','L']){const x=G1[s],y=G2[s];if(x.free&&x!==y){const m=Ja.leg[s],n=Jb.leg[s],c=J.leg[s],T=(u,v)=>V.t(V.n(u),V.n(v),k);c.kn=V.ma(c.hp,T(V.s(m.kn,m.hp),V.s(n.kn,n.hp)),TH);c.an=V.ma(c.kn,T(V.s(m.an,m.kn),V.s(n.an,n.kn)),SH);c.po=V.p(T(m.po,n.po),V.n(V.s(c.an,c.hp)));c.fw=T(m.fw,n.fw);c.up=V.p(T(m.up,n.up),c.fw);c.toe=c.fw}}
 let i=0;for(const s of['R','L'])if((p['A'+s]||p.A).db){const c=J.arm[s];J.db[i].c=V.ma(c.wr,c.hd,GR);J.db[i++].x=c.ax}
 if(p.D&&!p.D.loc)J.db[i].c=V.a(V.m(V.ma(J.arm.R.wr,J.arm.R.hd,GR),V.ma(J.arm.L.wr,J.arm.L.hd,GR),.5),p.D.c);return J}
