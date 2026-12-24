/* Everything you see: arena, sky, other players, first-person gun, effects. */
(function(){
'use strict';
const T=THREE,W=window.World,V3=T.Vector3,Q=T.Quaternion,PI=Math.PI;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const lin=c=>new T.Color(c).convertSRGBToLinear();
const INK='#14232d',MUS='#f4b52c',RED='#e5482d',CREAM='#efe8da';
let renderer,scene,camera,gunScene,gunCam,sun,brkMeshes={},screenCtx,screenTex,ribbonTex;

/* ---------- textures ---------- */
function cv(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);return c}
function tex(w,h,f,o){const t=new T.CanvasTexture(cv(w,h,f));t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;Object.assign(t,o);return t}
let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
function speck(g,w,h,n,a,dark){for(let i=0;i<n;i++){g.fillStyle=(rnd()<dark?'rgba(0,0,0,':'rgba(255,255,255,')+(rnd()*a)+')';const s=1+rnd()*2;g.fillRect(rnd()*w,rnd()*h,s,s)}}
function stain(g,w,h,n,a){for(let i=0;i<n;i++){const x=rnd()*w,y=rnd()*h,r=30+rnd()*120,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(30,25,20,'+a*rnd()+')');q.addColorStop(1,'rgba(30,25,20,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}}
const FONT='"Barlow Condensed","Bahnschrift","Arial Narrow",sans-serif';
function mats(){
  const M=(map,r,m,o)=>new T.MeshStandardMaterial(Object.assign({map,roughness:r,metalness:m||0,vertexColors:true,envMapIntensity:.55},o));
  return{
   floor:{s:4,m:M(tex(512,512,(g,w,h)=>{g.fillStyle='#6d7f89';g.fillRect(0,0,w,h);stain(g,w,h,14,.16);speck(g,w,h,5000,.12,.6);g.strokeStyle='rgba(20,30,36,.35)';g.lineWidth=3;g.strokeRect(0,0,w,h);g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=2;g.strokeRect(4,4,w-8,h-8)}),.72)},
   wall:{s:10,m:M(tex(1024,1024,(g,w,h)=>{const y=v=>h-v*h/10;g.fillStyle=CREAM;g.fillRect(0,0,w,h);g.fillStyle=INK;g.fillRect(0,y(3),w,h);g.fillStyle=MUS;g.fillRect(0,y(3.25),w,h*.025);
     stain(g,w,h,16,.1);speck(g,w,h,5000,.08,.6);g.strokeStyle='rgba(20,30,36,.28)';g.lineWidth=3;for(let i=0;i<5;i++){g.beginPath();g.moveTo(i*w/5,0);g.lineTo(i*w/5,h);g.stroke()}for(const v of[1.5,5.1,6.8,8.4]){g.beginPath();g.moveTo(0,y(v));g.lineTo(w,y(v));g.stroke()}}),.8)},
   conc:{s:3,m:M(tex(512,512,(g,w,h)=>{g.fillStyle='#c9c0b0';g.fillRect(0,0,w,h);stain(g,w,h,16,.16);speck(g,w,h,6000,.1,.6);g.strokeStyle='rgba(60,50,40,.3)';g.lineWidth=3;g.strokeRect(0,0,w,h);g.fillStyle='rgba(60,50,40,.35)';for(const x of[40,w-40])for(const y of[40,h-40]){g.beginPath();g.arc(x,y,6,0,7);g.fill()}}),.85)},
   deck:{s:2,m:M(tex(512,512,(g,w,h)=>{g.fillStyle='#c9bfae';g.fillRect(0,0,w,h);for(let i=0;i<4;i++){g.fillStyle=['#c4b9a6','#d0c7b7','#bfb4a1','#cbc1af'][i];g.fillRect(i*w/4,0,w/4,h);g.fillStyle='rgba(40,30,20,.4)';g.fillRect(i*w/4,0,3,h)}stain(g,w,h,8,.12);speck(g,w,h,4000,.09,.6)}),.8)},
   ink:{s:2,m:M(tex(256,256,(g,w,h)=>{g.fillStyle='#22404c';g.fillRect(0,0,w,h);speck(g,w,h,1800,.07,.5);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=3;g.strokeRect(0,0,w,h)}),.5,.25)},
   red:{s:2,m:M(tex(512,512,(g,w,h)=>{g.fillStyle=RED;g.fillRect(0,0,w,h);g.fillStyle='#f3ead9';g.save();g.translate(w/2,h/2);g.rotate(-.6);g.fillRect(-w,-34,w*2,68);g.restore();stain(g,w,h,6,.1);speck(g,w,h,3000,.08,.6)}),.62)},
   brk:{s:0,m:M(tex(256,256,(g,w,h)=>{g.fillStyle='#dfa125';g.fillRect(0,0,w,h);g.fillStyle=MUS;g.fillRect(10,10,w-20,h-20);g.strokeStyle='rgba(90,50,0,.4)';g.lineWidth=3;g.strokeRect(10,10,w-20,h-20);g.strokeStyle='rgba(120,70,0,.3)';g.lineWidth=5;g.beginPath();g.moveTo(24,24);g.lineTo(w-24,h-24);g.moveTo(w-24,24);g.lineTo(24,h-24);g.stroke();speck(g,w,h,1600,.1,.6)}),.75)},
   crate:{s:0,m:M(tex(256,256,(g,w,h)=>{g.fillStyle=MUS;g.fillRect(0,0,w,h);g.fillStyle='#c98a17';for(let i=1;i<5;i++)g.fillRect(i*w/5-2,0,4,h);g.fillStyle='#e8a721';g.fillRect(0,0,w,30);g.fillRect(0,h-30,w,30);g.fillRect(0,0,30,h);g.fillRect(w-30,0,30,h);g.strokeStyle='rgba(90,50,0,.5)';g.lineWidth=3;g.strokeRect(1,1,w-2,h-2);g.strokeRect(30,30,w-60,h-60);speck(g,w,h,1500,.1,.6)}),.75)},
   wood:{s:0,m:M(tex(256,256,(g,w,h)=>{g.fillStyle='#4b7683';g.fillRect(0,0,w,h);g.strokeStyle='#36606d';g.lineWidth=16;g.strokeRect(8,8,w-16,h-16);g.fillStyle=CREAM;g.font='800 90px '+FONT;g.textAlign='center';g.textBaseline='middle';g.fillText('▲',w/2,h/2);speck(g,w,h,1500,.08,.6)}),.65,.1)},
   cont:{s:2,m:M(tex(256,256,(g,w,h)=>{for(let i=0;i<8;i++){const q=g.createLinearGradient(i*32,0,i*32+32,0);q.addColorStop(0,'#a8301b');q.addColorStop(.35,'#e35339');q.addColorStop(.65,'#d8452c');q.addColorStop(1,'#96290f');g.fillStyle=q;g.fillRect(i*32,0,32,h)}stain(g,w,h,8,.18);speck(g,w,h,1500,.08,.7)}),.6,.15)},
   ramp:{s:4,m:M(tex(512,512,(g,w,h)=>{g.fillStyle='#e8dfce';g.fillRect(0,0,w,h);g.strokeStyle='#2c5361';g.lineWidth=34;for(let i=-1;i<3;i++){g.beginPath();g.moveTo(w*.2,h*(.5*i+.5));g.lineTo(w*.5,h*(.5*i+.3));g.lineTo(w*.8,h*(.5*i+.5));g.stroke()}g.fillStyle=RED;g.fillRect(0,0,22,h);g.fillRect(w-22,0,22,h);stain(g,w,h,8,.12);speck(g,w,h,3500,.09,.6)}),.7)},
   truss:{s:1.4,m:M(tex(128,128,(g,w,h)=>{g.fillStyle='#1b2d36';g.fillRect(0,0,w,h);g.strokeStyle='#6d8791';g.lineWidth=12;g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke();g.lineWidth=16;g.strokeRect(0,0,w,h)}),.5,.4)},
   screen:{s:1,m:M(null,.6,.2,{color:lin(INK)})}}}

/* ---------- arena ---------- */
function boxGeo(s,sc,out){ // world-sized texture coordinates; lower corners darkened as soft contact shade
  const X=[s.x0,s.x1],Y=[s.y0,s.y1],Z=[s.z0,s.z1],top=s.kind==='ramp'?(x,z)=>W.hAt(s,x,z):()=>s.y1;
  const F=[[[1,0,1],[1,0,0],[1,1,0],[1,1,1],[1,0,0]],[[0,0,0],[0,0,1],[0,1,1],[0,1,0],[-1,0,0]],[[0,1,1],[1,1,1],[1,1,0],[0,1,0],[0,1,0]],[[0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,-1,0]],[[0,0,1],[1,0,1],[1,1,1],[0,1,1],[0,0,1]],[[1,0,0],[0,0,0],[0,1,0],[1,1,0],[0,0,-1]]];
  const b=out.p.length/3;let k=0;
  for(const f of F){const n=f[4].slice();if(n[1]===1&&s.kind==='ramp'){const l=Math.hypot(s.gx,1,s.gz);n[0]=-s.gx/l;n[1]=1/l;n[2]=-s.gz/l}
    const uv=[[0,0],[1,0],[1,1],[0,1]];
    for(let i=0;i<4;i++){const c=f[i],x=X[c[0]],z=Z[c[2]],y=c[1]?top(x,z):Y[0];out.p.push(x,y,z);out.n.push(...n);
      let u,v;if(sc){if(s.kind==='ramp'&&f[4][1]===1){const al=s.gx?x*Math.sign(s.gx):z*Math.sign(s.gz),ac=s.gx?z-s.z0:x-s.x0;u=ac/sc;v=al/sc}else if(f[4][1])u=x/sc,v=z/sc;else u=(f[4][0]?z:x)/sc,v=y/sc}else{u=uv[i][0];v=uv[i][1]}
      out.u.push(u,v);const d=f[4][1]===1?1:f[4][1]===-1?.6:c[1]?1:s.y0<.1?.62:.8;out.c.push(d,d,d)}
    const q=b+k*4;out.i.push(q,q+1,q+2,q,q+2,q+3);k++}}
function geo(o){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(o.u,2));g.setAttribute('color',new T.Float32BufferAttribute(o.c,3));g.setIndex(o.i);return g}
function arena(){
  const M=mats(),G={};
  for(const s of W.solids){const m=M[s.mat],o=G[s.mat]||(G[s.mat]={p:[],n:[],u:[],c:[],i:[]});if(s.max){s.vi=o.p.length;s.mesh=s.mat}boxGeo(s,m.s,o)}
  for(const k in G){const me=new T.Mesh(geo(G[k]),M[k].m);me.castShadow=k!=='floor';me.receiveShadow=true;scene.add(me);if(W.solids.some(s=>s.max&&s.mat===k)){me.userData.orig=new Float32Array(G[k].p);me.frustumCulled=false;brkMeshes[k]=me}}
  // painted floor
  const paint=tex(2048,1536,(g,w,h)=>{const k=w/64;g.translate(w/2,h/2);g.scale(k,k);g.lineWidth=.22;g.strokeStyle='rgba(244,238,226,.85)';g.beginPath();g.arc(0,0,11.5,0,7);g.stroke();
    for(const s of[1,-1]){g.fillStyle=s>0?'rgba(229,72,45,.85)':'rgba(44,83,97,.9)';g.fillRect(s>0?26.4:-32,-7,5.6,14);g.strokeRect(s>0?26.4:-32,-7,5.6,14);
      g.save();g.rotate(s>0?0:PI);g.fillStyle='rgba(244,238,226,.8)';g.font='900 italic 3.6px '+FONT;g.textAlign='center';g.fillText('SLIPSHOT',3,15.6);g.restore();
      g.beginPath();g.moveTo(s*13,-24);g.lineTo(s*13,24);g.stroke()}},{});
  const pl=new T.Mesh(new T.PlaneGeometry(64,48),new T.MeshStandardMaterial({map:paint,transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,depthWrite:false}));pl.rotation.x=-PI/2;pl.position.y=.006;pl.receiveShadow=true;scene.add(pl);
  // jump pads
  for(const d of W.pads){const g=new T.Group();g.position.set(d.x,d.y,d.z);
    const a=new T.Mesh(new T.CylinderGeometry(1.15,1.3,.1,40),new T.MeshStandardMaterial({color:lin(INK),roughness:.4,metalness:.4}));a.position.y=.05;g.add(a);
    const r=new T.Mesh(new T.TorusGeometry(.92,.07,8,48),new T.MeshBasicMaterial({color:lin('#4fe0d0')}));r.rotation.x=PI/2;r.position.y=.11;g.add(r);
    const c=new T.Mesh(new T.CylinderGeometry(.9,.9,1.6,40,1,true),new T.MeshBasicMaterial({color:lin('#4fe0d0'),transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,alphaMap:tex(4,64,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#000');q.addColorStop(1,'#999');g.fillStyle=q;g.fillRect(0,0,w,h)},{encoding:T.LinearEncoding})}));c.position.y=.9;g.add(c);g.userData.ring=r;pads.push(g);scene.add(g)}
  // light ribbon round the walls
  ribbonTex=tex(2048,128,(g,w,h)=>{g.fillStyle='#0c171e';g.fillRect(0,0,w,h);g.font='900 italic 96px '+FONT;g.textBaseline='middle';const L=[['SLIPSHOT',CREAM],['SLIDE HARD',MUS],['KEEP MOVING',CREAM],['HIT FIRST',RED]];L.forEach((q,i)=>{g.fillStyle=q[1];g.fillText(q[0],i*w/4+40,h/2+6)})});
  const rm=(len,x,z,ry)=>{const t=ribbonTex,m=new T.Mesh(new T.PlaneGeometry(len,1.1),new T.MeshBasicMaterial({map:t}));const uv=m.geometry.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,uv.getX(i)*len/18);m.position.set(x,6,z);m.rotation.y=ry;scene.add(m)};
  rm(64,0,-23.96,0);rm(64,0,23.96,PI);rm(48,-31.96,0,PI/2);rm(48,31.96,0,-PI/2);
  // hanging scoreboard
  const sc=cv(512,280,()=>{});screenCtx=sc.getContext('2d');screenTex=new T.CanvasTexture(sc);screenTex.encoding=T.sRGBEncoding;
  for(let i=0;i<4;i++){const m=new T.Mesh(new T.PlaneGeometry(5,2.7),new T.MeshBasicMaterial({map:screenTex}));m.position.set(Math.sin(i*PI/2)*2.72,8.85,Math.cos(i*PI/2)*2.72);m.rotation.y=i*PI/2;scene.add(m)}
  // city and stands beyond the wall
  const bg=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:lin('#9fb6c0')}),90),m4=new T.Matrix4();sd=77;
  for(let i=0;i<90;i++){const a=i/90*PI*2+rnd()*.05,r=75+rnd()*70,h=14+rnd()*rnd()*70;m4.compose(new V3(Math.cos(a)*r,h/2-6,Math.sin(a)*r),new Q().setFromAxisAngle(new V3(0,1,0),rnd()*3),new V3(8+rnd()*12,h,8+rnd()*12));bg.setMatrixAt(i,m4)}bg.frustumCulled=false;scene.add(bg);
  const gr=new T.Mesh(new T.CircleGeometry(400,40),new T.MeshLambertMaterial({color:lin('#a9b8b8')}));gr.rotation.x=-PI/2;gr.position.y=-6;scene.add(gr);
}
const pads=[];
function setBroken(s){const m=brkMeshes[s.mesh],a=m.geometry.attributes.position,o=m.userData.orig;for(let i=0;i<72;i++)a.array[s.vi+i]=s.alive?o[s.vi+i]:0;a.updateRange={offset:0,count:-1};a.needsUpdate=true}
function refresh(){for(const s of W.solids)if(s.max)setBroken(s)}
let lastScreen='';
function board(a,b,mid){const k=a+'|'+b+'|'+mid;if(k===lastScreen||!screenCtx)return;lastScreen=k;const g=screenCtx;g.fillStyle='#0c171e';g.fillRect(0,0,512,280);g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=MUS;g.fillRect(0,0,512,8);g.font='900 italic 190px '+FONT;g.fillStyle=CREAM;g.fillText(a,120,135);g.fillStyle=RED;g.fillText(b,392,135);g.fillStyle=CREAM;g.font='800 60px '+FONT;g.fillText('–',256,125);g.font='800 44px '+FONT;g.fillStyle=MUS;g.fillText(mid,256,246);screenTex.needsUpdate=true}

function sky(){
  const c=tex(16,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#3f86b8');q.addColorStop(.3,'#7fb6d3');q.addColorStop(.47,'#d5e4e2');q.addColorStop(.5,'#f3e6cf');q.addColorStop(1,'#cfd3cb');g.fillStyle=q;g.fillRect(0,0,w,h)});
  const m=new T.Mesh(new T.SphereGeometry(420,32,20),new T.MeshBasicMaterial({map:c,side:T.BackSide,fog:false,depthWrite:false}));m.renderOrder=-10;return m}

/* ---------- how much to draw ----------
   0 everything, 1 fewer pixels and a smaller shadow map, 2 no shadows, 3 plain light and fewer pixels again, 4 half as many each way */
let lvl=0;
const MOST=[8.3e6,4e6,2.1e6,1.1e6,.5e6],PLAIN=`
varying vec3 vViewPosition;
#ifndef FLAT_SHADED
varying vec3 vNormal;
#endif
uniform vec3 diffuse,emissive;uniform float opacity;
#include <common>
#include <packing>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <emissivemap_pars_fragment>
#include <bsdfs>
#include <fog_pars_fragment>
#include <lights_pars_begin>
void main(){
vec4 diffuseColor=vec4(diffuse,opacity);vec3 totalEmissiveRadiance=emissive;
#include <map_fragment>
#include <color_fragment>
#include <alphatest_fragment>
#include <normal_fragment_begin>
#include <emissivemap_fragment>
vec3 li=vec3(.3,.32,.33);
#if NUM_HEMI_LIGHTS > 0
li+=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5*dot(normal,hemisphereLights[0].direction)+.5);
#endif
#if NUM_DIR_LIGHTS > 0
li+=directionalLights[0].color*max(0.,dot(normal,directionalLights[0].direction));
#endif
gl_FragColor=vec4(diffuseColor.rgb*li+totalEmissiveRadiance,diffuseColor.a);
#include <tonemapping_fragment>
#include <encodings_fragment>
#include <fog_fragment>
}
`;
T.ShaderLib.standard.fragmentShader='#ifdef PLAIN\n'+PLAIN+'\n#else\n'+T.ShaderLib.standard.fragmentShader+'\n#endif\n';
const paints=(o,f)=>o.traverse(q=>{if(q.material)(Array.isArray(q.material)?q.material:[q.material]).forEach(f)});
function plain(m){if(!m.isMeshStandardMaterial)return;const on='PLAIN'in m.defines;if(on===lvl>2)return;if(on)delete m.defines.PLAIN;else m.defines.PLAIN='';m.needsUpdate=true}
function quality(n){n=clamp(n|0,0,4);if(n===lvl)return;const o=lvl;lvl=n;
  if((o<1)!==(n<1)){sun.shadow.mapSize.setScalar(n?1536:3072);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  if((o<2)!==(n<2)){sun.castShadow=renderer.shadowMap.enabled=n<2;paints(scene,m=>{m.needsUpdate=true})}
  if((o<3)!==(n<3)){for(const g of[scene,gunScene,...Object.values(master).map(m=>m.g)])paints(g,plain)}
  size()}
/* What draws the picture: the name of the graphics card, and whether the browser does without one, which is ten times slower or worse */
function who(){let card='',soft=false;
  try{const g=document.createElement('canvas').getContext('webgl');const e=g.getExtension('WEBGL_debug_renderer_info'),s=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)||'');
    soft=/swiftshader|basic render|llvmpipe|softpipe|software/i.test(s);const m=/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.+?)(?: \(0x| Direct3D| OpenGL|, |\)$)/.exec(s);card=(m?m[1]:s).slice(0,60);
    const x=g.getExtension('WEBGL_lose_context');if(x)x.loseContext()}catch(e){}
  return{card,soft,weak:/\b(U?HD|Iris)\b.*Graphics|Radeon(\(TM\))? (Vega \d+ |\d+M )?Graphics/i.test(card)}} // weak: built into the processor

/* ---------- set-up ---------- */
function init(canvas,few){
  renderer=new T.WebGLRenderer({canvas,antialias:!few,powerPreference:'high-performance'});renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.autoClear=false;
  scene=new T.Scene();scene.fog=new T.Fog(lin('#cfdedd'),50,230);camera=new T.PerspectiveCamera(75,1,.05,600);camera.rotation.order='YXZ';
  const sk=sky();scene.add(sk);V.sky=sk;
  const pm=new T.PMREMGenerator(renderer),es=new T.Scene();es.add(sky());const env=pm.fromScene(es,0,.1,1000).texture;scene.environment=env;
  scene.add(new T.HemisphereLight(lin('#dcecf5'),lin('#8f8474'),.55));
  sun=new T.DirectionalLight(lin('#ffe9c6'),2.5);sun.position.set(-26,46,20);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);Object.assign(sun.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:5,far:110});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
  gunScene=new T.Scene();gunScene.environment=env;gunCam=new T.PerspectiveCamera(58,1,.01,10);
  gunScene.add(new T.HemisphereLight(lin('#eaf4fa'),lin('#8c8272'),.7));const gl=new T.DirectionalLight(lin('#ffe9c6'),2);gl.position.set(-1.5,3,1.5);gunScene.add(gl);V.gunSun=gl;
  arena();fx();guns();V.scene=scene;V.camera=camera;V.gunCam=gunCam;V.renderer=renderer;size();addEventListener('resize',size)}
