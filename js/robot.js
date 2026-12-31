/* Hero robot: the head turns left and right through real pictures. No picture is ever bent, stretched or blended.
   Every picture is handed to the graphics chip once; after that a turn only switches between them, so it cannot stall.
   Pointer on the robot itself: a soft circle reveals the black armour. */
(()=>{
const N=53,MID=26,FIRST=5,LAST=N-6; // the outermost pictures are softer and are not used
const cv=document.getElementById('robot');if(!cv)return;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,small=matchMedia('(pointer:coarse)').matches;
const src=(dir,i)=>`assets/robot/${dir}${String(i).padStart(2,'0')}.webp`;
const faces=[];
function face(i){if(!faces[i]){const im=faces[i]=new Image();im.onload=()=>last='';im.src=src('face/',i)}return faces[i]}
const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision mediump float;varying vec2 v;uniform sampler2D t,f;uniform float dark;uniform vec2 m;
void main(){
  vec4 c=texture2D(t,v);
  if(dark>0.&&c.a>0.001){
    vec3 k=c.rgb/c.a;
    float lum=dot(k,vec3(.299,.587,.114));
    float skin=texture2D(f,v).r;
    float light=smoothstep(.16,.36,k.b-k.r);
    vec3 armour=vec3(.035,.045,.065)+pow(lum,2.2)*vec3(.34,.37,.43);
    armour=mix(armour,vec3(.10,.55,1.),light);
    vec3 black=mix(armour,k,skin);
    vec2 d=(v-m)*vec2(1.,1.75);
    float r=dark*(1.-smoothstep(.30,.60,length(d)));
    c.rgb=mix(k,black,r)*c.a;
  }
  float fade=smoothstep(0.,.07,v.x)*smoothstep(0.,.07,1.-v.x)*smoothstep(0.,.14,1.-v.y);
  gl_FragColor=c*fade;
}`;
const gl=cv.getContext('webgl',{premultipliedAlpha:true,antialias:false});
const ctx=gl?null:cv.getContext('2d');
let U,tex=[],faceTex,faceShown=-1,last='';
const newTex=unit=>{const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,x);
  [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p[0],p[1]));return x};
const fill=img=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
function setup(){
  tex=[];faceShown=-1;last='';
  const sh=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);return s};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  faceTex=newTex(1);fill(new ImageData(1,1));
  gl.uniform1i(gl.getUniformLocation(pr,'f'),1);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  U={dark:gl.getUniformLocation(pr,'dark'),m:gl.getUniformLocation(pr,'m')};
}

/* pictures waiting to be handed over; phones get a slightly smaller copy to save memory */
const queue=[],kept=[],asked=[];
const scaler=small?Object.assign(document.createElement('canvas'),{width:432,height:756}):null;
function load(i){if(asked[i])return;asked[i]=true;const im=new Image();im.fetchPriority=i===MID?'high':'low';
  const done=()=>{queue.push([i,im]);next()},fail=()=>{asked[i]=false;next()};
  im.src=src('',i);im.decode?im.decode().then(done,()=>im.complete&&im.naturalWidth?done():fail()):(im.onload=done,im.onerror=fail)}
/* the front view first; the others only when the robot is actually on screen: every fourth angle first, then the gaps */
const order=[];for(const step of [4,2,1])for(let i=FIRST;i<=LAST;i+=step)if(i!==MID&&!order.includes(i))order.push(i);
let at=0,running=0,wanted=false;
function next(){running--;while(wanted&&running<4&&at<order.length){running++;load(order[at++])}}
const start=()=>{if(wanted)return;wanted=true;running=1;next()};
function upload(){const q=queue.shift();if(!q)return;const [i,im]=q;
  if(!gl){kept[i]=im;last='';return}
  let pic=im;if(scaler){const c=scaler.getContext('2d');c.clearRect(0,0,432,756);c.drawImage(im,0,0,432,756);pic=scaler}
  tex[i]=newTex(0);fill(pic);last=''}
if(gl){setup();
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();U=null});
  cv.addEventListener('webglcontextrestored',()=>{setup();asked.length=0;at=0;wanted=false;load(MID)})}
running=1;load(MID);

let movedAt=0,tiltAt=0,x=0,vx=0,ax=0,px=.5,py=.35,dk=0,over=false,used=false,then=0;
const clamp=v=>Math.max(-1,Math.min(1,v));
function point(e){
  const r=cv.getBoundingClientRect();if(!r.width)return;
  const hx=r.left+r.width*.5,dx=e.clientX-hx;
  ax=clamp(dx/Math.max(120,dx<0?hx:innerWidth-hx));
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  over=u>.12&&u<.88&&v>.06&&v<.97;used=true;movedAt=performance.now();
  if(over){px=u;py=v}
}
const rest=()=>{ax=0;over=false};
/* mouse and pen use pointer events; fingers use touch events, which keep coming while the page scrolls */
const mouse=e=>{if(e.pointerType!=='touch')point(e)};
addEventListener('pointermove',mouse,{passive:true});
addEventListener('pointerdown',mouse,{passive:true});
document.documentElement.addEventListener('mouseleave',rest);
for(const n of ['touchstart','touchmove'])addEventListener(n,e=>point(e.touches[0]),{passive:true});
for(const n of ['touchend','touchcancel'])addEventListener(n,()=>over=false,{passive:true});

/* on phones the head also follows how the device is turned (where the browser allows it without asking) */
let base=null;
if(!still&&small)addEventListener('deviceorientation',e=>{
  if(e.gamma===null||performance.now()-movedAt<2500)return;
  if(base===null)base=e.gamma;
  const g=e.gamma-base;base+=g*.004;
  if(Math.abs(g)>4){ax=clamp(g/28);used=true;tiltAt=performance.now()}
},{passive:true});

const ready=k=>gl?tex[k]:kept[k];
const nearest=i=>{for(let d=0;d<N;d++){if(ready(i-d))return i-d;if(ready(i+d))return i+d}return -1};
function loop(t){
  requestAnimationFrame(loop);
  const dt=Math.min(.05,(t-then)/1000)||.016;then=t;
  if(/\bin-(app|blog)\b/.test(document.body.className)||gl&&!U)return;
  const r=cv.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)return;
  upload();
  if(document.readyState==='complete')start();
  // left alone for a while, the head looks slowly from side to side
  if(!still&&!over&&(!used||t-movedAt>4500&&t-tiltAt>4500))ax=Math.sin(t/3000)*.35;
  // a damped spring: starts gently, arrives without overshooting, same speed on every screen
  vx+=(48*(ax-x)-14*vx)*dt;x+=vx*dt;
  dk+=((over?1:0)-dk)*(1-Math.pow(.001,dt));if(dk<.01)dk=0;
  const i=nearest(Math.max(FIRST,Math.min(LAST,Math.round(MID+x*(MID-FIRST)))));
  if(i<0)return;
  const key=[i,dk.toFixed(2),dk?px.toFixed(3)+py.toFixed(3):''].join();
  if(key===last)return;last=key;
  if(!gl){ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(kept[i],0,0,cv.width,cv.height);return}
  if(dk){const m=face(i);if(m.complete&&m.naturalWidth&&faceShown!==i){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,faceTex);fill(m);faceShown=i}}
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex[i]);
  gl.uniform1f(U.dark,faceShown>=0&&Math.abs(faceShown-i)<3?dk:0);gl.uniform2f(U.m,px,py);
  gl.viewport(0,0,cv.width,cv.height);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
}
requestAnimationFrame(loop);
})();
