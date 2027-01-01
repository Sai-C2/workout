/* Flat-colour WebGL 1 exercise renderer. See rig.js and moves.js for inputs. */
(function(global){
'use strict';
if(typeof module!=='undefined')require('./moves.js');
const {sin,cos,sqrt,PI,hypot,min,max,abs}=Math;
const {X,Y,Z,zero,add,sub,len,dot,cross,mul,unit,mix,smooth,axis,fixed,local,vec,fault,
  chest,plate,fist,fillet,rad}=global.CoachRig;
const {pose,views,metadata,goblet}=global.CoachMoves;
const colors={
  skin:['D9B79A','B8937A'], neck:['B8937A'], hair:['2A2320'],
  shirt:['2B4162','1D2E48'], shorts:['16263F','0F1B2E'],
  shoe:['F4F6F8','C9D1DA'], sole:['5B6B7F'], hot:['F2542D','C23C1A'],
  iron:['2B2F36'], rim:['474D57'], steel:['A9B2BD']
};
for(const k in colors) colors[k]=colors[k].map(h=>h.match(/../g).map(q=>parseInt(q,16)/255));

// Fill the inside bend with a tangent quadratic fillet between the
// two tapered shafts. Work in a plane perpendicular to the hinge axis.
// Each section narrows into the existing surfaces at both ends.
const steps=16,patchSize=(steps+1)**2;
function bendPatch(a,o,b,knee){
  const u=unit(sub(a,o)),v=unit(sub(b,o)),across=sub(u,v),inside=add(u,v);
  const s=len(across)/2,c=len(inside)/2;
  if(c<.06||s<.21)return;
  const x=unit(across),y=unit(inside),normal=cross(x,y);
  const radius=knee?6:4.58,vertices=new Float32Array(patchSize*3);
  let i=0;
  for(let j=0;j<=steps;j++){
    const f=2*j/steps-1,z=f*.87*radius,d=sqrt(1-(z/radius)**2);
    const depth=radius*c/s;
    const A=knee?.081:.021,B=knee?-.06:-.036;
    const calf=knee?1.34*smooth(0,14,depth)*smooth(28,14,depth):0;
    const l=s-A*c/d,r=s-B*c/d;
    const ha=(radius*d+(knee?.22:.02)/d)/l,hb=(radius*d+.02/d+calf*d)/r;
    const ma=(c+A*s/d)/l,mb=(c+B*s/d)/r;
    const mid=(hb-ha)/max(.05,ma+mb),h=ha+ma*mid;
    const span=min(radius*.85,2.3/max(.05,ma+mb))*(1-f*f);
    for(let k=0;k<=steps;k++){
      const t=2*k/steps-1;
      const dx=mid+t*span,dy=h+span*(ma*(1+t)**2+mb*(1-t)**2)/4
        -.36*(t**4+f**4)-max(0,.12-c)*3;
      for(let q=0;q<3;q++)vertices[i++]=o[q]+dx*x[q]+dy*y[q]+z*normal[q];
    }
  }
  return vertices;
}

// Static indexed surfaces. Rings are perpendicular to the local Z axis.
function geometry() {
  const xyz=[],indices=[],meshes={};
  // Clamped cubic B-spline profiles. The control polygon bounds the
  // surface, including the tangent planes for the chest and the floor.
  function curve(points,step=1.7){
    const p=[points[0],points[0],...points,points.at(-1),points.at(-1)];
    const rings=[p[0]];
    for(let i=1;i<p.length-2;i++){
      const n=max(3,Math.ceil(len(sub(p[i+1],p[i]))/step));
      for(let j=1;j<=n;j++){
        const t=j/n,u=1-t;
        rings.push(p[i].map((v,k)=>(u**3*p[i-1][k]+(4-6*t*t+3*t**3)*v+
          (4-6*u*u+3*u**3)*p[i+1][k]+t**3*p[i+2][k])/6));
      }
    }
    return rings;
  }
  function loft(key,rings,n=48) {
    if(['skull','waist','nose'].includes(key))
      rings=curve(rings.map(([z,x,y,c=0])=>[z,x,y,c]));
    const base=xyz.length/3,offset = indices.length;
    for(let j=0;j<rings.length;j++) {
      const r=rings[j];
      for(let i=0;i<n;i++) {
        const a=i*2*PI/n;
        xyz.push(...(typeof r==='function'?r(a):[(r[3]||0)+r[1]*cos(a),
          (r[4]||0)+(r[2]??r[1])*sin(a),r[0]]));
        if(j) {
          const b=base+(j-1)*n+i,c=base+(j-1)*n+(i+1)%n;
          indices.push(b,c,c+n,b,c+n,b+n);
        }
      }
    }
    for(const start of [base,base+(rings.length-1)*n])
      for(let i=2;i<n;i++)indices.push(start,start+i-1,start+i);
    const mid=(xyz[base*3+2]+xyz.at(-1))/2;
    let radius=0;
    for(let i=base*3;i<xyz.length;i+=3)
      radius=max(radius,hypot(xyz[i],xyz[i+1],xyz[i+2]-mid));
    meshes[key]=[2*offset,indices.length-offset,mid,radius];
  }
  const range=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  // Flatten just the inward face of soft tissue and fabric. Local -Y
  // faces the opposite leg and local -X faces the rib cage.
  const medial=(rings,leg)=>rings.map(([z,r])=>a=>{
    let x=r*cos(a),y=r*sin(a);
    const inward=v=>v>=0?0:-v*smooth(0,-2,v);
    if(leg)y+=max(0,-y)*.15*smooth(41,20,z);
    else x+=inward(x)*.34*smooth(0,10,z)*smooth(26,14,z);
    return [x,y,z];
  });
  function cap(name,length,r1,r2=r1) {
    const k=Math.asin((r1-r2)/length);
    const half=(z,r,a,b)=>range(12,t=>[z+r*sin(a+t*(b-a)),r*cos(a+t*(b-a))]);
    const rings=half(0,r1,-PI/2,k);
    if(name==='shin'){
      // One profile from knee to ankle. Keep the front plane straight
      // for the dumbbells, and grow the calf only on the back.
      for(let z=1;z<30;z++){
        const r=(r1-z*sin(k))/cos(k);
        const bump=1.34*smooth(0,14,z)*smooth(28,14,z);
        rings.push([z,r+bump/2,r,-bump/2]);
      }
    }
    rings.push(...half(length,r2,k,PI/2));
    loft(name,name==='shorts'||name==='thigh'?medial(rings,true):rings,48);
  }
  function oval(name,x,y,z,n=48) {
    loft(name,range(28,t=>[-z*cos(t*PI),x*sin(t*PI),y*sin(t*PI)]),n);
  }
  function disk(name,from,to,r,corner) {
    const edge=(z,start)=>range(7,t=>{
      const a=start+t*PI/2;
      return [z+corner*sin(a),r-corner+corner*cos(a)];
    });
    loft(name,[...edge(from+corner,-PI/2),...edge(to-corner,0)],64);
  }
  cap('thigh',42,9.6,6.2);
  cap('shorts',42*.56,10,8.4);
  cap('shin',40,6,3.6);
  oval('kneecap',6.2,6.2,6.2);
  // Short, shallow shoulder seam inside the yoke, tapered into the arm.
  const tip=(z,r)=>range(16,t=>[z+r*sin(t*PI/2),r*cos(t*PI/2)]);
  // Use a tangent transition from the fabric into the exposed arm.
  loft('upper',medial([...curve([[-2,2],[0,4.8],[5,5.16],[10,5.15],
    [13,5.08],[16,4.93],[23,4.69],[27,4.6],[29,4.6]]),...tip(29,4.6)],false));
  loft('sleeve',medial(curve([[-2.88,0],[-2.84,1.85],[-2.22,3.3],
    [-.75,4.78],[1.6,5.5],[5,5.62],[9,5.5],[11,5.36],
    [13,5.08],[14,4.4],[15.9,2.7],[16.4,0]],1),false),64);
  cap('lower',29,4.6,3.1);
  // A closed fist covers the wrist. Stop at the wrist plane inside it.
  const slope=Math.asin(1.5/29);
  loft('gripping',[...range(16,t=>{
    const a=-PI/2+t*(PI/2+slope);
    return [4.6*sin(a),4.6*cos(a)];
  }),[3,4.53],[8,4.28],[15,3.86],[23,3.42],[26,3.2],[27.5,3.02],[28.5,2.78],[29,2.54]]);
  oval('fist',fist,fist,fist);
  oval('mitten',3.9,2.2,7);
  const shirt=curve([[6,9.7,13],[10,9.45,12.4],[15,9.05,11.48],[18.5,9.2,11.65],
    [21.4,10.55,12.35],[23.55,11.42,12.79],[24.99,11.6,12.9985],[25,11.6,13],
    [25.01,11.6,13.0015],[26.45,11.6,13.22],[29,11.6,13.65],
    [33,11.6,13.32],[36.5,chest,13.45],[40,11.6,14.8],[42.7,11.6,15.58],[43.25,11.6,16],
    [44,10.9,16.4],[45.5,8.6,17.8],[48,6.8,17.6],[50,5.8,15.1],
    [51.5,5.35,12.2],[52.5,5,8],[52.8,4.8,6]].map(([z,x,y])=>{
      const back=z===6?10.02:9.2+2.4*smooth(17,36.5,z)-6.7*smooth(36.5,53,z)+.8*smooth(17,0,z);
      return [z,(x+back)/2,y,(x-back)/2];
    }),1.25);
  // Retain the exact section boundaries used by the collision hulls.
  for(const z of [16.8,25,36.5,40,42.8,43.5,45.5,48,50,51.5,52.5]){
    const i=shirt.findIndex(r=>r[0]>=z),a=shirt[i-1],b=shirt[i];
    shirt.splice(i,0,mix(a,b,(z-a[0])/(b[0]-a[0])));
  }
  loft('shirt',shirt,72);
  // Compress the fabric against the floor in supine poses.
  // Keep the rolling support planes in liftBack() and the pelvis
  // tangent for a bridge plate. Smooth the unconstrained sides.
  const roll=[36.5,40,42.8,43.5,45.5,48,50,51.5,52.5,52.8];
  const support=z=>min(10,11.6-6.7*smooth(36.5,53,z));
  loft('resting',shirt.map(([z,x,y,c])=>{
    let back=min(10,x-c);
    if(z>=36.5){
      const i=max(1,roll.findIndex(h=>h>=z-1e-6)),a=roll[i-1],b=roll[i];
      back=support(a)+(support(b)-support(a))*(z-a)/(b-a);
    }
    if(z<=16.8){
      const t=(z-6)/10.8;
      return a=>[max(-10,-.16*(1-t)+(9.86-.66*t)*cos(a)),(13-1.5*t)*sin(a),z];
    }
    return a=>[max(-back,c+x*cos(a)-max(0,back+c-x)*smooth(0,-1,cos(a))),y*sin(a),z];
  }),64);
  loft('waist',[[-9.5,3,5],[-9.14,4,6.8],[-8.5,5,7.6],[-7.5,6,8.4],[-5,7.73,9],[0,9.8,11],[3,10,12],[6,9.86,13,-.14]],64);
  loft('neck',[[0,5,5,1],[15,4,4.5,1]]);
  loft('skull',[[-11,1.1,2,4.4],[-10.75,3.6,3.1,4],[-10,5.6,4.5,3.1],
    [-9,6.9,5.8,2.3],[-7,8.15,7.15,1.35],[-4.5,9,8.1,.65],[-1,9.35,8.94,.3],
    [2,9.37,9,.22],[4,9.16,8.72,.16],[6,8.7,8.3],[8,7.5,7.1],[10,5,5],[11,2,2]],64);
  // A shaped hairline wraps around the ears down to the nape.
  loft('hair',range(26,t=>a=>{
    const c=cos(a),s=sin(a);
    const line=-8.1+9.65*smooth(-.71,-.09,c)+4.95*smooth(.02,.35,c);
    const u=PI*t/2;
    const z=line+(13.35-line)*sin(u);
    const r=10.16*sqrt(max(0,1-(z/13.35)**2));
    const quiff=smooth(5,8,z)*smooth(12.5,9,z);
    return [c*r-.24+max(0,c)*quiff*1.81,s*r*.958,z];
  }),96);
  oval('ear',1.85,1.15,2.65);

  loft('nose',[[-4,1,1,9],[-3.6,1.62,1.12,9.48],[-3,1.88,1.25,9.55],
    [-2.42,1.87,1.2,9.46],[-.1,.97,.84,8.88],[1,.75,.6,8.76]],28);
  loft('shoe',[[-6,12.1,6.35,5.1],[-4.9,12,6.3,5],[-4,11.5,6.17,4.7],[-3,10.25,6.05,3.7],
    [-2,8.1,5.93,1.65],[-1,6.85,5.8,.53],[1,5.9,5.45,-.33],[2.6,5.46,5,-.42],
    [3.35,4.64,4,-.66],[3.85,3.3,3,-.8],[4,1.5,1.7,-1]]);
  loft('sole',[[-7,11.4,5.8,5.1],[-6.8,12,6.2,5.1],[-6.37,12.23,6.5,5.1],
    [-5.45,12.23,6.5,5.1],[-5,12.1,6.35,5.1],[-4.8,11.7,6.25,5.1]]);
  disk('shaft',-15.5,15.5,1.6,1.19);
  disk('plate',6.6,9.8,plate,fillet);
  disk('rim',9.8,13,6.7,1.1);
  for(const name of ['knee1','elbow1','knee-1','elbow-1']){
    const offset=indices.length,base=xyz.length/3;
    for(let i=0;i<patchSize;i++)xyz.push(0,0,0);
    for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
      const a=base+j*(steps+1)+i,b=a+steps+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
    meshes[name]=[offset*2,indices.length-offset];
  }
  if(xyz.length/3>=65536)throw Error('Index overflow');
  return {xyz:new Float32Array(xyz),indices:new Uint16Array(indices),meshes};
}


// Shaders. RGB holds the unlit paint. Alpha is an exact part number in RGBA8.
// Joined pieces (arm and elbow, thigh and calf) share an ID.
const bodyVS=`
attribute vec3 p;
uniform mat4 model;
uniform vec4 flex;
uniform float shrug;
uniform vec2 scale;
varying vec2 screen;
void main(){
  float u=clamp((p.z-6.)/flex.z,0.,1.);
  float bow=4.*u*(1.-u);
  float front=smoothstep(-9.,4.,p.x);
  float dx=flex.x*bow*(1.-flex.y*front)
    +flex.w*front*min(1.,bow/.24);
  float dz=shrug*smoothstep(34.,46.,p.z)*smoothstep(5.,17.,abs(p.y));
  vec3 q=(model*vec4(p.x+dx,p.y,p.z+dz,1.)).xyz;
  screen=q.xy;
  gl_Position=vec4(q.xy*scale,q.z*(-.004),1.);
}`;
const bodyFS=`
precision highp float;
uniform vec4 paint;
uniform vec3 hot;
uniform float pixel;
uniform vec4 decal1,decal2,decal3,decal4,radii2;
uniform vec4 radii,hem,cloth,knuckle;
uniform vec3 eyeL,eyeR;
varying vec2 screen;
float oval(vec4 a,vec2 r){
  vec2 d=screen-a.xy;
  vec2 uv=vec2(dot(d,a.zw),dot(d,vec2(-a.w,a.z)))/r;
  float d2=dot(uv,uv);
  float aa=pixel*length(uv/r);
  return clamp(.5+(1.-d2)/max(aa,.00001),0.,1.);
}
void main(){
  float m=max(oval(decal1,radii.xy),oval(decal2,radii.zw));
  m=max(m,max(oval(decal3,radii2.xy),oval(decal4,radii2.zw)));
  vec2 d=screen-hem.xy;
  vec2 local=vec2(dot(d,hem.zw),dot(d,vec2(-hem.w,hem.z)));
  vec4 col=paint;
  if(cloth.w>0. && length(vec2(max(0.,local.x),local.y))<cloth.w)col.rgb=cloth.rgb;
  if(distance(screen,knuckle.xy)<knuckle.z)col.a=knuckle.w;
  if(cloth.w<0. && length(vec2(max(0.,local.x),local.y))<-cloth.w){
    col.rgb=cloth.rgb;col.a=paint.a-6./255.;
  }
  float iris=min(distance(screen,eyeL.xy)-eyeL.z,distance(screen,eyeR.xy)-eyeR.z);
  if(max(eyeL.z,eyeR.z)>0.)col.rgb=mix(col.rgb,vec3(42.,35.,32.)/255.,clamp(.5-iris/pixel,0.,1.));
  gl_FragColor=vec4(mix(col.rgb,hot,m),col.a);
}`;
const quadVS=`
attribute vec2 p;
varying vec2 uv;
void main(){gl_Position=vec4(p,0.,1.);uv=p*.5+.5;}`;
const edgeFS=`
precision highp float;
varying vec2 uv;
uniform sampler2D image;
uniform vec2 offset;
uniform vec2 used,directions[6];
uniform vec2 cm;
uniform vec4 shadows[6];
uniform float horizon;
uniform vec4 wall;
uniform vec2 wallUp;
uniform float quick;
uniform float profile,brush,legGap,legFront,sideView;
uniform vec4 seams,hips,rims;
float shoulder(float part){
  vec2 pt=part==5.?seams.xy:seams.zw;
  float r=length((uv-.5)*cm-pt);
  // A glimpse of the rear sleeve is continuous with the shirt. Fade
  // its seam in as the arm clears the silhouette or comes towards us.
  float farSide=smoothstep(.55,.83,part==5.?-sideView:sideView);
  return max(smoothstep(.15,.82,profile),smoothstep(5.,12.,r))
       * (1.-farSide*(1.-smoothstep(10.,16.,r)));
}
const vec3 bg=vec3(238.,242.,245.)/255.;
float id(vec2 d){return floor(texture2D(image,(uv+d*offset)*used).a*255.+.5);}
float edge(float c,vec2 d){
  float b=id(d);
  // Each of the four rim faces has its own visibility as the bells turn.
  float rim=max(c,b);
  if(c==b) return 0.;
  // Keep the final sliver of a plate behind a knee from carving
  // a notch in the knee. Put both halves of the line on the metal.
  if((c==3.||c==4.)&&b>=11.&&b!=14.&&id(d*(1.-legFront))!=b)return 0.;
  if(c>=15.)c=12.;
  if(b>=15.)b=12.;
  if((min(c,b)==3.||min(c,b)==4.)&&max(c,b)>=11.&&max(c,b)<=12.)return 1.-brush;
  if(c==1.&&(b==5.||b==6.))return shoulder(b);
  if(b==1.&&(c==5.||c==6.))return shoulder(c);
  if(c>=11.&&b>=11.&&b<14.&&c<14.){
    // Restrict the narrow rim line to the interface of adjacent plates.
    float weight=rim==15.?rims.x:rim==16.?rims.y:rim==17.?rims.z:rims.w;
    float k=id(d*.62*(rim>=15.?weight:1.));
    if(k>=15.)k=12.;
    if(k==c)return 0.;
  }
  if((c==3.||c==4.)&&(b==3.||b==4.))return smoothstep(.45,.85,profile)*legGap;
  if(((c==1.||c==14.)&&(b==3.||b==4.))||((b==1.||b==14.)&&(c==3.||c==4.))){
    float side=(c==3.||b==3.)?sideView:-sideView;
    // Trace just the near hip and taper the line as it turns
    // underneath the waistband, keeping the far seam out of sight.
    float reach=dot(vec2(uv-.5)*cm-hips.xy,hips.zw);
    float width=smoothstep(-2.,6.,reach)*smoothstep(.42,.93,side);
    float k=id(d*width);
    return k==c||k==0.||((k==1.||k==14.)&&(c==1.||c==14.))?0.:1.;
  }
  if((c==1.&&b==14.)||(c==14.&&b==1.))return 0.;
  if(c==7.||c==8.) return 2.;
  if(c==9.||c==10.) return (b==3.||b==4.)?1.:3.;
  if(b==7.||b==8.)return 0.;
  if(b==0.)return 0.;
  return 1.;
}
// Search a disk, including inner rings at wide strokes. A single
// perimeter misses the tips of occluded pieces at three-way junctions.
vec2 ring(float c,vec2 v){
  vec2 w=vec2(-v.y,v.x);
  vec4 a=vec4(edge(c,v),edge(c,-v),edge(c,w),edge(c,-w));
  return vec2(max(max(a.x,a.y),max(a.z,a.w)),dot(a,vec4(1.)));
}
void main(){
  vec4 q=texture2D(image,uv*used);
  float c=floor(q.a*255.+.5);
  vec2 g=(uv-.5)*cm;
  if(c==0.){
    vec3 col=bg;
    if(g.y<horizon+.25) col=vec3(169.,183.,195.)/255.;
    if(g.y<horizon-.25) col=vec3(213.,221.,228.)/255.;
    if(wallUp.y>0.){
      vec2 d=g-wall.xy;
      float u=d.x/wall.z,v=(d.y-u*wall.w)/wallUp.y;
      vec2 end=wall.zw*clamp(dot(d,wall.zw)/dot(wall.zw,wall.zw),-1.,1.);
      if(length(end-d)<1.)col=vec3(.68,.75,.8);
      if(abs(u)<1.&&v>=0.&&v<=1.)col=mix(vec3(.78,.83,.87),vec3(.68,.75,.8),step(.95,abs(u)));
    }
    for(int i=0;i<6;i++){
      vec2 d=(g-shadows[i].xy)/shadows[i].zw;
      if(dot(d,d)<1.)col=vec3(187.,197.,206.)/255.;
    }
    gl_FragColor=vec4(col,0.);return;
  }
  float e=0.,hits=0.;
  // Weight isolated hits less than a continuous edge. This rounds
  // the ends of the lines where three different parts touch.
  for(int i=0;i<6;i++){
    if(i==4&&quick>0.)break;
    vec2 sampleEdge=ring(c,directions[i]);
    e=max(e,sampleEdge.x);
    hits+=sampleEdge.y;
    if(hits>=3.23&&e>=1.)break;
  }
  // Refine narrow junctions where a stroke meets the silhouette.
  // Interleave directions at three radii for round caps even at 4K.
  if(quick==0.&&e>0.&&e<=1.&&hits<3.23){
    vec2 dir=vec2(.995,.098);
    for(int i=0;i<20;i++){
      if(i==8)dir=vec2(.76,0.);
      if(i==16)dir=vec2(.29,.12);
      vec2 more=ring(c,dir);
      hits+=more.y;
      e=max(e,more.x);
      if(hits>=4.)break;
      dir=mat2(.980785,.19509,-.19509,.980785)*dir;
    }
    if(e<=1.)e=min(e,hits*.25);
  }
  if(legFront>0.&&c>=11.&&c!=14.&&e<1.-brush){
    for(int i=0;i<4;i++){
      vec2 v=directions[i]*(1.+legFront),w=vec2(v.y,-v.x);
      vec4 nearby=abs(vec4(id(v),id(-v),id(w),id(-w))-3.5);
      if(any(lessThan(nearby,vec4(1.))))e=1.-brush;
    }
  }
  vec3 col=q.rgb;
  if(e<=1.)col=mix(col,bg,e);
  if(e==2.)col=vec3(184.,147.,122.)/255.;
  if(e==3.)col=vec3(91.,107.,127.)/255.;
  gl_FragColor=vec4(col,e<=1.?1.-e:1.);
}`;
const resolveFS=`
precision highp float;
varying vec2 uv;
uniform sampler2D image;
uniform vec2 quarterPixel;
uniform vec2 origin,span;
uniform vec4 radius;
void main(){
  vec2 a=quarterPixel,b=vec2(a.x,-a.y);
  vec2 p=origin+uv*span;
  vec4 col=.25*(texture2D(image,p-a)+texture2D(image,p+a)+
                     texture2D(image,p-b)+texture2D(image,p+b));
  // Round the ends of wide strokes from the coverage on both
  // sides. A straight edge bisects the same kernel at any angle.
  if(radius.w>0.){
    vec2 d=radius.xy*.66;
    vec4 nearby=vec4(texture2D(image,p+d).a,texture2D(image,p-d).a,
                    texture2D(image,p+vec2(d.x,-d.y)).a,texture2D(image,p+vec2(-d.x,d.y)).a);
    if((col.a<.99||any(lessThan(nearby,vec4(.99))))&&
       (col.a>.01||any(greaterThan(nearby,vec4(.01))))){
      vec3 bg=vec3(238.,242.,245.)/255.;
      vec4 sum=vec4(0.);
      float blend=radius.w;
      for(int j=-3;j<=3;j++)for(int k=-3;k<=3;k++){
        // Rotate the grid off the pixel axes to avoid banding along
        // almost vertical or horizontal silhouettes.
        vec2 t=mat2(.914,.406,-.406,.914)*vec2(float(j),float(k));
        vec4 s=texture2D(image,p+t*radius.xy*.2);
        // Leave contacts with the darker floor and shadows to the
        // original supersamples. They don't have a sky-coloured rim.
        if(s.a<.01&&s.r<.91)blend=min(blend,smoothstep(1.,7.,dot(t,t)));
        sum+=exp(-.23*dot(t,t))*vec4(s.rgb-bg,s.a);
      }
      // Normalize the 7x7 Gaussian and reconstruct a one-pixel
      // transition. Retain the original unlit paint inside the edge.
      float opacity=smoothstep(.5-radius.z,.5+radius.z,sum.a/13.2385);
      vec3 paint=mix(sum.rgb/max(.1,sum.a),(col.rgb-bg)/max(col.a,.01),smoothstep(.1,.55,col.a));
      if(col.a>0.||distance(col.rgb,bg)<.01)col.rgb=mix(col.rgb,bg+opacity*paint,blend);
    }
  }
  gl_FragColor=vec4(col.rgb,1.);
}`;

// The mesh verifier consumes precisely the transforms sent to WebGL.
function pieces(p,emit){
  const {body,head,sides}=p;
  emit(p.supine?'resting':'shirt',body,'shirt',1);
  emit('waist',body,'shorts',14);
  emit('neck',[...head.slice(0,3),p.shoulder],'neck',2);
  for(const key of ['skull','hair','nose'])emit(key,head,key==='hair'?'hair':'skin',2);
  for(const s of [-1,1])emit('ear',[...head.slice(0,3),local(head,-1.72,s*9.65,-.98)],'skin',2);
  for(const db of p.weights){
    emit('shaft',axis(db.c,db.dir),'steel',13,db);
    for(const sign of [-1,1]){
      const m=axis(db.c,mul(db.dir,sign),db.ref);
      emit('plate',m,'iron',11,db);emit('rim',m,'rim',12,db);
    }
  }
  for(const b of sides){
    const {s,h,ankle,knee,elbow,hand,wrist,sh,toe,lateral,footUp,palm}=b;
    const i=s===1?0:1;
    const thigh=axis(h,sub(knee,h),cross(mul(body[1],s),sub(knee,h))),shin=axis(knee,sub(ankle,knee),(b.kneeling||p.contacts.belly)?mul(Z,-1):toe);
    emit('thigh',thigh,'skin',3+i,b);
    emit('shorts',thigh,'shorts',3+i,b);
    if(b.kneeling)emit('kneecap',fixed(knee),'skin',3+i,b);
    emit('shin',shin,'skin',3+i,b);
    const foot=[toe,lateral,footUp,ankle];
    emit('shoe',foot,'shoe',9+i,b);emit('sole',foot,'sole',9+i,b);
    const arm=axis(sh,sub(elbow,sh),mul(body[1],s));
    emit('upper',arm,'skin',5+i,b);emit('sleeve',arm,'shirt',5+i,b);
    emit(palm?'lower':'gripping',axis(elbow,sub(wrist,elbow),Z),'skin',5+i,b);
    const leg=bendPatch(h,knee,ankle,true),armBend=bendPatch(sh,elbow,wrist,false);
    if(leg)emit('knee'+s,fixed(zero),'skin',3+i,b,leg);
    if(armBend)emit('elbow'+s,fixed(zero),'skin',5+i,b,armBend);
    emit(palm?'mitten':'fist',palm||fixed(hand),'skin',7+i,b);
  }
}

// Frame the union of the poses. No camera pumping during a rep.
const clouds=new Map(),shadowBounds=new Map();
function bounds(id){
  if(clouds.has(id))return clouds.get(id);
  const cloud=[],shadows=[];
  const c=metadata(id),marks=[0,...c.phases,...Array.from({length:21},(_,i)=>i*(c.n-1)/20)].sort((a,b)=>a-b);
  for(let i=0;i<marks.length;i++){
    for(const f of [marks[i],(marks[i]+marks[i-1])/2].slice(0,i?2:1)){
      const p=pose(id,f);
      shadows.push(...p.shadows);
      cloud.push([p.head[3],14],[p.hip,13]);
      for(const b of p.sides)cloud.push([b.sh,7],[b.knee,7],[b.ankle,9],
        [add(b.ankle,b.toe,12),10],[b.h,11],[b.elbow,5],[b.hand,b.palm?8:5]);
      for(const d of p.weights)cloud.push([d.c,16]);
    }
  }
  clouds.set(id,cloud);shadowBounds.set(id,shadows);
  return cloud;
}
function camera(id,ratio,turn,tilt,compare){
  if(metadata(id).base==='sideplank')turn+=90*smooth(55,90,tilt);
  const a=turn*rad,t=tilt*rad,right=[cos(a),-sin(a),0],flat=[sin(a),cos(a),0];
  const eye=add(mul(flat,cos(t)),Z,sin(t)),vertical=add(mul(Z,cos(t)),flat,-sin(t));
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,back=Infinity;
  const points=compare?bounds(id).concat(bounds(compare)):bounds(id);
  for(let i=0;i<points.length;i++){
    const p=points[i][0],r=points[i][1];
    const x=dot(right,p),y=dot(vertical,p);
    x0=min(x0,x-r);x1=max(x1,x+r);y0=min(y0,y-r);y1=max(y1,y+r);
    back=min(back,dot(flat,p)-r);
  }
  const cx=(x0+x1)/2,cy=(y0+y1)/2;
  const ch=max(y1-y0+8,(x1-x0+8)/ratio),cw=ch*ratio;
  const project=p=>[dot(right,p)-cx,dot(vertical,p)-cy];
  const horizon=-cy+2*cos(t)-sin(t)*(back-18)+smooth(43,78,tilt)*ch;
  return {right,eye,vertical,project,cw,ch,cx,cy,horizon,extent:[x1-x0,y1-y0]};
}

// Centre the crop on the union of the rep. Allow for toe shadows and
// outstretched hands. Round outwards to avoid resizing for every degree.
function crop(id,w,h,turn,tilt){
  const cam=camera(id,w/h,turn,tilt);
  // Preserve the camera, trim the margin. Include the actual
  // projected contact shadows, even outside the body envelope.
  let [ex,ey]=cam.extent;
  ex+=4;ey+=8;
  for(const q of shadowBounds.get(id)){
    const x=dot(cam.right,q)-cam.cx,y=dot(cam.vertical,q)-cam.cy;
    ex=max(ex,2*abs(x)+24);ey=max(ey,2*abs(y)+21);
  }
  const wall=metadata(id).wall;
  const size=(extent,n)=>wall?n:min(n,Math.ceil(extent*w/cam.cw/32)*32);
  const width=size(ex,w),height=size(ey,h);
  return {cam,w,h,width,height,left:Math.floor((w-width)/2),top:Math.floor((h-height)/2)};
}

function create(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl) throw Error('WebGL unavailable');
  const geo=geometry();
  const limit=min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  let objects=[],body,edge,resolve,triangle,vertex,index,mask,ink,width,height;
  let lost=false,last;
  function own(type) {
    const o=gl['create'+type]();
    objects.push(()=>gl['delete'+type](o));
    return o;
  }
  function program(v,f,names) {
    const prog=own('Program');
    for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog,sh);gl.deleteShader(sh);
    }
    gl.bindAttribLocation(prog,0,'p');
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    const result={prog};
    for(const name of names.split(' ')) result[name]=gl.getUniformLocation(prog,name);
    return result;
  }
  function buffer(data,type=gl.ARRAY_BUFFER) {
    const b=own('Buffer');
    gl.bindBuffer(type,b);gl.bufferData(type,data,gl.STATIC_DRAW);
    return b;
  }
  function target(depth) {
    const tex=own('Texture'),fb=own('Framebuffer');
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const pname of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,pname,depth?gl.NEAREST:gl.LINEAR);
    for(const pname of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,pname,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    const rb=depth?own('Renderbuffer'):null;
    if(rb)gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    if(rb)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
    function resize(){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      if(rb){
        gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
      }
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        throw Error('Incomplete WebGL framebuffer');
    }
    return {tex,fb,resize};
  }
  function init(){
    objects=[];width=height=0;
    gl.disable(gl.DITHER);
    gl.enableVertexAttribArray(0);
    body=program(bodyVS,bodyFS,'model flex shrug scale paint pixel hot decal1 decal2 decal3 decal4 radii2 radii hem cloth knuckle eyeL eyeR');
    edge=program(quadVS,edgeFS,'used quick directions offset cm shadows horizon profile brush legGap legFront sideView seams wall wallUp hips rims');
    gl.useProgram(edge.prog);
    gl.uniform2fv(edge.directions,[1,0,.707,.707,.924,.383,.383,.924,.5,0,.354,.354]);
    resolve=program(quadVS,resolveFS,'quarterPixel origin span radius');
    vertex=buffer(geo.xyz);
    index=buffer(geo.indices,gl.ELEMENT_ARRAY_BUFFER);
    triangle=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
    mask=target(true);ink=target(false);
  }
  const matrix=new Float32Array(16);
  function draw(frame=0,turn,tilt,id='goblet',override,compare,region){
    if(!views[id]){fault('Unknown move '+id);id='goblet';}
    if(tilt===undefined)tilt=turn===undefined?views[id][1]:0;
    if(turn===undefined)turn=views[id][0];
    if(![frame,turn,tilt].every(Number.isFinite)){
      fault('Invalid camera or frame');frame=turn=tilt=0;
    }
    tilt=max(0,min(90,tilt));
    last=[frame,turn,tilt,id,override,compare,region];
    if(lost||!canvas.width||!canvas.height)return;
    const w=region?.pw||canvas.width,h=region?.ph||canvas.height;
    const cam=region?.cam||camera(id,w/h,turn,tilt,compare);
    const {right,eye,vertical}=cam;
    const p=pose(id,frame,override);
    if(region)region.pose=p;
    const drawList=[];
    pieces(p,(...args)=>drawList.push(args));
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    for(const [name,,,,,patch] of drawList)if(patch)
      gl.bufferSubData(gl.ARRAY_BUFFER,12*geo.indices[geo.meshes[name][0]/2],patch);
    const factor=region?.samples||4;
    const dx=cam.cw*(region?region.width/region.w:1)/w;
    const dy=cam.ch*(region?region.height/region.h:1)/h;
    const centerX=region?(region.left+region.width/2-region.w/2)*cam.cw/region.w:0;
    const centerY=region?(region.h/2-region.top-region.height/2)*cam.ch/region.h:0;
    // Each tile reads a halo of part IDs, including across tile seams.
    const stroke=max(.515,(region?.cssPixel||dy)*.4);
    const gutter=Math.ceil(2*stroke/min(dx,dy))+2;
    // Fit tall tablets in one pass within the same 4 MP buffer budget.
    const single=(w+2*gutter)*(h+2*gutter)*factor**2<=2048**2;
    const side=Math.floor((single?limit:min(2048,limit))/factor)-2*gutter;
    // Balance tiles so even a narrow remainder costs no extra fill.
    // Reserve one reusable tile per interactive view. A tall tile fits a
    // tablet portrait of the coach in one pass, with at most 4M samples.
    const fixed=region?.fixed;
    const capH=fixed?min(limit,region.h*4+128,region.h<=1280?max(2048,region.h*2+96):2048):0;
    const capW=fixed?min(limit,region.w*4+128,Math.floor(4194304/capH)):0;
    const nx=fixed?Math.floor(capW/factor)-2*gutter:side;
    const ny=fixed?Math.floor(capH/factor)-2*gutter:side;
    const tw=Math.ceil(w/Math.ceil(w/nx)),th=Math.ceil(h/Math.ceil(h/ny));
    // Fractional AA densities still map the same physical tile to
    // the same integer output pixels. Round only the scratch buffers.
    const paddedW=tw+2*gutter,paddedH=th+2*gutter;
    const W=Math.ceil(paddedW*factor),H=Math.ceil(paddedH*factor);
    if(width!==(capW||W)||height!==(capH||H)){
      width=capW||W;height=capH||H;mask.resize();ink.resize();
    }
    const u=W/width,v=H/height;
    gl.enable(gl.SCISSOR_TEST);
    for(let y=0;y<h;y+=th)for(let x=0;x<w;x+=tw){
      tile(x,y,min(w-x,tw),min(h-y,th));
    }
    gl.disable(gl.SCISSOR_TEST);
    return p.labels.map(({text,point})=>{
      const [x,y]=cam.project(point);
      return {text,x:.5+x/cam.cw,y:.5-y/cam.ch};
    });
    function tile(x,y,n,m){
      const cw=paddedW*dx,ch=paddedH*dy;
      const shiftX=centerX+(x+(tw-w)/2)*dx,shiftY=centerY+(y+(th-h)/2)*dy;
      const horizon=cam.horizon-shiftY;
      const project=v=>{const [a,b]=cam.project(v);return [a-shiftX,b-shiftY]};
      const [F,R,U]=p.body,head=p.head;
      gl.bindFramebuffer(gl.FRAMEBUFFER,mask.fb);
      gl.viewport(0,0,W,H);gl.scissor(0,0,W,H);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.useProgram(body.prog);
      gl.uniform1f(body.pixel,dy);
      gl.uniform2f(body.scale,2/cw,2/ch);
      gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
      const empty=[500,500,1,0,1,1];
      const xy=v=>[dot(v,right),dot(v,vertical)];
      let decals=true,eyes=true;
      function paint(mesh,transform,key,part,b) {
        // Cull static surfaces wholly outside this padded tile.
        const [offset,count,mid,bound]=geo.meshes[mesh];
        if(bound&&part!==1){
          const [u,v]=project(add(transform[3],transform[2],mid));
          if(abs(u)>cw/2+bound||abs(v)>ch/2+bound)return;
        }
        const side=b?.s||0;
        const far=smooth(.12,.87,-side*dot(eye,R));
        const shade=k=>colors[k].length===1?colors[k][0]:mix(colors[k][0],colors[k][1],far);
        const m=matrix;
        for(let i=0;i<3;i++){
          const v=transform[i];m[4*i]=dot(v,right);m[4*i+1]=dot(v,vertical);m[4*i+2]=dot(v,eye);
        }
        m[14]=dot(transform[3],eye);
        [m[12],m[13]]=project(transform[3]);m[15]=1;
        gl.uniform1f(body.shrug,part===1?p.shrug||0:0);
        gl.uniform4f(body.flex,part===1?p.bend||0:0,p.backOnly?1:.28,p.supine?30.5:40,
          part===1?p.rackLift||0:0);
        gl.uniformMatrix4fv(body.model,false,m);
        // The rear rim is a shaded plate, with no inner white arc.
        const code=mesh==='rim'?15+2*p.weights.indexOf(b)+(dot(transform[2],b.dir)>0?1:0):part;
        gl.uniform4f(body.paint,...shade(key),code/255);
        // Screen-space ovals stay round when a limb points at the lens.
        let q=empty,g=empty,h3=empty,h4=empty;
        for(const mark of p.marks){
          if(!mark.parts.includes(mesh)||mark.s&&mark.s!==side)continue;
          const facing=dot(mark.normal,eye);
          const k=smooth(-.36,-.025,facing);
          if(k<.025)continue;
          const v=xy(mark.dir),l=len(v);
          const r=k*mark.width;
          const spot=[...project(mark.c),...(l<.001?[1,0]:unit(v)),hypot(r,k*l*mark.length),r];
          if(q===empty)q=spot;else if(g===empty)g=spot;else if(h3===empty)h3=spot;else h4=spot;
        }

        if(decals||q!==empty){
          gl.uniform4f(body.decal1,q[0],q[1],q[2],q[3]);gl.uniform4f(body.decal2,g[0],g[1],g[2],g[3]);
          gl.uniform4f(body.decal3,h3[0],h3[1],h3[2],h3[3]);gl.uniform4f(body.decal4,h4[0],h4[1],h4[2],h4[3]);
          gl.uniform4f(body.radii2,h3[4],h3[5],h4[4],h4[5]);
          gl.uniform4f(body.radii,q[4],q[5],g[4],g[5]);
          decals=q!==empty;
        }
        let trim;
        const end=(a,c,t,color,r)=>{
          const d=xy(unit(sub(c,a)));
          return len(d)>.35?[...project(mix(a,c,t)),...unit(d),color,r]:null;
        };
        if(mesh==='thigh')trim=end(b.h,b.knee,.56,'shorts',8.4);
        if(mesh==='upper')trim=end(b.sh,b.elbow,11/29,'shirt',5.4);
        if(mesh==='shoe')trim=end(b.knee,b.ankle,1,'skin',-3.6);
        if(trim){
          gl.uniform4fv(body.hem,trim.slice(0,4));
          gl.uniform4f(body.cloth,...shade(trim[4]),trim[5]);
        }else gl.uniform4f(body.cloth,0,0,0,0);
        if(mesh==='gripping')gl.uniform4f(body.knuckle,...project(b.hand),fist,(side===1?7:8)/255);
        else gl.uniform4f(body.knuckle,0,0,0,0);
        if(eyes||mesh==='skull')for(const s of [-1,1]){
          const loc=s===1?body.eyeR:body.eyeL;
          if(mesh==='skull'){
            const visible=smooth(.06,.39,dot(eye,add(mul(head[0],.91),head[1],s*.43)))
              *smooth(.92,.63,abs(dot(eye,head[2])));
            const pos=local(head,6.3+1.85*smooth(0,.85,dot(eye,head[0])),s*3.4,1);
            gl.uniform3f(loc,...project(pos),visible*.95);
          }else gl.uniform3f(loc,0,0,0);
        }
        eyes=mesh==='skull';
        if(decals)gl.uniform3fv(body.hot,shade('hot'));
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
      }
      for(const args of drawList)paint(...args);
      gl.disable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,ink.fb);
      gl.bindTexture(gl.TEXTURE_2D,mask.tex);gl.useProgram(edge.prog);

      gl.uniform2f(edge.used,u,v);
      gl.uniform1f(edge.quick,region?.quick?1:0);
      gl.uniform2f(edge.offset,stroke/cw,stroke/ch);
      gl.uniform2f(edge.cm,cw,ch);
      gl.uniform1f(edge.sideView,dot(eye,R));
      gl.uniform1f(edge.profile,abs(dot(eye,R)));
      // Fade the seam only where the thighs and shins project almost
      // exactly on top of each other (including the exact Side preset).
      const [l,r]=p.sides;
      const gap=k=>len(xy(sub(l[k],r[k])));
      gl.uniform1f(edge.legGap,smooth(1,4,max(gap('h'),gap('knee'),gap('ankle'))));
      const depth=max(dot(l.knee,eye),dot(r.knee,eye))-min(...p.weights.map(w=>dot(w.c,eye)));
      gl.uniform1f(edge.legFront,smooth(24,38,depth));
      gl.uniform1f(edge.brush,metadata(id).base==='rdl'?smooth(.82,.97,abs(dot(eye,R))):0);
      gl.uniform1f(edge.horizon,horizon);
      const panel=xy([0,20,0]);
      gl.uniform4f(edge.wall,...project([p.wall||0,-25,0]),abs(panel[0])<1?1:panel[0],panel[1]);
      gl.uniform2f(edge.wallUp,0,p.wall?164*vertical[2]:0);
      const rims=[0,0,0,0];
      p.weights.forEach((w,i)=>{
        const other=p.weights[1-i],d=other&&sub(other.c,w.c);
        const overlap=d?smooth(6,16,dot(eye,d))*smooth(26,19,len(xy(d))):0;
        for(let j=0;j<2;j++)rims[2*i+j]=(1-overlap)*smooth(-.25,.25,(2*j-1)*dot(w.dir,eye));
      });
      gl.uniform4fv(edge.rims,rims);
      gl.uniform4f(edge.hips,...project(p.hip),...xy(U));
      gl.uniform4fv(edge.seams,p.sides.flatMap(b=>project(b.sh)));
      const shadows=[];
      for(let i=0;i<6;i++){
        const anchor=p.shadows[i];
        if(!anchor){shadows.push(999,999,1,1);continue;}
        const [x,y]=project(anchor);
        shadows.push(x,y-2.6*cos(tilt*rad),11,2+5*sin(tilt*rad));
      }
      gl.uniform4fv(edge.shadows,shadows);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(x,y,n,m);gl.scissor(x,y,n,m);gl.useProgram(resolve.prog);
      // Four bilinear taps cover a 4x4, 3x3 or 2x2 grid exactly.
      // At 2x, allow a small footprint outside the pixel to soften
      // quantisation on shallow slopes and contrasting colour edges.
      const step=factor===3?2/3:factor===4?1:.295*factor;
      gl.uniform2f(resolve.quarterPixel,step/width,step/height);
      gl.uniform2f(resolve.origin,u*gutter/paddedW,v*gutter/paddedH);
      gl.uniform2f(resolve.span,u*n/paddedW,v*m/paddedH);
      // At thumbnail size the subpixel samples already cover the
      // whole line. A second threshold would sharpen away that AA.
      const radius=min(6*dy,stroke);
      gl.uniform4f(resolve.radius,u*radius/cw,v*radius/ch,max(.182,min(.48,1.09*dy/stroke)),smooth(2.3,3.4,stroke/dy));
      gl.bindTexture(gl.TEXTURE_2D,ink.tex);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  }
  function onLost(e){e.preventDefault();lost=true;}
  function onRestore(){init();lost=false;if(last)draw(...last);}
  init();
  canvas.addEventListener('webglcontextlost',onLost);
  canvas.addEventListener('webglcontextrestored',onRestore);
  return {draw,trim(){
    last=null;
    width=height=1;mask.resize();ink.resize();
  },dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    canvas.removeEventListener('webglcontextrestored',onRestore);
    objects.forEach(f=>f());objects=[];
  }};
}
global.Coach3D={create,goblet,geometry,pieces,camera,crop};
if(typeof module!=='undefined')module.exports={...global.CoachRig,...global.Coach3D};
})(globalThis);