function size(){const w=innerWidth,h=innerHeight;const d=devicePixelRatio||1,one=Math.min(d,1);
  renderer.setPixelRatio(Math.min([Math.min(d,2),Math.min(d*.85,1.1),.8*one,.7*one,.5*one][lvl],Math.sqrt(MOST[lvl]/Math.max(1,w*h))));renderer.setSize(w,h,false);camera.aspect=gunCam.aspect=w/h;camera.updateProjectionMatrix();gunCam.updateProjectionMatrix()}


/* ---------- other players ---------- */
const UP=.285,FO=.255,TH=.44,SH=.40,TOR=.95;
const mA=new T.Matrix4(),v=Array.from({length:12},()=>new V3()),qa=new Q(),qb=new Q();
function basis(y,z,out){const x=v[8].crossVectors(y,z).normalize(),zz=v[9].crossVectors(x,y);mA.makeBasis(x,y,zz);return out.setFromRotationMatrix(mA)}
function ik(up,lo,ax,ay,az,tx,ty,tz,a,b,hx,hy,hz){ // hx.. = which way the joint bends
  const d=v[0].set(tx-ax,ty-ay,tz-az);let L=d.length();const m=(a+b)*.998;if(L>m)L=m;d.normalize();
  const h=v[1].set(hx,hy,hz);h.addScaledVector(d,-h.dot(d)).normalize();
  const c=clamp((a*a+L*L-b*b)/(2*a*L),-1,1),s=Math.sqrt(1-c*c),e=v[2].copy(d).multiplyScalar(a*c).addScaledVector(h,a*s),t=v[3].copy(d).multiplyScalar(L);
  const f=v[4].copy(h);if(up.userData.arm)f.negate();
  const y1=v[5].copy(e).normalize().negate();basis(y1,f,qa);const y2=v[6].copy(t).sub(e).normalize().negate();basis(y2,f,qb);
  up.quaternion.copy(qa);lo.quaternion.copy(qa).invert().multiply(qb)}
