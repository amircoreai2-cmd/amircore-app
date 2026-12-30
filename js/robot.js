/* Hero robot: transparent frames (head turn) drawn with WebGL.
   Pointer anywhere on the page: left/right picks the frame, up/down bends the head.
   Pointer on the robot itself: a soft circle reveals the black armour. */
(()=>{
const N=53,MID=26;
const cv=document.getElementById('robot');if(!cv)return;
const frames=[],faces=[];
function face(i){if(!faces[i]){const im=faces[i]=new Image();im.onload=()=>last='';im.src=`assets/robot/face/${String(i).padStart(2,'0')}.webp`}return faces[i]}
function load(i){if(frames[i])return frames[i];const im=new Image();im.src=`assets/robot/${String(i).padStart(2,'0')}.webp`;frames[i]=im;return im}
/* the front view first; the other angles only after the page is ready, coarse steps before fine ones */
const rest_=()=>{const slow=navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||''));
  const order=[];for(const step of slow?[6]:[6,3,1])for(let i=2;i<=N-3;i+=step)if(!order.includes(i))order.push(i);
  let n=0;const next=()=>{if(n>=order.length)return;const im=load(order[n++]);im.complete?next():(im.addEventListener('load',next),im.addEventListener('error',next))};
  for(let k=0;k<4;k++)next()};
load(MID);document.readyState==='complete'?rest_():addEventListener('load',rest_);
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;

const VS='attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS=`precision mediump float;varying vec2 v;uniform sampler2D t,f;uniform float tilt,dark;uniform vec2 m;
void main(){
  float head=1.-smoothstep(.50,.68,v.y);
  vec2 q=(v-vec2(.5,.34))*vec2(1./.24,1./.22);
  float face=exp(-dot(q,q));
  vec2 s=v;
  s.y-=tilt*(.024*head+.030*face);
  s.x+=(v.x-.5)*tilt*.05*head*(v.y-.34)*3.;
  vec4 c=texture2D(t,s);
  if(c.a>0.001){
    vec3 k=c.rgb/c.a;
    float lum=dot(k,vec3(.299,.587,.114));
    float skin=texture2D(f,s).r;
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
let U=null;
if(gl){
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
  if(gl.getProgramParameter(pr,gl.LINK_STATUS)){
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    [1,0].forEach(unit=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(x=>gl.texParameteri(gl.TEXTURE_2D,x[0],x[1]));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))});
    gl.uniform1i(gl.getUniformLocation(pr,'f'),1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    U={tilt:gl.getUniformLocation(pr,'tilt'),dark:gl.getUniformLocation(pr,'dark'),m:gl.getUniformLocation(pr,'m')};
  }
}
const ctx=U?null:cv.getContext('2d');

let movedAt=0,tiltAt=0,faceShown=-1,ax=0,ay=0,x=0,y=0,px=.5,py=.35,dk=0,over=false,used=false,shown=-1,last='';
const clamp=v=>Math.max(-1,Math.min(1,v));
function point(e){
  const r=cv.getBoundingClientRect();if(!r.width)return;
  const hx=r.left+r.width*.5,hy=r.top+r.height*.33,dx=e.clientX-hx,dy=e.clientY-hy;
  ax=clamp(dx/Math.max(120,dx<0?hx:innerWidth-hx));
  ay=clamp(dy/Math.max(120,dy<0?hy:innerHeight-hy));
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
  over=u>.12&&u<.88&&v>.06&&v<.97;used=true;movedAt=performance.now();
  if(over){px=u;py=v}
}
const rest=()=>{ax=ay=0;over=false};
addEventListener('pointermove',point,{passive:true});
addEventListener('pointerdown',point,{passive:true});
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')over=false},{passive:true});
addEventListener('pointercancel',rest,{passive:true});
document.documentElement.addEventListener('mouseleave',rest);
addEventListener('touchmove',e=>point(e.touches[0]),{passive:true});
addEventListener('touchend',()=>over=false,{passive:true});

/* on phones the head also follows how the device is held (where the browser allows it without asking) */
let base=null;
if(!still&&matchMedia('(pointer:coarse)').matches)addEventListener('deviceorientation',e=>{
  if(e.gamma===null||e.beta===null||performance.now()-movedAt<4500)return;
  if(!base)base={g:e.gamma,b:e.beta};
  const g=e.gamma-base.g,b=e.beta-base.b;base.g+=g*.01;base.b+=b*.01;
  if(Math.abs(g)>3||Math.abs(b)>3){ax=clamp(g/28);ay=clamp(b/28);used=true;tiltAt=performance.now()}
},{passive:true});
function loop(t){
  requestAnimationFrame(loop);
  if(document.body.classList.contains('in-app'))return;
  const r=cv.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
  // left alone for a while, the head looks around by itself
  if(!still&&!over&&(!used||t-movedAt>4500&&t-tiltAt>4500)){ax=Math.sin(t/2600)*.35;ay=Math.sin(t/3400)*.2}
  x+=(ax-x)*.085;y+=(ay-y)*.085;dk+=((over?1:0)-dk)*.1;
  let i=Math.round(MID+x*(MID-2));
  // fall back to the nearest frame that has already arrived
  const ready=k=>frames[k]&&frames[k].complete&&frames[k].naturalWidth;
  for(let d=0;d<N;d++){if(ready(i-d)){i-=d;break}if(ready(i+d)){i+=d;break}}
  if(!ready(i))return;
  const key=[i,y.toFixed(3),dk.toFixed(2),over?px.toFixed(3)+py.toFixed(3):''].join();
  if(key===last)return;last=key;
  if(U){
    if(over||dk>.01){const m=face(i);if(m.complete&&m.naturalWidth&&faceShown!==i){gl.activeTexture(gl.TEXTURE1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.activeTexture(gl.TEXTURE0);faceShown=i}}
    if(i!==shown){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frames[i]);shown=i}
    gl.uniform1f(U.tilt,y);gl.uniform1f(U.dark,faceShown>=0&&Math.abs(faceShown-i)<3?dk:0);gl.uniform2f(U.m,px,py);
    gl.viewport(0,0,cv.width,cv.height);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }else if(ctx){ctx.clearRect(0,0,cv.width,cv.height);ctx.drawImage(frames[i],0,y*14,cv.width,cv.height)}
}
requestAnimationFrame(loop);
})();
