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

// Static indexed surfaces. Rings are perpendicular to the local Z axis.
function geometry() {
  const xyz=[],indices=[],meshes={};
  function loft(key,rings,n=48) {
    const base=xyz.length/3,offset=indices.length;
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
    meshes[key]=[2*offset,indices.length-offset];
  }
  const range=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  // Flatten just the inward face of soft tissue and fabric. Local -Y
  // faces the opposite leg and local -X faces the rib cage.
  const medial=(rings,leg)=>rings.map(([z,r])=>a=>{
    let x=r*cos(a),y=r*sin(a);
    if(leg)y+=max(0,-y)*.15*smooth(41,20,z);
    else x+=max(0,-x)*.34*smooth(0,10,z)*smooth(26,14,z);
    return [x,y,z];
  });
  function cap(name,length,r1,r2=r1) {
    const k=Math.asin((r1-r2)/length);
    const half=(z,r,a,b)=>range(12,t=>[z+r*sin(a+t*(b-a)),r*cos(a+t*(b-a))]);
    const rings=[...half(0,r1,-PI/2,k),...half(length,r2,k,PI/2)];
    loft(name,name==='shorts'||name==='thigh'?medial(rings,true):rings);
  }
  function oval(name,x,y,z,n=36) {
    loft(name,range(20,t=>[-z*cos(t*PI),x*sin(t*PI),y*sin(t*PI)]),n);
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
  oval('calf',4.7,5,11);
  // Short, shallow shoulder seam inside the yoke, tapered into the arm.
  loft('upper',medial([[-2,2],[0,4.8],[4,5.13],[13,5],[29,4.5],
    ...range(10,t=>[29+4.5*sin(t*PI/2),4.5*cos(t*PI/2)])],false));
  loft('sleeve',medial([[-2.7,1.35],[-2.25,2.8],[-1,4.4],[1,5.16],[4,5.6],[11,5.4],
    ...range(10,t=>[11+5.4*sin(t*PI/2),5.4*cos(t*PI/2)])],false));
  cap('lower',29,4.6,3.1);
  // A closed fist covers the wrist. Stop at the wrist plane inside it.
  const slope=Math.asin(1.5/29);
  loft('gripping',[...range(12,t=>{
    const a=-PI/2+t*(PI/2+slope);
    return [4.6*sin(a),4.6*cos(a)];
  }),[29,3.1]]);
  oval('fist',fist,fist,fist);
  oval('mitten',3.9,2.2,7);
  const shirt=[[6,9.7,13],[16.8,9.2,11.5],[18.5,9.3,11.8],
    [22,10.4,12.6],[24,11.2,13],[25,11.6,13],[27,11.6,13.3],[28.6,chest,13.65],
    [36.5,chest,13.35],[40,11.6,14.8],[42.8,11.6,15.65],[43.5,11.1,16.25],[45.5,8.6,17.8],
    [48,6.8,17.6],[50,5.8,15.1],[51.5,5.35,12.2],[52.5,5,8],[52.8,4.8,6]].map(([z,x,y])=>{
      const back=z===6?10.02:9.2+2.4*smooth(17,36.5,z)-6.7*smooth(36.5,53,z)+.8*smooth(17,0,z);
      return [z,(x+back)/2,y,(x-back)/2];
    });
  // Extra longitudinal samples for flexion and extension.
  for(let i=shirt.length-1;i>0;i--){
    const a=shirt[i-1],b=shirt[i],n=b[0]>36.5?1:Math.ceil((b[0]-a[0])/2);
    for(let j=n-1;j>0;j--)shirt.splice(i,0,mix(a,b,j/n));
  }
  loft('shirt',shirt,64);
  // Compress the fabric against the floor in supine poses.
  loft('resting',shirt.map(([z,x,y,c])=>a=>[max(-10,c+x*cos(a)),y*sin(a),z]),64);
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
uniform vec4 decal1,decal2,decal3,decal4,radii2;
uniform vec4 radii,hem,cloth,knuckle;
uniform vec3 eyeL,eyeR;
varying vec2 screen;
float oval(vec4 a,vec2 r){
  vec2 d=screen-a.xy;
  vec2 uv=vec2(dot(d,a.zw),dot(d,vec2(-a.w,a.z)))/r;
  return 1.-step(1.,dot(uv,uv));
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
  if(distance(screen,eyeL.xy)<eyeL.z||distance(screen,eyeR.xy)<eyeR.z)
    col.rgb=vec3(42.,35.,32.)/255.;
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
uniform vec2 cm;
uniform vec4 shadows[6];
uniform float horizon;
uniform vec4 wall;
uniform vec2 wallUp;
uniform float profile,brush;
uniform vec4 seams;
float shoulder(float part){
  vec2 pt=part==5.?seams.xy:seams.zw;
  float r=length((uv-.5)*cm-pt);
  return max(smoothstep(.15,.82,profile),smoothstep(5.,12.,r));
}
const vec3 bg=vec3(238.,242.,245.)/255.;
float id(vec2 d){return floor(texture2D(image,uv+d*offset).a*255.+.5);}
float edge(float c,vec2 d){
  float b=id(d);
  if(c==b) return 0.;
  if((min(c,b)==3.||min(c,b)==4.)&&max(c,b)>=11.&&max(c,b)<=12.)return 1.-brush;
  if(c==1.&&(b==5.||b==6.))return shoulder(b);
  if(b==1.&&(c==5.||c==6.))return shoulder(c);
  if(c>=11.&&b>=11.&&b<14.&&c<14. && id(d*.62)==c)return 0.;
  if((c==3.||c==4.)&&(b==3.||b==4.))return smoothstep(.45,.85,profile);
  if((c==1.&&(b==3.||b==4.))||(b==1.&&(c==3.||c==4.))){
    return smoothstep(.42,.93,profile);
  }
  if(c==14.||b==14.){
    float other=c==14.?b:c;
    if(other==1.)return 0.;
    if(other==3.||other==4.)return smoothstep(.85,.99,profile);
  }
  if(c==7.||c==8.) return 2.;
  if(c==9.||c==10.) return (b==3.||b==4.)?1.:3.;
  if(b==0.||b==7.||b==8.) return 0.;
  return 1.;
}
void main(){
  vec4 q=texture2D(image,uv);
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
    gl_FragColor=vec4(col,1.);return;
  }
  float e=max(max(edge(c,vec2(1,0)),edge(c,vec2(-1,0))),
              max(edge(c,vec2(0,1)),edge(c,vec2(0,-1))));
  e=max(e,max(max(edge(c,vec2(.707,.707)),edge(c,vec2(-.707,.707))),
              max(edge(c,vec2(.707,-.707)),edge(c,vec2(-.707,-.707)))));
  vec3 col=q.rgb;
  if(e<=1.)col=mix(col,bg,e);
  if(e==2.)col=vec3(184.,147.,122.)/255.;
  if(e==3.)col=vec3(91.,107.,127.)/255.;
  gl_FragColor=vec4(col,1.);
}`;
const resolveFS=`
precision highp float;
varying vec2 uv;
uniform sampler2D image;
uniform vec2 quarterPixel;
void main(){
  vec2 a=quarterPixel,b=vec2(a.x,-a.y);
  gl_FragColor=.25*(texture2D(image,uv-a)+texture2D(image,uv+a)+
                     texture2D(image,uv-b)+texture2D(image,uv+b));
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
    emit('calf',axis(add(mix(knee,ankle,.3),shin[0],-1.9),shin[2],toe),'skin',3+i,b);
    const foot=[toe,lateral,footUp,ankle];
    emit('shoe',foot,'shoe',9+i,b);emit('sole',foot,'sole',9+i,b);
    const arm=axis(sh,sub(elbow,sh),mul(body[1],s));
    emit('upper',arm,'skin',5+i,b);emit('sleeve',arm,'shirt',5+i,b);
    emit(palm?'lower':'gripping',axis(elbow,sub(wrist,elbow),Z),'skin',5+i,b);
    emit(palm?'mitten':'fist',palm||fixed(hand),'skin',7+i,b);
  }
}

// Frame the union of the poses. No camera pumping during a rep.
const clouds=new Map();
function bounds(id){
  if(clouds.has(id))return clouds.get(id);
  const cloud=[];
  const c=metadata(id),marks=[0,...c.phases,...Array.from({length:21},(_,i)=>i*(c.n-1)/20)].sort((a,b)=>a-b);
  for(let i=0;i<marks.length;i++){
    for(const f of [marks[i],(marks[i]+marks[i-1])/2].slice(0,i?2:1)){
      const p=pose(id,f);
      cloud.push([p.head[3],14],[p.hip,13]);
      for(const b of p.sides)cloud.push([b.sh,7],[b.knee,7],[b.ankle,9],
        [add(b.ankle,b.toe,12),10],[b.h,11],[b.elbow,5],[b.hand,b.palm?8:5]);
      for(const d of p.weights)cloud.push([d.c,16]);
    }
  }
  clouds.set(id,cloud);
  return cloud;
}
function camera(id,ratio,turn,tilt,compare){
  if(metadata(id).base==='sideplank')turn+=90*smooth(55,90,tilt);
  const a=turn*rad,t=tilt*rad,right=[cos(a),-sin(a),0],flat=[sin(a),cos(a),0];
  const eye=add(mul(flat,cos(t)),Z,sin(t)),vertical=add(mul(Z,cos(t)),flat,-sin(t));
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,back=Infinity;
  const points=compare?bounds(id).concat(bounds(compare)):bounds(id);
  for(const [p,r] of points){
    const x=dot(right,p),y=dot(vertical,p);
    x0=min(x0,x-r);x1=max(x1,x+r);y0=min(y0,y-r);y1=max(y1,y+r);
    back=min(back,dot(flat,p)-r);
  }
  const cx=(x0+x1)/2,cy=(y0+y1)/2;
  const ch=max(y1-y0+8,(x1-x0+8)/ratio),cw=ch*ratio;
  const project=p=>[dot(right,p)-cx,dot(vertical,p)-cy];
  const horizon=-cy+2*cos(t)-sin(t)*(back-18)+smooth(43,78,tilt)*ch;
  return {right,eye,vertical,project,cw,ch,horizon};
}

function create(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl) throw Error('WebGL unavailable');
  const geo=geometry();
  const limit=min(2560,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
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
    body=program(bodyVS,bodyFS,'model flex shrug scale paint hot decal1 decal2 decal3 decal4 radii2 radii hem cloth knuckle eyeL eyeR');
    edge=program(quadVS,edgeFS,'offset cm shadows horizon profile brush seams wall wallUp');
    resolve=program(quadVS,resolveFS,'quarterPixel');
    vertex=buffer(geo.xyz);
    index=buffer(geo.indices,gl.ELEMENT_ARRAY_BUFFER);
    triangle=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
    mask=target(true);ink=target(false);
  }
  function draw(frame=0,turn,tilt,id='goblet',override,compare){
    if(!views[id]){fault('Unknown move '+id);id='goblet';}
    if(tilt===undefined)tilt=turn===undefined?views[id][1]:0;
    if(turn===undefined)turn=views[id][0];
    if(![frame,turn,tilt].every(Number.isFinite)){
      fault('Invalid camera or frame');frame=turn=tilt=0;
    }
    tilt=max(0,min(90,tilt));
    last=[frame,turn,tilt,id,override,compare];
    if(lost||!canvas.width||!canvas.height)return;
    const w=canvas.width,h=canvas.height;
    // Limit the two supersampled buffers on Retina devices.
    const factor=Math.min(2,limit/Math.max(w,h),Math.sqrt(3600000/(w*h)));
    const W=max(1,Math.round(w*factor)),H=max(1,Math.round(h*factor));
    if(width!==W||height!==H){
      width=W;height=H;mask.resize();ink.resize();
    }
    const p=pose(id,frame,override);
    const {right,eye,vertical,project,cw,ch,horizon}=camera(id,w/h,turn,tilt,compare);
    const [F,R,U]=p.body,head=p.head;
    gl.bindFramebuffer(gl.FRAMEBUFFER,mask.fb);
    gl.viewport(0,0,W,H);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.useProgram(body.prog);
    gl.uniform2f(body.scale,2/cw,2/ch);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    const empty=[500,500,1,0,1,1];
    const xy=v=>[dot(v,right),dot(v,vertical)];
    function paint(mesh,transform,key,part,b) {
      const side=b?.s||0;
      const far=smooth(.12,.87,-side*dot(eye,R));
      const shade=k=>colors[k].length===1?colors[k][0]:mix(colors[k][0],colors[k][1],far);
      const m=[];
      for(const v of transform)m.push(...xy(v),dot(v,eye),0);
      [m[12],m[13]]=project(transform[3]);m[15]=1;
      gl.uniform1f(body.shrug,part===1?p.shrug||0:0);
      gl.uniform4f(body.flex,part===1?p.bend||0:0,p.backOnly?1:.28,p.supine?30.5:40,
        part===1?p.rackLift||0:0);
      gl.uniformMatrix4fv(body.model,false,m);
      gl.uniform4f(body.paint,...shade(key),part/255);
      // Screen-space ovals stay round when a limb points at the lens.
      const spots=[];
      for(const mark of p.marks){
        if(!mark.parts.includes(mesh)||mark.s&&mark.s!==side)continue;
        const facing=dot(mark.normal,eye);
        const k=smooth(-.36,-.025,facing);
        if(k<.025)continue;
        const v=xy(mark.dir),l=len(v);
        const r=k*mark.width;
        spots.push([...project(mark.c),...(l<.001?[1,0]:unit(v)),hypot(r,k*l*mark.length),r]);
      }
      const [q=empty,g=empty,h3=empty,h4=empty]=spots;
      gl.uniform4fv(body.decal1,q.slice(0,4));gl.uniform4fv(body.decal2,g.slice(0,4));
      gl.uniform4fv(body.decal3,h3.slice(0,4));gl.uniform4fv(body.decal4,h4.slice(0,4));
      gl.uniform4f(body.radii2,h3[4],h3[5],h4[4],h4[5]);
      gl.uniform4f(body.radii,q[4],q[5],g[4],g[5]);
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
      for(const s of [-1,1]){
        const loc=s===1?body.eyeR:body.eyeL;
        if(mesh==='skull'){
          const visible=smooth(.06,.39,dot(eye,add(mul(head[0],.91),head[1],s*.43)))
            *smooth(.92,.63,abs(dot(eye,head[2])));
          const pos=local(head,6.3+1.85*smooth(0,.85,dot(eye,head[0])),s*3.4,1);
          gl.uniform3f(loc,...project(pos),visible*.95);
        }else gl.uniform3f(loc,0,0,0);
      }
      gl.uniform3fv(body.hot,shade('hot'));
      const [offset,count]=geo.meshes[mesh];
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
    }
    pieces(p,paint);
    gl.disable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,ink.fb);
    gl.bindTexture(gl.TEXTURE_2D,mask.tex);gl.useProgram(edge.prog);
    const stroke=max(.5,ch/height*.8);
    gl.uniform2f(edge.offset,stroke/cw,stroke/ch);
    gl.uniform2f(edge.cm,cw,ch);
    gl.uniform1f(edge.profile,abs(dot(eye,R)));
    gl.uniform1f(edge.brush,metadata(id).base==='rdl'?smooth(.82,.97,abs(dot(eye,R))):0);
    gl.uniform1f(edge.horizon,horizon);
    const panel=xy([0,20,0]);
    gl.uniform4f(edge.wall,...project([p.wall||0,-25,0]),abs(panel[0])<1?1:panel[0],panel[1]);
    gl.uniform2f(edge.wallUp,0,p.wall?164*vertical[2]:0);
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
    gl.viewport(0,0,w,h);gl.useProgram(resolve.prog);
    gl.uniform2f(resolve.quarterPixel,.25/w,.25/h);
    gl.bindTexture(gl.TEXTURE_2D,ink.tex);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return p.labels.map(({text,point})=>{
      const [x,y]=project(point);
      return {text,x:.5+x/cw,y:.5-y/ch};
    });
  }
  function onLost(e){e.preventDefault();lost=true;}
  function onRestore(){init();lost=false;if(last)draw(...last);}
  init();
  canvas.addEventListener('webglcontextlost',onLost);
  canvas.addEventListener('webglcontextrestored',onRestore);
  return {draw,dispose(){
    canvas.removeEventListener('webglcontextlost',onLost);
    canvas.removeEventListener('webglcontextrestored',onRestore);
    objects.forEach(f=>f());objects=[];
  }};
}
global.Coach3D={create,goblet,geometry,pieces,camera};
if(typeof module!=='undefined')module.exports={...global.CoachRig,...global.Coach3D};
})(globalThis);