/* One body of each kind is built once and never shown. Every player is a copy of it, sharing its shapes, materials and textures. */
const OUTFIT={them:'r6',mate:'cs2'},master={},spare={them:[],mate:[]};let gear;
function casters(bone){ // only parts that change the outline throw a shadow; straps and stripes would each cost a draw for nothing
  const all=new T.Box3(),b=new T.Box3(); // the body itself comes first in the list, what is worn on it after that
  for(const m of bone.children)if(m.isMesh){m.geometry.computeBoundingBox();b.copy(all).union(m.geometry.boundingBox);
    m.castShadow=!m.material.transparent&&(all.isEmpty()||b.min.distanceTo(all.min)>.03||b.max.distanceTo(all.max)>.03);if(m.castShadow)all.copy(b)}}
/* Teammates: every piece of clothing in teal, from deep to pale by how light it was. Enemies are a darker orange, so the two differ in brightness as well as in hue. */
const DEEP=lin('#088a84'),PALE=lin('#34dccb'),dyed=(l,c)=>c.copy(DEEP).lerp(PALE,l);
function teal(g){const c=new T.Color();
  g.traverse(o=>{const m=o.material;if(!o.isMesh||m.roughness!==.85&&m.roughness!==.55)return; // cloth and boots, not skin, hair or metal
    if(m.map&&m.map.image.width===1024){const s=m.map.image; // the jacket is a painted picture
      m.map=m.map.clone();m.map.image=cv(s.width,s.height,(x,w,h)=>{x.drawImage(s,0,0);const d=x.getImageData(0,0,w,h),p=d.data,L=[];for(let i=0;i<256;i++){dyed(i/255,c).convertLinearToSRGB();L.push([c.r*255,c.g*255,c.b*255])}
        for(let i=0;i<p.length;i+=4){const q=L[(p[i]*.3+p[i+1]*.59+p[i+2]*.11)|0];p[i]=q[0];p[i+1]=q[1];p[i+2]=q[2]}x.putImageData(d,0,0)});m.map.needsUpdate=true}
    else{const a=o.geometry.attributes.color;for(let i=0;i<a.count;i++){c.fromBufferAttribute(a,i);dyed(Math.pow(c.r*.21+c.g*.72+c.b*.07,.45),c);a.setXYZ(i,c.r,c.g,c.b)}}})}
