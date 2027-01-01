/* Flat-colour WebGL 1 exercise renderer. Units are cm. Forward X, right Y, up Z. */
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
function axis(o,d,ref=X) {
  const z=unit(d),y=unit(cross(z,ref));
  return [cross(y,z),y,z,o];
}
function ik(a,b,u,v,pole) {
  const d=add(b,a,-1),l=hypot(...d),n=unit(d);
  const x=(u*u-v*v+l*l)/(2*l);
  if (x*x>u*u) throw Error('Unreachable joint');
  return add(add(a,n,x),unit(add(pole,n,-dot(pole,n))),sqrt(u*u-x*x));
}

// Two identical round bells. The large rims are tangent to the chest.
// Solve the grip against the lower rounded edge of the upper plate.
const chest=11.6, plate=8.6, bar=chest+plate, barZ=-14;
const fist=4.3, fillet=1.1, gripX=15.4, gripZ=-9.15;
const gripRadius=plate-fillet+sqrt((fist+fillet)**2-(barZ+6.6+fillet-gripZ)**2);
const gripY=sqrt(gripRadius**2-(bar-gripX)**2);
function goblet(frame) {
  const t=smooth(13,46,frame)*smooth(69,52,frame);
  const lean=23.5*t, gaze=12*t, hip=[-28*t,0,87.8-42.5*t];
  const shoulder=at(hip,lean,0,0,48), weight=at(shoulder,lean,bar,0,barZ);
  const sides=[1,-1].map(s=>{
    const ankle=[0,s*16,7], h=add(hip,Y,s*8.5);
    const toe=[cos(15*rad),s*sin(15*rad),0], lateral=cross(Z,toe);
    const offset=dot(add(h,ankle,-1),lateral);
    const knee=ik(add(h,lateral,-offset),ankle,sqrt(42**2-offset**2),40,toe);
    const sh=add(shoulder,Y,s*17), hand=at(shoulder,lean,gripX,s*gripY,gripZ);
    const wrist=add(hand,at(zero,lean,-1.45,s*3,-.85));
    const elbow=ik(sh,hand,29,32,at(zero,lean,-.32+.50*t,s*.3,-1));
    return {s,ankle,h,toe,lateral,knee,sh,hand,wrist,elbow};
  });
  return {hip,lean,gaze,shoulder,weight,sides};
}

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
  function cap(name,length,r1,r2=r1) {
    const k=Math.asin((r1-r2)/length);
    const half=(z,r,a,b)=>range(12,t=>[z+r*sin(a+t*(b-a)),r*cos(a+t*(b-a))]);
    loft(name,[...half(0,r1,-PI/2,k),...half(length,r2,k,PI/2)]);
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
  oval('calf',4.7,5,11);
  cap('upper',29,6.2,4.5);
  cap('sleeve',29*.42,6.7,5.7);
  cap('lower',29,4.6,3.1);
  oval('fist',fist,fist,fist);
  oval('mitten',3.9,2.2,7);
  loft('shirt',[[6,9.7,13],[16.8,9.2,11.5],[18.5,9.3,11.8],
    [22,10.4,12.6],[24,11.2,13],[25,11.6,13],[27,11.6,13.3],[28.6,chest,13.65],
    [36.5,chest,15.95],[40,11.6,17.9],[42.8,11.6,18.5],[43.5,11.1,18.7],[45.5,8.6,18.5],
    [48,6.8,17.6],[50,5.8,15.1],[51.5,5.35,12.2],[52.5,5,8],[52.8,4.8,6]].map(([z,x,y])=>{
      const back=z===6?10.02:9.2+2.4*smooth(17,36.5,z)-6.7*smooth(36.5,53,z)+.8*smooth(17,0,z);
      return [z,(x+back)/2,y,(x-back)/2];
    }),64);
  loft('waist',[[-8.5,3,7],[-7.5,5,8],[-5,7.8,9],[0,9.8,11],[3,10,12],[6,9.86,13,-.16]],64);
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
uniform vec2 scale;
varying vec2 screen;
void main(){
  vec3 q=(model*vec4(p,1.)).xyz;
  screen=q.xy;
  gl_Position=vec4(q.xy*scale,q.z*(-.007),1.);
}`;
const bodyFS=`
precision highp float;
uniform vec4 paint;
uniform vec3 hot;
uniform vec4 decal1,decal2;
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
uniform vec2 feet;
uniform float profile;
const vec3 bg=vec3(238.,242.,245.)/255.;
float id(vec2 d){return floor(texture2D(image,uv+d*offset).a*255.+.5);}
float edge(float c,vec2 d){
  float b=id(d);
  if(c==b) return 0.;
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
  g.y+=cm.y*.356;
  if(c==0.){
    vec3 col=bg;
    if(g.y<.25) col=vec3(169.,183.,195.)/255.;
    if(g.y<-.25) col=vec3(213.,221.,228.)/255.;
    vec2 d=vec2(min(abs(g.x-feet.x),abs(g.x-feet.y))/12.4,(g.y+2.92)/2.);
    if(dot(d,d)<1.)col=vec3(187.,197.,206.)/255.;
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
    body=program(bodyVS,bodyFS,'model scale paint hot decal1 decal2 radii hem cloth knuckle eyeL eyeR');
    edge=program(quadVS,edgeFS,'offset cm feet profile');
    resolve=program(quadVS,resolveFS,'quarterPixel');
    vertex=buffer(geo.xyz);
    index=buffer(geo.indices,gl.ELEMENT_ARRAY_BUFFER);
    triangle=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
    mask=target(true);ink=target(false);
  }
  function draw(frame=0,turn=0){
    last=[frame,turn];
    if(lost||!canvas.width||!canvas.height)return;
    const w=canvas.width,h=canvas.height;
    // Limit the two supersampled buffers on Retina devices.
    const factor=Math.min(2,limit/Math.max(w,h),Math.sqrt(3600000/(w*h)));
    const W=max(1,Math.round(w*factor)),H=max(1,Math.round(h*factor));
    if(width!==W||height!==H){
      width=W;height=H;mask.resize();ink.resize();
    }
    const ch=max(222.55,100*h/w),cw=ch*w/h;
    const a=turn*rad, right=[cos(a),-sin(a),0], eye=[sin(a),cos(a),0];
    const center=ch*.356;
    const project=p=>[dot(right,p),p[2]-center];
    const {hip,lean,gaze,shoulder,weight,sides}=goblet(frame);
    gl.bindFramebuffer(gl.FRAMEBUFFER,mask.fb);
    gl.viewport(0,0,W,H);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.useProgram(body.prog);
    gl.uniform2f(body.scale,2/cw,2/ch);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    let far=0,quad,glute,thighEnd,sleeveEnd,ankleEnd,palm;
    const shade=k=>colors[k].length===1?colors[k][0]:mix(colors[k][0],colors[k][1],far);
    const empty=[500,500,1,0,1,1];
    function paint(mesh,transform,key,part,patch=false) {
      const m=[];
      for(const p of transform) m.push(dot(p,right),p[2],dot(p,eye),0);
      m[13]-=center;m[15]=1;
      gl.uniformMatrix4fv(body.model,false,m);
      gl.uniform4f(body.paint,...shade(key),part/255);
      const q=patch?quad:empty,g=patch?glute:empty;
      gl.uniform4fv(body.decal1,q.slice(0,4));gl.uniform4fv(body.decal2,g.slice(0,4));
      gl.uniform4f(body.radii,q[4],q[5],g[4],g[5]);
      const trim=mesh==='thigh'?thighEnd:mesh==='upper'?sleeveEnd:mesh==='shoe'?ankleEnd:null;
      if(trim){
        gl.uniform4fv(body.hem,trim.slice(0,4));
        gl.uniform4f(body.cloth,...shade(trim[4]),trim[5]);
      }else gl.uniform4f(body.cloth,0,0,0,0);
      if(mesh==='lower')gl.uniform4fv(body.knuckle,palm);
      else gl.uniform4f(body.knuckle,0,0,0,0);
      for(const s of [-1,1]){
        const loc=s===1?body.eyeR:body.eyeL;
        if(mesh==='skull'){
          const visible=smooth(.06,.39,dot(eye,[.91,s*.43,0]));
          const p=at(head,gaze,6.3+1.25*smooth(0,.85,eye[0]),s*3.4,1);
          gl.uniform3f(loc,...project(p),visible*.95);
        }else gl.uniform3f(loc,0,0,0);
      }
      gl.uniform3fv(body.hot,shade('hot'));
      const [offset,count]=geo.meshes[mesh];
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
    }
    paint('shirt',fixed(hip,lean),'shirt',1);
    paint('waist',fixed(hip,lean),'shorts',14);
    const head=at(shoulder,gaze,0,0,22.5);
    const face=(x=0,y=0,z=0)=>fixed(at(head,gaze,x,y,z),gaze);
    paint('neck',fixed(shoulder,gaze),'neck',2);
    paint('skull',face(),'skin',2);
    paint('hair',face(),'hair',2);
    paint('nose',face(),'skin',2);
    for(const s of [-1,1]){
      paint('ear',face(-1.72,s*9.65,-.98),'skin',2);
    }
    paint('shaft',fixed(weight,lean),'steel',13);
    for(const sign of [-1,1]){
      const db=fixed(weight,lean+90-90*sign);
      paint('plate',db,'iron',11);paint('rim',db,'rim',12);
    }
    for(const {s,h,ankle,knee,elbow,hand,wrist,sh,toe,lateral} of sides){
      const i=s===1?0:1;
      far=smooth(.12,.87,-s*eye[1]);
      const thigh=axis(h,add(knee,h,-1),toe);
      const shin=axis(knee,add(ankle,knee,-1),toe);
      // Project the anatomical landmarks, then paint the ovals only on
      // visible fragments of the associated part, across fabric boundaries.
      const decal=(p,dir,len,r)=>[...project(p),...unit([dot(dir,right),dir[2]]),len,r];
      const side=abs(eye[1]);
      const end=(start,stop,t,color,r)=>[...project(mix(start,stop,t)),
        ...unit(add(project(stop),project(start),-1)),color,r];
      thighEnd=end(h,knee,.56,'shorts',8.4);
      sleeveEnd=end(sh,elbow,.42,'shirt',5.7);
      palm=[...project(hand),fist,(7+i)/255];

      quad=decal(add(mix(h,knee,.56),thigh[0],3.1),thigh[2],
        sqrt(25+215*max(0,1-dot(thigh[2],eye)**2)),(5-.8*side));
      glute=decal(at(h,lean,-4.25,0,-1.95),up(lean-10),8.15,5.1);
      const scaleSpot=(spot,t)=>{
        spot[4]*=t;spot[5]*=t;return t<.03?empty:spot;
      };
      quad=scaleSpot(quad,smooth(-.49,-.06,eye[0]));
      glute=scaleSpot(glute,smooth(.48,.04,eye[0]));
      paint('thigh',thigh,'skin',3+i,true);
      paint('shorts',thigh,'shorts',3+i,true);
      paint('shin',shin,'skin',3+i);
      paint('calf',axis(add(mix(knee,ankle,.3),shin[0],-1.9),shin[2],toe),'skin',3+i);
      ankleEnd=end(knee,ankle,1,'skin',-3.6);
      const foot=[toe,lateral,Z,ankle];
      paint('shoe',foot,'shoe',9+i);paint('sole',foot,'sole',9+i);
      const arm=axis(sh,add(elbow,sh,-1),Y);
      paint('upper',arm,'skin',5+i);paint('sleeve',arm,'shirt',5+i);

      paint('lower',axis(elbow,add(wrist,elbow,-1),Y),'skin',5+i);
      paint('fist',fixed(hand),'skin',7+i);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,ink.fb);
    gl.bindTexture(gl.TEXTURE_2D,mask.tex);gl.useProgram(edge.prog);
    const stroke=max(.5,ch/height*.8);
    gl.uniform2f(edge.offset,stroke/cw,stroke/ch);
    gl.uniform2f(edge.cm,cw,ch);
    gl.uniform1f(edge.profile,abs(eye[1]));
    gl.uniform2f(edge.feet,...sides.map(b=>dot(b.ankle,right)+1.2*dot(b.toe,right)));
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,w,h);gl.useProgram(resolve.prog);
    gl.uniform2f(resolve.quarterPixel,.25/w,.25/h);
    gl.bindTexture(gl.TEXTURE_2D,ink.tex);
    gl.drawArrays(gl.TRIANGLES,0,3);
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
const abs=Math.abs;
global.Coach3D={create,goblet};
// Node proof tooling reads the same mesh buffers and pose math as the GPU.
if(typeof module!=='undefined')module.exports={geometry,goblet,at,add,dot,up,forward,axis,unit,mul,fist,plate,fillet};
})(typeof window==='undefined'?globalThis:window);