function tools(){ // guns, muzzle flash, shield and rope, the same for both kinds
  const hold=new T.Group();hold.name='hold';
  for(const w of WEAPONS){const m=FP[w.id].clone();m.name=w.id;m.rotation.y=PI;m.visible=false;m.traverse(o=>{o.frustumCulled=true;if(o.isMesh)o.material=o.material.clone()});hold.add(m)} // shapes from the first-person guns, but own materials because that scene is lit differently
  const fl=new T.Mesh(new T.IcosahedronGeometry(.09,0),new T.MeshBasicMaterial({color:lin('#ffdf9a')}));fl.name='flash';fl.visible=false;hold.add(fl);
  const shield=new T.Mesh(new T.SphereGeometry(1,36,24),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:lin('#4fe0d0')}}, // clear in the middle, strong at the rim
    vertexShader:'varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform vec3 c;varying vec3 n,e;void main(){float r=1.-abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(c,.16+.74*r*r);\n#include <encodings_fragment>\n}'}));shield.name='shield';shield.visible=false;
  const rope=new T.Mesh(new T.CylinderGeometry(.018,.018,1,6),new T.MeshBasicMaterial({color:lin('#4fe0d0')}));rope.visible=false;rope.frustumCulled=false;
  return{hold,shield,rope}}
function model(kind){if(master[kind])return master[kind];gear=gear||tools();
  const g=ZPeople.build(OUTFIT[kind]),J=g.userData.people.J;g.userData={}; // it points at live objects, which clone() would try to write out as text
  for(const n in J){J[n].name=n;casters(J[n])}for(const s of[1,-1])J['upper'+s].userData.arm=true;if(kind==='mate')teal(g);
  J.torso.add(gear.hold.clone());g.add(gear.shield.clone());return master[kind]={g,names:Object.keys(J)}}
function fighter(kind){kind=OUTFIT[kind]?kind:'them';let o=spare[kind].pop();
  if(!o){const m=model(kind),g=m.g.clone(),of=n=>g.getObjectByName(n),J={},wm={};for(const n of m.names)J[n]=of(n);for(const w of WEAPONS)wm[w.id]=of(w.id);
    const p=Array.from({length:9},()=>new V3()),rope=gear.rope.clone();scene.add(g,rope); // p: head, neck, hips, then hip, knee, ankle of each leg
    o={kind,g,J,hold:of('hold'),wm,fl:of('flash'),shield:of('shield'),rope,mz:new V3(),pt:p,leg:[1,-1].map(d=>[J['thigh'+d],J['shin'+d],J['foot'+d]]),
      caps:[[p[0],p[0],.145,1],[p[1],p[2],.215,0],[p[3],p[4],.105,0],[p[4],p[5],.085,0],[p[6],p[7],.105,0],[p[7],p[8],.085,0]]}}
  paints(o.g,plain);o.g.visible=true;o.g.position.set(0,-60,0); // under the floor until the first pose
  return Object.assign(o,{ph:0,low:0,sl:0,air:0,flash:0,yaw:0,rec:0,rel:0,hb:[],muzzle:null})}
function free(o){const p=o&&spare[o.kind];if(!p||p.includes(o))return;o.g.visible=o.rope.visible=o.fl.visible=o.shield.visible=false;o.hb=[];p.push(o)}
const at=(out,j,x,y,z)=>out.set(x,y,z).applyMatrix4(j.matrixWorld);
function pose(o,s,dt){ // s: x,y,z,vx,vy,vz,yaw,pitch,h,ground,sliding,w,hook,reload,safe. Runs for every player every frame, so it makes no new objects
  const J=o.J,k=(r)=>1-Math.exp(-dt*r);
  const sp=Math.hypot(s.vx,s.vz),sy=Math.sin(s.yaw),cy=Math.cos(s.yaw);
  const fw=-s.vx*sy-s.vz*cy,rt=s.vx*cy-s.vz*sy,lx=-rt,lz=fw; // model space: +z ahead, +x their left
  o.low+=((s.h<1.5?1:0)-o.low)*k(16);o.sl+=((s.sliding?1:0)-o.sl)*k(14);o.air+=((s.ground?0:1)-o.air)*k(14);o.flash-=dt;o.rec*=Math.exp(-dt*14);
  o.g.position.set(s.x,s.y,s.z);o.g.rotation.y=s.yaw+PI;
  const amp=Math.min(.40,sp*.055),mv=clamp(sp/1.5,0,1)*(1-o.sl)*(1-o.air);o.ph=(o.ph+dt*(sp>.2?clamp(PI*sp/(2*Math.max(amp,.08)),4,17.5):0))%(PI*200);
  const bob=Math.abs(Math.sin(o.ph))*.045*mv,drop=-.04-.44*o.low*(1-o.sl)-.56*o.sl+bob*(1-o.low);
  J.root.position.y=drop;
  let sa=sp>1?clamp(Math.atan2(lx,lz),-1.5,1.5):0;const sla=sa*o.sl;
  J.pelvis.rotation.set(-.5*o.sl,sla*.7,0);
  const lean=clamp(lz*.02,-.1,.17)*(1-o.sl)+.24*o.low*(1-o.sl)-.30*o.sl+.1*o.air;
  J.torso.rotation.set(lean-s.pitch*.62,.12*(1-o.sl),clamp(-lx*.012,-.12,.12)*(1-o.sl));
  J.head.rotation.set(-lean-s.pitch*.35,-.12,0);
  const ux=sp>.2?lx/sp:0,uz=sp>.2?lz/sp:1;
  for(let i=0;i<2;i++){const d=i?-1:1,L=o.leg[i],p=o.ph+i*PI,sw=Math.cos(p)*amp*mv,li=Math.max(0,Math.sin(p));
    let x=.115*d+ux*sw,z=-.02+uz*sw+(o.low*(1-o.sl)*(d>0?.18:-.2)*(1-mv)),y=.095+li*.24*mv;
    x=lerp(x,.12*d,o.air);z=lerp(z,d>0?.24:-.22,o.air);y=lerp(y,d>0?.34:.2,o.air);
    const ca=Math.cos(sla),sn=Math.sin(sla),fz=d>0?.76:.26,fy=d>0?.13:.1,fx=d>0?.10:-.2;
    x=lerp(x,fx*ca+fz*sn,o.sl);z=lerp(z,-fx*sn+fz*ca,o.sl);y=lerp(y,fy,o.sl);
    ik(L[0],L[1],.095*d,.932,0,x,y-drop,z,TH,SH,sn*o.sl+.12*d,.25*o.sl,1);
    qa.copy(L[0].quaternion).multiply(L[1].quaternion).invert();L[2].quaternion.copy(qa);if(li*mv>.05||o.air>.3||o.sl>.3)L[2].rotateX(.45*Math.max(li*mv,o.air)-.6*o.sl)}
  // weapon and hands, in chest space
  for(const w of WEAPONS)o.wm[w.id].visible=w.id===WEAPONS[s.w].id;
  o.rel+=((s.reload?1:0)-o.rel)*k(10);const W0=WEAPONS[s.w],pis=W0.id==='cannon';
  o.hold.position.set(pis?-.05:-.125,(pis?.46:.385)-.12*o.rel,(pis?.47:.27)-o.rec*.06);o.hold.rotation.set(.35*o.rel-(s.pitch*.12)-o.rec*.12,-.12+.35*o.rel,0);o.hold.updateMatrix();
  const rh=v[10].set(-.02,-.02,-.075).applyMatrix4(o.hold.matrix),rx=rh.x,ry=rh.y,rz=rh.z,lh=v[10].set(pis?.04:.045,pis?-.045:-.03,(pis?-.05:.2)-.12*o.rel).applyMatrix4(o.hold.matrix);const hx=lh.x,hy=lh.y,hz=lh.z;
  ik(J['upper-1'],J['fore-1'],-.18,.47,-.008,rx,ry,rz,UP,FO,-.75,-.7,-.3);
  if(s.hook){ik(J.upper1,J.fore1,.18,.47,-.008,.3,.8,.5,UP,FO,.8,-.5,0)}else ik(J.upper1,J.fore1,.18,.47,-.008,hx,hy,hz,UP,FO,.6,-.8,0);
  const mz=o.wm[W0.id].userData.muzzle;o.fl.visible=o.flash>0;o.fl.position.set(0,mz.y,-mz.z+.08);o.fl.scale.setScalar(1+Math.random());
  const egg=o.shield;egg.visible=!!s.safe;if(s.safe){egg.position.y=lerp(.88,.6,o.low);egg.scale.set(lerp(.72,1,o.sl),lerp(1.04,.76,o.low),lerp(.72,1,o.sl))}
  o.g.updateMatrixWorld(true);
  // what bullets can hit comes straight from the drawn body. Good until the next pose of the same player
  const p=o.pt;at(p[0],J.head,0,.13,.015);at(p[1],J.torso,0,.46,0);at(p[2],J.pelvis,0,.02,0);for(let i=0;i<6;i++)at(p[3+i],o.leg[i/3|0][i%3],0,0,0);
  o.hb=o.caps;o.muzzle=o.mz.set(0,mz.y,-mz.z).applyMatrix4(o.hold.matrixWorld);
  if(s.hook)rod(o.rope,at(v[10],J.fore1,0,-.33,0),v[11].set(s.hook[0],s.hook[1],s.hook[2]),1);o.rope.visible=!!s.hook&&o.g.visible}
const YA=new V3(0,1,0),rv=new V3();
function rod(m,a,b,r){rv.subVectors(b,a);const l=rv.length()||.001;m.position.copy(a).addScaledVector(rv,.5);m.quaternion.setFromUnitVectors(YA,rv.divideScalar(l));m.scale.set(r,l,r);m.visible=true}
/* ray against a list of capsules: returns {t,head} */
function hitBody(hb,o,d,max){let best=null;
  for(const c of hb){const a=c[0],b=c[1],r=c[2],bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,ox=o.x-a.x,oy=o.y-a.y,oz=o.z-a.z;const bb=bx*bx+by*by+bz*bz;let t=-1;
    if(bb>1e-6){const bd=bx*d.x+by*d.y+bz*d.z,bo=bx*ox+by*oy+bz*oz,dd=ox*d.x+oy*d.y+oz*d.z,oo=ox*ox+oy*oy+oz*oz,A=bb-bd*bd,B=bb*dd-bo*bd,C=bb*oo-bo*bo-r*r*bb,h=B*B-A*C;
      if(h>=0&&A>1e-9){const q=(-B-Math.sqrt(h))/A,y=bo+q*bd;if(y>0&&y<bb&&q>0)t=q}}
    for(const e of bb>1e-6?[a,b]:[a]){const x=o.x-e.x,y=o.y-e.y,z=o.z-e.z,B=x*d.x+y*d.y+z*d.z,h=B*B-(x*x+y*y+z*z-r*r);if(h>=0){const q=-B-Math.sqrt(h);if(q>0&&(t<0||q<t))t=q}}
    if(t>0&&t<max&&(!best||t<best.t||(c[3]&&t<best.t+.12)))best={t:Math.min(t,best?best.t:t),head:!!c[3]||(best&&best.head&&t>=best.t-.02)}}
  return best}

/* ---------- first-person gun ---------- */
const FP={};let fpRoot,fpFlash,fpLight,hookRope,arms=[];
function guns(){
  fpRoot=new T.Group();gunScene.add(fpRoot);const bx=new T.Box3();
  for(const w of WEAPONS){const m=ZGuns.build(w.model);bx.setFromObject(m);m.userData.top=bx.max.y;m.visible=false;fpRoot.add(m);FP[w.id]=m;m.traverse(o=>{o.frustumCulled=false})}
  fpFlash=new T.Group();const fm=new T.MeshBasicMaterial({color:lin('#ffd27a'),transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false});
  for(let i=0;i<4;i++){const c=new T.Mesh(new T.ConeGeometry(.02,.13,5),fm);c.rotation.set(-PI/2,0,0);if(i){c.rotation.z=0;c.rotation.x=-PI/2+(i===1?.8:i===2?-.8:0);c.rotation.y=i===3?.8:0;c.scale.setScalar(.7)}c.position.z=-.05;fpFlash.add(c)}fpFlash.visible=false;fpRoot.add(fpFlash);
  const sl=new T.MeshStandardMaterial({color:lin('#2c5361'),roughness:.9}),gv=new T.MeshStandardMaterial({color:lin('#1d2226'),roughness:.8}),cu=new T.MeshStandardMaterial({color:lin(MUS),roughness:.7});
  for(let i=0;i<2;i++){const a=new T.Group(),f=new T.Mesh(new T.CylinderGeometry(.034,.052,.36,16),sl);f.position.y=-.27;const c=new T.Mesh(new T.CylinderGeometry(.0365,.0365,.022,16),cu);c.position.y=-.095;
    const p=new T.Mesh(new T.SphereGeometry(.040,14,10),gv);p.scale.set(.85,1.25,1);p.position.y=-.055;const n=new T.Mesh(new T.SphereGeometry(.018,10,8),gv);n.scale.set(1,2.2,1);n.position.set(i?.014:-.014,-.012,-.012);n.rotation.z=i?.5:-.5;a.add(f,c,p,n);
    for(let q=0;q<4;q++){const e=new T.Mesh(new T.SphereGeometry(.0125,8,6),gv);e.scale.set(1.9,1,1);e.position.set(i?.012:-.012,-.045+q*.021,-.034);a.add(e)}
    fpRoot.add(a);arms.push(a)}
  hookRope=new T.Mesh(new T.CylinderGeometry(.016,.016,1,6),new T.MeshBasicMaterial({color:lin('#4fe0d0')}));hookRope.visible=false;hookRope.frustumCulled=false;scene.add(hookRope)}
const vm={x:0,y:0,z:0,kick:0,swapY:0,bob:0,lagX:0,lagY:0,roll:0,ads:0,drop:0,low:0};
const aimAt=(a,x,y,z,tx,ty,tz)=>{a.position.set(x,y,z);rv.set(x-tx,y-ty,z-tz).normalize();a.quaternion.setFromUnitVectors(YA,rv)};
function gunFrame(s,dt){ // s: w,ads,speed,ground,sliding,dyaw,dpitch,reload(0..1 or -1),swap(0..1),flash,vy,visible,hook
  const k=r=>1-Math.exp(-dt*r),w=WEAPONS[s.w],m=FP[w.id];for(const q in FP)FP[q].visible=FP[q]===m;fpRoot.visible=s.visible;
  vm.ads+=((s.ads?1:0)-vm.ads)*k(20);vm.kick*=Math.exp(-dt*15);vm.lagX+=(clamp(s.dyaw*.9,-.09,.09)-vm.lagX)*k(12);vm.lagY+=(clamp(s.dpitch*.9,-.07,.07)-vm.lagY)*k(12);
  vm.roll+=((s.sliding?.42:0)-vm.roll)*k(11);vm.drop+=(clamp(-s.vy*.0035,-.035,.035)-vm.drop)*k(10);if(s.ground&&!s.sliding)vm.bob+=dt*s.speed*1.25;
  const hip=1-vm.ads,b=Math.min(1,s.speed/8)*(s.ground&&!s.sliding?1:0)*hip;vm.x+=(b-vm.x)*k(9);
  const rl=s.reload>=0?Math.sin(Math.min(1,s.reload)*PI):0,sw=s.swap>0?s.swap:0,top=m.userData.top;
  const pis=w.id==='cannon',bxz=lerp(pis?.145:.155,0,vm.ads),by=lerp(pis?-.145:-.185,-top+(w.sight||.004),vm.ads),bz=lerp(pis?-.44:-.40,w.adsZ||-.40,vm.ads);
  m.position.set(0,0,0);
  fpRoot.position.set(bxz+Math.sin(vm.bob)*.011*vm.x-vm.lagX*.35*(1-vm.ads*.8),by+Math.abs(Math.cos(vm.bob))*-.011*vm.x+vm.drop*hip-vm.lagY*.3*(1-vm.ads*.8)-sw*.24-rl*.09,bz+vm.kick*.055*(1-vm.ads*.45));
  fpRoot.rotation.set(vm.kick*.075*(1-vm.ads*.75)-sw*.7-rl*.35+vm.lagY*.5*hip,vm.lagX*.6*hip+rl*.3,(-vm.roll+rl*.45)*hip-vm.lagX*.5*hip);
  aimAt(arms[0],.004,-.03,.045,.12,-.36,.5);const g=w.grip||[0,-.005,-.24];arms[1].visible=true;const rr=rl;
  if(s.hook)aimAt(arms[1],-.26,.10,-.32,-.24,-.4,.2);else aimAt(arms[1],g[0]-.012-rr*.03,g[1]-.02-rr*.12,g[2]+rr*.1,-.24,-.42,.22);
  const mz=m.userData.muzzle;fpFlash.visible=s.flash;if(s.flash){fpFlash.position.set(mz.x,mz.y,mz.z-.03);fpFlash.rotation.z=Math.random()*6;fpFlash.scale.setScalar((w.id==='shotgun'||w.id==='cannon'?1.5:1)*(.8+Math.random()*.5))}
}
const kick=a=>{vm.kick=Math.min(2.2,vm.kick+a)};
function muzzleWorld(out,s){ // where the first-person muzzle appears, in world space
  const a=vm.ads;out.set(.13*(1-a),-.10-.0*a,-.75).applyQuaternion(camera.quaternion).add(camera.position);return out}
function rope(h){if(!h){hookRope.visible=false;return}const a=new V3(-.11,-.13,-.6).applyQuaternion(camera.quaternion).add(camera.position);rod(hookRope,a,v[11].set(h.x,h.y,h.z),1)}

/* ---------- effects ---------- */
const N=520,bits=[],trails=[],booms=[],nades=[],holes=[];let im,bi=0,ti=0,hi=0,flashL;
function fx(){
  im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.8}),N);im.frustumCulled=false;im.castShadow=true;im.instanceMatrix.setUsage(T.DynamicDrawUsage);const z=new T.Matrix4().makeScale(0,0,0);
  for(let i=0;i<N;i++){bits.push({l:0,p:new V3(),v:new V3(),r:new T.Euler(),w:new V3(),s:new V3(),g:18});im.setMatrixAt(i,z);im.setColorAt(i,new T.Color(1,1,1))}scene.add(im);
  for(let i=0;i<40;i++){const m=new T.Mesh(new T.CylinderGeometry(.013,.013,1,5),new T.MeshBasicMaterial({color:lin('#ffe2a0'),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));m.visible=false;m.frustumCulled=false;scene.add(m);trails.push({m,l:0})}
  const ht=tex(64,64,(g)=>{const q=g.createRadialGradient(32,32,2,32,32,30);q.addColorStop(0,'rgba(12,12,12,.95)');q.addColorStop(.3,'rgba(30,28,26,.7)');q.addColorStop(1,'rgba(40,36,32,0)');g.fillStyle=q;g.fillRect(0,0,64,64)});
  const hm=new T.MeshBasicMaterial({map:ht,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),hg=new T.PlaneGeometry(.13,.13);for(let i=0;i<90;i++){const m=new T.Mesh(hg,hm);m.visible=false;scene.add(m);holes.push(m)}
  flashL=new T.PointLight(lin('#ffc36b'),0,14,2);scene.add(flashL)}
function bit(x,y,z,vx,vy,vz,s,c,l,g){const b=bits[bi];b.p.set(x,y,z);b.v.set(vx,vy,vz);b.r.set(Math.random()*6,Math.random()*6,0);b.w.set((Math.random()-.5)*16,(Math.random()-.5)*16,0);Array.isArray(s)?b.s.set(...s):b.s.set(s,s,s);b.l=b.L=l;b.g=g===undefined?18:g;im.setColorAt(bi,c);im.instanceColor.needsUpdate=true;bi=(bi+1)%N}
const CM={brk:lin(MUS),crate:lin('#e8a721'),conc:lin('#d6cfc1'),red:lin(RED),floor:lin('#6d7f89'),wall:lin(CREAM),deck:lin('#c9bfae'),ink:lin('#2f5563'),cont:lin(RED),wood:lin('#4b7683'),ramp:lin(CREAM)},SP=lin('#ffd98a'),R=()=>Math.random()-.5;
function impact(p,n,s){const c=CM[s.mat]||CM.conc;for(let i=0;i<5;i++)bit(p.x+n.x*.04,p.y+n.y*.04,p.z+n.z*.04,n.x*3+R()*4,n.y*3+R()*4+1.5,n.z*3+R()*4,.02+Math.random()*.045,i<2?SP:c,.35+Math.random()*.3);
  if(!s.max){const h=holes[hi];hi=(hi+1)%holes.length;h.visible=true;h.position.set(p.x+n.x*.004,p.y+n.y*.004,p.z+n.z*.004);h.lookAt(p.x+n.x,p.y+n.y,p.z+n.z);h.rotateZ(Math.random()*6)}}
function blood(p,head){const c=head?lin('#fff3c4'):lin(RED);for(let i=0;i<(head?12:6);i++)bit(p.x,p.y,p.z,R()*6,R()*5+2,R()*6,.03+Math.random()*.04,c,.35+Math.random()*.2)}
function shatter(s){const c=CM[s.mat]||CM.conc,w=s.x1-s.x0,h=s.y1-s.y0,d=s.z1-s.z0;for(let i=0;i<16;i++){const q=.12+Math.random()*.32;bit(s.x0+Math.random()*w,s.y0+Math.random()*h,s.z0+Math.random()*d,R()*6,R()*4+2,R()*6,[Math.min(q,w),q*(.6+Math.random()),Math.min(q,d)],c,1.1+Math.random()*1.2)}}
function burst(x,y,z){const cs=[lin(RED),lin(MUS),lin(CREAM),lin('#4fe0d0')];for(let i=0;i<70;i++)bit(x+R()*.5,y+.2+Math.random()*1.4,z+R()*.5,R()*9,Math.random()*8+1,R()*9,.05+Math.random()*.11,cs[i%4],1.2+Math.random()*1.4)}
const TR={me:lin('#ffe2a0'),them:lin('#ff9a7a'),mate:lin('#5ff0de')};
function trail(a,b,who){const t=trails[ti];ti=(ti+1)%trails.length;t.a=a.clone();t.b=b.clone();t.d=a.distanceTo(b);t.l=t.L=clamp(t.d/260,.04,.13);t.m.material.color.copy(TR[who===true?'me':who]||TR.them)}
function boom(x,y,z){const m=new T.Mesh(new T.IcosahedronGeometry(1,2),new T.MeshBasicMaterial({color:lin('#ffcf70'),transparent:true,depthWrite:false,blending:T.AdditiveBlending})),r=new T.Mesh(new T.TorusGeometry(1,.05,6,40),new T.MeshBasicMaterial({color:lin(CREAM),transparent:true,depthWrite:false}));r.rotation.x=PI/2;m.position.set(x,y,z);r.position.set(x,y,z);scene.add(m,r);booms.push({m,r,t:0});
  for(let i=0;i<34;i++)bit(x,y,z,R()*18,Math.random()*10,R()*18,.05+Math.random()*.12,i%3?SP:CM.ink,.5+Math.random()*.7);flashL.position.set(x,y+.5,z);flashL.intensity=14}
const nadeGeo=new T.IcosahedronGeometry(.11,1);
function nade(id){const m=new T.Mesh(nadeGeo,new T.MeshStandardMaterial({color:lin(MUS),emissive:lin('#b34a10'),roughness:.4}));m.castShadow=true;plain(m.material);scene.add(m);nades.push(m);return m}
function drop(m){scene.remove(m);m.material.dispose();const i=nades.indexOf(m);if(i>=0)nades.splice(i,1)}
const E=new T.Euler(),bm=new T.Matrix4(),bs=new V3();
function fxFrame(dt,t){let any=false;
  for(let i=0;i<N;i++){const b=bits[i];if(b.l<=0){if(b.on){b.on=false;bm.makeScale(0,0,0);im.setMatrixAt(i,bm)}continue}b.on=any=true;b.l-=dt;b.v.y-=b.g*dt;b.p.addScaledVector(b.v,dt);
    if(b.p.y<b.s.y*.5&&b.p.y>-1){b.p.y=b.s.y*.5;b.v.y*=-.3;b.v.x*=.7;b.v.z*=.7;b.w.multiplyScalar(.6)}b.r.x+=b.w.x*dt;b.r.y+=b.w.y*dt;qa.setFromEuler(b.r);bs.copy(b.s).multiplyScalar(Math.min(1,b.l*4));bm.compose(b.p,qa,bs);im.setMatrixAt(i,bm)}im.visible=any;if(any)im.instanceMatrix.needsUpdate=true;
  for(const q of trails){if(!(q.l>0)){q.m.visible=false;continue}q.l-=dt;const u=1-Math.max(0,q.l)/q.L,h=Math.min(1,u*1.5+.25),a=Math.max(0,h-.45);v[0].lerpVectors(q.a,q.b,a);v[1].lerpVectors(q.a,q.b,h);rod(q.m,v[0].clone(),v[1].clone(),1);q.m.material.opacity=.9*(1-u*.7)}
  for(let i=booms.length-1;i>=0;i--){const b=booms[i];b.t+=dt;const u=b.t/.38;if(u>=1){scene.remove(b.m,b.r);b.m.material.dispose();b.r.material.dispose();b.m.geometry.dispose();b.r.geometry.dispose();booms.splice(i,1);continue}b.m.scale.setScalar(.6+3.1*Math.pow(u,.4));b.m.material.opacity=(1-u)*.8;b.r.scale.setScalar(.5+5*Math.sqrt(u));b.r.material.opacity=1-u}
  flashL.intensity*=Math.exp(-dt*13);for(const p of pads){p.userData.ring.scale.setScalar(1-.12*((t*1.4)%1))}if(ribbonTex)ribbonTex.offset.x=t*.03%1}
function clearFx(){for(const h of holes)h.visible=false;for(const b of bits)b.l=0;while(nades.length)drop(nades[0])}
let withGun=false;
function render(gun){withGun=gun;V.sky.position.copy(camera.position);renderer.clear();renderer.render(scene,camera);if(gun){V.gunSun.position.set(-26,46,20).applyQuaternion(qa.copy(camera.quaternion).invert());renderer.clearDepth();renderer.render(gunScene,gunCam)}}
function warm(){ // draw everything once, also what is hidden or out of view, so its shaders, textures and shapes are ready before anybody comes round a corner
  const hid=[],cul=[];scene.traverse(o=>{if(!o.visible){hid.push(o);o.visible=true}if(o.frustumCulled){cul.push(o);o.frustumCulled=false}});
  renderer.render(scene,camera);for(const o of hid)o.visible=false;for(const o of cul)o.frustumCulled=true;render(withGun)} // the real picture goes over it at once, so nobody sees this one
const V=window.View={init,size,quality,who,get level(){return lvl},board,setBroken,refresh,fighter,free,warm,pose,hitBody,gunFrame,kick,muzzleWorld,rope,impact,blood,shatter,burst,trail,boom,nade,drop,fxFrame,clearFx,render,lin};
})();
