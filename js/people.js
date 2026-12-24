/* Procedural human-shaped practice targets. Original, generic outfits. Needs global THREE (r128) only when called. */
(function(){
'use strict';
const PI=Math.PI,TAU=PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,pick=a=>a[Math.random()*a.length|0];
const gs=(x,c,s)=>{const d=(x-c)/s;return Math.exp(-d*d*.5)};
const ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};

/* ---------- skeleton (metres) ---------- */
const UP=.285,FO=.255,TH=.44,SH=.40,HIPX=.095,HIPY=.932,TORY=.95,HEADY=1.5;
const A_TH=.075,A_SH=-.035,FLEX=.62,FIN=.16;                       // thigh splay, shin correction, elbow flex, forearm turned in
const RIG={
 cs2:{sx:.178,sy:1.42,out:.27, ru:.056,rf:.045,rt:.082,rs:.054},
 rust:{sx:.183,sy:1.42,out:.29,ru:.061,rf:.043,rt:.084,rs:.057},
 r6:{sx:.180,sy:1.42,out:.28, ru:.058,rf:.046,rt:.083,rs:.056}};

const SHAPE={};
for(const k in RIG){
 const r=RIG[k],S=SHAPE[k]=[],both=(part,x1,y1,x2,y2,rad)=>{for(const s of [1,-1])S.push([part,+(x1*s).toFixed(4),+y1.toFixed(4),+(x2*s).toFixed(4),+y2.toFixed(4),rad])};
 S.push(['head',0,1.64,0,1.68,.102]);
 S.push(['body',0,1.47,0,1.53,.062]);
 S.push(['body',-.15,1.405,.15,1.405,.075]);
 both('body',.092,1.33,.062,1.12,.09);
 both('body',.062,1.12,.078,.935,.09);
 if(k==='rust')both('body',.085,1.0,.108,.865,.082);
 const ex=r.sx+Math.sin(r.out)*UP,ey=r.sy-Math.cos(r.out)*UP,b=r.out-FIN,wx=ex+Math.sin(b)*FO,wy=ey-Math.cos(b)*Math.cos(FLEX)*FO;
 both('limb',r.sx,r.sy-.005,ex,ey,r.ru);
 both('limb',ex,ey,wx,wy,r.rf);
 both('limb',wx,wy-.03,wx-.01,wy-.085,.034);
 const kx=HIPX+Math.sin(A_TH)*TH,ky=HIPY-Math.cos(A_TH)*TH,c=A_TH+A_SH,ax=kx+Math.sin(c)*SH,ay=ky-Math.cos(c)*SH;
 both('limb',HIPX,HIPY-.05,kx,ky,r.rt-.01);
 both('limb',kx,ky,ax,ay+.04,r.rs);
 both('limb',ax,ay-.02,ax+.014,ay-.04,.052);
}

/* ---------- surfaces: rings [y, halfWidth, front, back, zc] ---------- */
function surf(rings,o){
 o=o||{};const R=rings.slice().sort((a,b)=>a[0]-b[0]),n=R.length,e=2/(o.p||2),m=[];
 const g=(i,k)=>k===2?(R[i][2]===undefined?R[i][1]:R[i][2]):k===3?(R[i][3]===undefined?g(i,2):R[i][3]):(R[i][k]||0);
 for(let k=1;k<5;k++){m[k]=[];for(let i=0;i<n;i++){
  const a=i?(g(i,k)-g(i-1,k))/(R[i][0]-R[i-1][0]):null,b=i<n-1?(g(i+1,k)-g(i,k))/(R[i+1][0]-R[i][0]):null;
  m[k][i]=a===null?b:b===null?a:a*b<=0?0:2*a*b/(a+b)}}
 const v=[0,0,0,0,0];
 function ring(y){let i=0;while(i<n-2&&y>R[i+1][0])i++;const h=R[i+1][0]-R[i][0],t=clamp((y-R[i][0])/h,0,1),t2=t*t,t3=t2*t;
  for(let k=1;k<5;k++)v[k]=(2*t3-3*t2+1)*g(i,k)+(t3-2*t2+t)*h*m[k][i]+(3*t2-2*t3)*g(i+1,k)+(t3-t2)*h*m[k][i+1];return v}
 return{R,y0:R[0][0],y1:R[n-1][0],ring,at(th,y,off){
  const q=ring(y),s=Math.sin(th),c=Math.cos(th);off=(off||0)+(o.fold?o.fold(th,y):0);
  const x=(q[1]+off)*Math.sign(s)*Math.pow(Math.abs(s),e),z=q[4]+((c>0?q[2]:q[3])+off)*Math.sign(c)*Math.pow(Math.abs(c),e);
  const p=[x,y,z];if(o.mod)o.mod(p,th);return p}}}

function gridGeo(P,U,nu,nv,close){       // P[(nu+1)*(nv+1)] points, u right, v up => outward faces
 const g=new THREE.BufferGeometry(),ix=[],w=nu+1;
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i,b=a+1,c=a+w,d=c+1;ix.push(a,b,c,b,d,c)}
 g.setIndex(ix);g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();
 if(close){const N=g.attributes.normal;for(let j=0;j<=nv;j++){const a=j*w,b=a+nu;let x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b);const l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}}
 return g}

function loft(s,o){
 o=o||{};const seg=Math.max(7,Math.round((o.seg||18)*.73)),step=(o.step||.02)*1.95,a0=o.a0===undefined?-PI:o.a0,a1=o.a1===undefined?PI:o.a1,off=o.off||0,ys=[],P=[],U=[],R=s.R;
 const lo=o.y0===undefined?s.y0:o.y0,hi=o.y1===undefined?s.y1:o.y1,cuts=[lo].concat(R.map(r=>r[0]).filter(y=>y>lo+1e-5&&y<hi-1e-5),[hi]);
 for(let i=0;i<cuts.length-1;i++){const k=Math.max(1,Math.ceil((cuts[i+1]-cuts[i])/step));for(let j=0;j<k;j++)ys.push(cuts[i]+(cuts[i+1]-cuts[i])*j/k)}ys.push(hi);
 const q=s.ring((lo+hi)/2),rep=o.atlas?1:Math.max(1,Math.round(TAU*(q[1]+q[2])/2/.16));
 for(const y of ys)for(let i=0;i<=seg;i++){const th=a0+(a1-a0)*i/seg;P.push(...s.at(th,y,typeof off==='function'?off(th,y):off));
  U.push(o.atlas?.5+th/TAU:th/TAU*rep,o.atlas?(y-s.y0)/(s.y1-s.y0):y/.16)}
 return gridGeo(P,U,seg,ys.length-1,a1-a0>TAU-1e-4)}

const edges=n=>{const a=[0];for(let i=0;i<=n;i++)a.push(.03+.94*i/n);a.push(1);return a};
function patch(s,t0,t1,y0,y1,off,o){     // raised pad on a surface with bevelled rim
 o=o||{};const A=edges(o.nu||6),B=edges(o.nv||5),P=[],U=[],base=o.base===undefined?-.002:o.base;
 B.forEach((v,j)=>A.forEach((u,i)=>{const rim=!i||!j||i===A.length-1||j===B.length-1,c=o.round?1-o.round*Math.pow(Math.abs(v*2-1),3):1,uu=.5+(u-.5)*c,th=t0+(t1-t0)*uu,y=y0+(y1-y0)*v;
  P.push(...s.at(th,y,rim?base:off*(1+(o.dome||0)*(1-Math.pow(u*2-1,2))*(1-Math.pow(v*2-1,2)))));U.push(th*.8,y/.16)}));
 return gridGeo(P,U,A.length-1,B.length-1)}
function ribbon(s,pts,w,off,n){          // strap following a surface
 n=n||14;const P=[],U=[],L=pts.length-1,at=t=>{const f=clamp(t,0,1)*L,i=Math.min(L-1,f|0),k=f-i;return[pts[i][0]+(pts[i+1][0]-pts[i][0])*k,pts[i][1]+(pts[i+1][1]-pts[i][1])*k]},C=[[-.5,-.003],[-.44,off],[.44,off],[.5,-.003]],V=[];
 for(let i=0;i<=n;i++){const t=i/n,p=at(t),a=at(t-.5/n),b=at(t+.5/n),q=s.ring(p[1]),r=Math.max(.02,(q[1]+q[2])/2);let dx=(b[0]-a[0])*r,dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;V.push(C.map(c=>s.at(p[0]-dy*c[0]*w/r,p[1]+dx*c[0]*w,c[1])))}
 for(let j=0;j<4;j++)for(let i=0;i<=n;i++){P.push(...V[i][j]);U.push(j*.3,i*.14)}
 return gridGeo(P,U,n,3)}

/* ---------- canvases ---------- */
const cache={};
function canvasTex(key,w,h,draw,rep){
 if(cache[key])return cache[key];const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return cache[key]=t}
function speck(x,w,h,n,a,s){for(let i=0;i<n;i++){x.fillStyle=(i&1?'rgba(255,255,255,':'rgba(0,0,0,')+(Math.random()*a)+')';x.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*s,1+Math.random()*s)}}
function blot(x,w,h,n,a,r){for(let i=0;i<n;i++){const X=Math.random()*w,Y=Math.random()*h,q=r*(.4+Math.random()),c=i&1?'255,250,240':'0,0,0';for(const ox of[-w,0,w])for(const oy of[-h,0,h]){const g=x.createRadialGradient(X+ox,Y+oy,0,X+ox,Y+oy,q);g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(X+ox-q,Y+oy-q,q*2,q*2)}}}
const weave=()=>canvasTex('weave',256,256,(x,w,h)=>{x.fillStyle='#ececec';x.fillRect(0,0,w,h);for(let i=0;i<h;i+=3){x.fillStyle='rgba(0,0,0,.055)';x.fillRect(0,i,w,1);x.fillRect(i,0,1,h)}blot(x,w,h,22,.03,60);speck(x,w,h,2500,.07,1)},true);
const canvas=()=>canvasTex('canvas',256,256,(x,w,h)=>{x.fillStyle='#e2dfd8';x.fillRect(0,0,w,h);for(let i=0;i<h;i+=4){x.fillStyle='rgba(0,0,0,.09)';x.fillRect(0,i,w,1);x.fillRect(i,0,1,h)}blot(x,w,h,46,.045,50);speck(x,w,h,5000,.13,2)},true);
const knit=()=>canvasTex('knit',128,128,(x,w,h)=>{x.fillStyle='#d6d6d6';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){const g=x.createLinearGradient(i*16,0,i*16+16,0);g.addColorStop(0,'rgba(0,0,0,.3)');g.addColorStop(.5,'rgba(255,255,255,.25)');g.addColorStop(1,'rgba(0,0,0,.3)');x.fillStyle=g;x.fillRect(i*16,0,16,h)}x.strokeStyle='rgba(0,0,0,.25)';for(let y=0;y<h;y+=8)for(let i=0;i<8;i++){x.beginPath();x.moveTo(i*16,y);x.lineTo(i*16+8,y+6);x.lineTo(i*16+16,y);x.stroke()}},true);
const strand=()=>canvasTex('strand',128,128,(x,w,h)=>{x.fillStyle='#c8c8c8';x.fillRect(0,0,w,h);for(let i=0;i<260;i++){x.strokeStyle=i&1?'rgba(0,0,0,.3)':'rgba(255,255,255,.25)';const X=Math.random()*w;x.beginPath();x.moveTo(X,0);x.lineTo(X+Math.random()*8-4,h);x.stroke()}},true);

function faceTex(skin,hair,beard){return canvasTex('face'+skin+hair+beard,512,768,(x,W,H)=>{
 const X=v=>(v/.2+.5)*W,Y=v=>(1-v/.3)*H,M=W/.2;x.fillStyle=skin;x.fillRect(0,0,W,H);
 const soft=(cx,cy,rx,ry,col,a)=>{for(const s of cx?[1,-1]:[1]){x.save();x.translate(X(cx*s),Y(cy));x.scale(rx*M,ry*M);const g=x.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);x.fillStyle=g;x.fillRect(-1,-1,2,2);x.restore()}};
 soft(.042,.12,.03,.025,'190,70,50',.2);soft(0,.115,.018,.018,'190,70,50',.18);
 soft(.031,.162,.026,.018,'60,25,20',.3);soft(0,.098,.02,.01,'60,25,20',.18);soft(0,.066,.022,.007,'50,20,15',.28);
 if(beard){soft(0,.06,.07,.042,'35,28,26',beard);soft(.045,.085,.03,.05,'35,28,26',beard*.8);soft(0,.096,.03,.009,'35,28,26',beard*.8)}
 x.lineCap='round';x.lineJoin='round';
 for(const s of[1,-1]){const c=.0315*s,pt=(dx,dy)=>[X(c+dx*s),Y(.158+dy)];
  const eye=()=>{x.beginPath();x.moveTo(...pt(-.0145,-.0015));x.quadraticCurveTo(...pt(-.002,.0115),...pt(.0145,.0015));x.quadraticCurveTo(...pt(.002,-.0095),...pt(-.0145,-.0015))};
  eye();x.fillStyle='#e6e0d8';x.fill();x.save();eye();x.clip();
  x.fillStyle='#4a3524';x.beginPath();x.arc(...pt(0,.0005),.0062*M,0,TAU);x.fill();x.fillStyle='#0d0a08';x.beginPath();x.arc(...pt(0,.0005),.0031*M,0,TAU);x.fill();x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(X(c+.002),Y(.1612),.0012*M,0,TAU);x.fill();
  x.strokeStyle='rgba(30,15,10,.45)';x.lineWidth=.004*M;x.beginPath();x.moveTo(...pt(-.0145,.001));x.quadraticCurveTo(...pt(-.002,.012),...pt(.0145,.003));x.stroke();x.restore();
  x.strokeStyle='rgba(28,16,12,.9)';x.lineWidth=.0016*M;x.beginPath();x.moveTo(...pt(-.0145,-.0015));x.quadraticCurveTo(...pt(-.002,.0115),...pt(.0155,.0018));x.stroke();
  x.strokeStyle='rgba(60,25,18,.4)';x.lineWidth=.001*M;x.beginPath();x.moveTo(...pt(-.013,.0025));x.quadraticCurveTo(...pt(-.001,.0155),...pt(.0165,.004));x.stroke();
  x.beginPath();x.moveTo(...pt(-.0145,-.0015));x.quadraticCurveTo(...pt(.002,-.0095),...pt(.0145,.0015));x.stroke();
  x.strokeStyle=hair;x.lineWidth=.0011*M;x.globalAlpha=.75;for(let i=0;i<90;i++){const u=Math.random(),bx=-.017+.038*u,by=.0165+.0065*Math.sin(u*2.3)-.003*u+(Math.random()-.5)*.0055*(1-u*.65);x.beginPath();x.moveTo(...pt(bx,by));x.lineTo(...pt(bx+.004,by+.0022*(1-u*1.4)));x.stroke()}x.globalAlpha=1;
  x.fillStyle='rgba(40,14,10,.65)';x.beginPath();x.ellipse(X(.0068*s),Y(.1065),.0036*M,.0018*M,-.3*s,0,TAU);x.fill();
  x.strokeStyle='rgba(70,30,20,.1)';x.lineWidth=.0022*M;x.beginPath();x.moveTo(X(.017*s),Y(.108));x.quadraticCurveTo(X(.026*s),Y(.098),X(.029*s),Y(.082));x.stroke()}
 x.fillStyle='rgba(150,62,56,.5)';x.beginPath();x.moveTo(X(-.024),Y(.0835));x.quadraticCurveTo(X(-.008),Y(.0925),X(0),Y(.0895));x.quadraticCurveTo(X(.008),Y(.0925),X(.024),Y(.0835));x.quadraticCurveTo(X(0),Y(.067),X(-.024),Y(.0835));x.fill();
 x.strokeStyle='rgba(60,20,18,.75)';x.lineWidth=.0013*M;x.beginPath();x.moveTo(X(-.025),Y(.0832));x.quadraticCurveTo(X(0),Y(.0815),X(.025),Y(.0832));x.stroke();
 speck(x,W,H,2500,.035,2)})}

/* painted torso panels: tx = angle fraction from front centre (-.5..5), y = metres */
function torsoTex(key,s,draw){return canvasTex(key,1024,768,(x,W,H)=>{
 const T={x,X:u=>(u+.5)*W,Y:y=>(1-(y-s.y0)/(s.y1-s.y0))*H,W,H,
  poly(c,p){x.fillStyle=c;x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](T.X(q[0]),T.Y(q[1])));x.closePath();x.fill()},
  line(c,w,p,dash){x.strokeStyle=c;x.lineWidth=w;x.setLineDash(dash||[]);x.beginPath();p.forEach((q,i)=>x[i?'lineTo':'moveTo'](T.X(q[0]),T.Y(q[1])));x.stroke();x.setLineDash([])},
  seam(p){T.line('rgba(0,0,0,.5)',3,p);T.line('rgba(255,255,255,.16)',1.5,p.map(q=>[q[0]+.004,q[1]-.003]));T.line('rgba(255,255,255,.28)',1.2,p.map(q=>[q[0]+.009,q[1]]),[5,4])},
  both(f){f(1);f(-1)},
  creases(n,a,y0,y1){for(let i=0;i<n;i++){const u=Math.random()-.5,y=y0+Math.random()*(y1-y0),l=.03+Math.random()*.06,d=(Math.random()-.5)*.05;x.save();x.filter='blur(3px)';T.line(`rgba(0,0,0,${a})`,6,[[u-l,y],[u,y+.012],[u+l,y+d]]);T.line(`rgba(255,255,255,${a*.7})`,4,[[u-l,y+.012],[u,y+.024],[u+l,y+d+.012]]);x.restore()}}};
 draw(T);for(let i=0;i<W;i+=3){x.fillStyle='rgba(0,0,0,.035)';x.fillRect(i,0,1,H);if(i<H)x.fillRect(0,i,W,1)}speck(x,W,H,5000,.05,2)})}

/* ---------- mesh builder: merges everything per bone and material ---------- */
function Maker(){
 const g=new THREE.Group(),bones={},mats={},c=new THREE.Color(),v=new THREE.Vector3();
 const M=(n,o)=>mats[n]=new THREE.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.85,metalness:0},o));
 return{g,bones,M,
 bone(n,parent,x,y,z){const b=new THREE.Group();b.position.set(x,y,z||0);(parent?bones[parent].b:g).add(b);bones[n]={b,q:{}};return b},
 add(bn,mat,geo,col,o){
  o=o||{};const q=bones[bn].q,t=q[mat]||(q[mat]={p:[],n:[],u:[],c:[],i:[]}),G=geo;if(o.m)G.applyMatrix4(o.m);
  const s=o.s||1,P=G.attributes.position,N=G.attributes.normal,U=G.attributes.uv,b=t.p.length/3,ix=G.index;c.set(col||'#ffffff').convertSRGBToLinear();
  for(let i=0;i<P.count;i++){const y=P.getY(i)-(o.dy||0),k=o.shade?o.shade(P.getX(i),y,P.getZ(i)):1;t.p.push(P.getX(i)*s,y,P.getZ(i));t.n.push(N.getX(i)*s,N.getY(i),N.getZ(i));t.u.push(o.face?.5+P.getX(i)/.2:U.getX(i),o.face?y/.3:U.getY(i));t.c.push(c.r*k,c.g*k,c.b*k)}
  const n=ix?ix.count:P.count,I=i=>b+(ix?ix.getX(i):i);for(let i=0;i<n;i+=3)s>0?t.i.push(I(i),I(i+1),I(i+2)):t.i.push(I(i),I(i+2),I(i+1))},
 done(){for(const n in bones)for(const k in bones[n].q){const t=bones[n].q[k],G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(t.p,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(t.n,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(t.u,2));G.setAttribute('color',new THREE.Float32BufferAttribute(t.c,3));G.setIndex(t.i);
   const m=new THREE.Mesh(G,mats[k]);m.castShadow=!mats[k].transparent;m.receiveShadow=true;bones[n].b.add(m)}return g}}}

const mtx=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new THREE.Vector3(sx||1,sy||sx||1,sz||sx||1));
const ball=(r,w,h)=>new THREE.SphereGeometry(r,w||14,h||10);

/* cloth wrinkles: sharp ridges whose strength varies along the limb */
function folds(amp,f,seed){return(th,y)=>{const a=amp(y);if(a<1e-5)return 0;const p=1-Math.abs(Math.sin(y*f+1.5*Math.sin(th+seed)+seed)),q=1-Math.abs(Math.sin(y*f*.63-1.2*Math.sin(th*2+seed*2)+seed*3));return a*(p*p*.9+q*q*.6-.45)}}

/* ---------- head ---------- */
const HEAD=[[.036,.012,.066,-.03],[.041,.030,.084,.0],[.052,.043,.092,.035],[.070,.053,.094,.055],[.090,.0605,.0935,.068],[.115,.067,.0925,.080],[.142,.0725,.0915,.090],[.162,.075,.0905,.094],[.186,.0765,.093,.097],[.212,.0755,.089,.096],[.236,.068,.077,.086],[.254,.053,.058,.067],[.266,.033,.036,.042],[.272,.012,.013,.015],[.273,.001,.001,.001]];
function faceMod(p,th){const c=Math.cos(th);if(c<=.05)return;const x=Math.abs(p[0]),y=p[1],k=ss(.05,.4,c);let d=0;
 const t=clamp((.17-y)/.055,0,1);if(y<.176&&y>.098)d+=(.004+.0185*Math.pow(t,1.25))*gs(x,0,.0062+.0035*t)*ss(.1,.1095,y)*ss(.178,.166,y);
 d+=.006*gs(x,.0115,.0045)*gs(y,.1125,.005);
 d-=.0085*gs(x,.03,.0135)*gs(y,.160,.0085);d+=.0045*gs(x,.03,.02)*gs(y,.179,.006);
 d+=.0035*gs(x,.046,.014)*gs(y,.128,.012);d-=.004*gs(x,.05,.012)*gs(y,.092,.014);
 d+=.0048*gs(x,0,.017)*gs(y,.0885,.0034)+.0045*gs(x,0,.014)*gs(y,.0765,.0038)-.0022*gs(x,0,.02)*gs(y,.0825,.002)-.0035*gs(x,0,.02)*gs(y,.0675,.004)+.0055*gs(x,0,.015)*gs(y,.053,.008);
 p[2]+=d*k}
function head(B,skin,hair,beard,cut){
 B.M('face',{map:faceTex(skin,hair,beard),roughness:.62});B.M('hair',{map:strand(),roughness:.8});
 const s=surf(HEAD,{p:2.15,mod:faceMod}),seg=54,g=loft(s,{seg,step:.0039});
 B.add('head','face',g,'#fff',{face:1,shade:(x,y,z)=>.82+.18*ss(.03,.08,y+(z>.05?.03:0))});
 const plain=surf(HEAD,{p:2.15});
 for(const q of[1,-1]){ // ears
  B.add('head','skin',ball(1,12,10),skin,{s:q,m:mtx(.0755,.142,-.012,.12,-.35,.1,.0085,.031,.019)});
  B.add('head','skin',new THREE.TorusGeometry(.016,.0036,6,12,4.4),skin,{s:q,m:mtx(.081,.147,-.013,0,PI/2-.35,-.9,1,1.45,1),shade:()=>.9})}
 const line=th=>{const a=Math.abs(th);return a<.95?.222-.012*ss(.5,.95,a):a<1.35?.21-.075*ss(.95,1.35,a):a<1.75?.135+.02*ss(1.45,1.6,a)*ss(1.85,1.65,a):.135-.06*ss(1.75,2.4,a)};
 B.add('head','hair',loft(plain,{seg:40,step:.009,y0:.06,off:(th,y)=>{const k=ss(-.004,.008,y-line(th));return -.006+k*(.006+cut*(.35+.65*ss(.14,.23,y)))+k*.0012*Math.sin(th*23+y*160)}}),hair);
 return plain}

/* ---------- limbs ---------- */
function hand(B,n,s,col,mat){ // hangs along -y, palm faces the body (-x), thumb forward (+z)
 const palm=surf([[.045,.02,.023],[.012,.018,.022],[-.01,.0165,.025],[-.045,.0155,.037],[-.075,.0135,.0395],[-.092,.010,.036],[-.097,.004,.03]],{p:2.4});
 B.add(n,mat,loft(palm,{seg:14,step:.016}),col,{s,dy:FO});
 const seg=(r,l)=>surf([[.004,r*.45],[0,r*.85],[-l*.4,r*.94],[-l*.8,r*.9],[-l-r*.4,r*.6],[-l-r*.75,r*.1]]);
 for(let f=0;f<4;f++){const z=.0275-f*.0183,r=[.0088,.0092,.0088,.0076][f],l=[.04,.044,.041,.032][f],c1=-.42-f*.07,c2=c1-.6;
  const y=-FO-.09+(f===3?.007:f===0?.002:0);B.add(n,mat,loft(seg(r,l),{seg:7,step:.02}),col,{s,m:mtx(0,y,z,0,0,c1)});
  const x2=Math.sin(c1)*l,y2=y-Math.cos(c1)*l;B.add(n,mat,loft(seg(r*.93,l*.82),{seg:7,step:.02}),col,{s,m:mtx(x2,y2,z,0,0,c2),shade:()=>.96})}
 B.add(n,mat,loft(seg(.0125,.042),{seg:8,step:.02}),col,{s,m:mtx(-.004,-FO-.022,.026,-.62,0,-.22)});
 B.add(n,mat,loft(seg(.0098,.032),{seg:8,step:.02}),col,{s,m:mtx(-.013,-FO-.055,.05,-.22,0,-.3)})}

function foot(B,s,c){ // origin at ankle, sole at y = -ank
 const ank=HIPY-Math.cos(A_TH)*TH-Math.cos(A_TH+A_SH)*SH,m=mtx(0,0,0,PI/2,0,0).premultiply(mtx(0,-ank+.03,.0,0,.13,0));
 const up=surf([[-.0785,.001,.001,.01],[-.078,.012,.004,.02],[-.074,.028,.012,.045],[-.055,.037,.012,.062],[-.01,.040,.012,.075],[.035,.041,.012,.068],[.075,.046,.012,.046],[.115,.049,.012,.035],[.15,.044,.012,.031],[.175,.030,.012,.024],[.187,.010,.008,.008],[.188,.001,.001,.001]],{p:2.35});
 B.add('foot'+s,'smooth',loft(up,{seg:18,step:.02}),c.boot,{s,m});
 const so=surf([[-.084,.001,.018,-.016],[-.083,.018,.03,-.006],[-.078,.034,.03,-.004],[-.04,.042,.03,-.004],[.03,.042,.03,-.004],[.1,.053,.03,-.004],[.155,.048,.03,-.004],[.185,.03,.029,-.004],[.194,.012,.027,-.005],[.195,.001,.017,-.016]],{p:3.4});
 const m2=mtx(0,0,0,PI/2,0,0).premultiply(mtx(0,-ank+.03,0,0,.13,0));B.add('foot'+s,'smooth',loft(so,{seg:16,step:.05}),c.sole,{s,m:m2});
 for(let i=0;i<5;i++){const z=.028+i*.017,y=-ank+.1-i*.0088;B.add('foot'+s,'smooth',new THREE.CylinderGeometry(.0024,.0024,.05-i*.002,5),c.lace,{s,m:mtx(z*.13,y,z,.5,0,PI/2+(i&1?.12:-.12))})}
 const sh=surf([[-.02,.038,.050,.044],[.03,.039,.045,.045],[.06,.037,.042,.043]]);
 B.add('foot'+s,'smooth',loft(sh,{seg:16,step:.03}),c.boot,{s})}

function build(set){
 if(!RIG[set])set='cs2';const r=RIG[set],B=Maker(),b=(...a)=>B.bone(...a);
 const look=pick([['#e3b594','#5d4128',0],['#dcae8c','#3a281b',.3],['#d3a07c','#1f1712',.2],['#b98460','#1f1712',.3],['#8d5d40','#17120f',.15],['#66422e','#17120f',0]]),skin=look[0],hair=look[1];
 B.M('skin',{roughness:.62});B.M('cloth',{map:weave()});B.M('canvas',{map:canvas(),roughness:.95,side:THREE.DoubleSide});B.M('knit',{map:knit(),roughness:1});B.M('smooth',{roughness:.55});B.M('metal',{roughness:.35,metalness:.6});B.M('refl',{roughness:.3,metalness:.25,emissive:'#555a5c'});
 b('root',null,0,0);b('pelvis','root',0,TORY);b('torso','root',0,TORY);b('head','torso',0,HEADY-TORY,.012);
 for(const s of[1,-1]){b('upper'+s,'torso',r.sx*s,r.sy-TORY,-.008);b('fore'+s,'upper'+s,0,-UP);b('thigh'+s,'root',HIPX*s,HIPY);b('shin'+s,'thigh'+s,0,-TH);b('foot'+s,'shin'+s,0,-SH)}
 const C={
  cs2:{trs:'#34383f',boot:'#c6c9c7',sole:'#50565c',lace:'#8b9298',sl:'#1f6f78',mat:'cloth'},
  rust:{trs:'#4c4a45',boot:'#5a3d28',sole:'#241d18',lace:'#c1a878',sl:'#8a7350',mat:'canvas'},
  r6:{trs:'#b9502a',boot:'#2b2c2f',sole:'#17181a',lace:'#8c4a32',sl:'#b9502a',mat:'cloth'}}[set];
 const T=(n,mat,g,c,o)=>B.add(n,mat,g,c,Object.assign({dy:TORY},o)),cu=set==='rust'?'canvas':'cloth',plump=set==='rust'?.004:set==='r6'?.002:0;

 /* legs, same skeleton with different cut */
 const pel=surf([[.825,.02,.03,.03],[.845,.085,.07,.075],[.88,.145,.098,.112],[.93,.158,.100,.114],[.98,.146,.098,.102],[1.03,.135,.092,.094]],{p:2.25,fold:folds(y=>.0025*ss(1,.9,y),70,2)});
 B.add('pelvis',cu,loft(pel,{seg:28,step:.02}),C.trs,{dy:TORY});
 for(const s of[1,-1]){const sd=s*1.7+3;
  const th=surf([[.075,.03,.03,.03],[.05,.050,.06,.07],[0,.072,.086,.1],[-.06,.084+plump,.094,.102],[-.15,.079+plump,.089,.093],[-.28,.068+plump,.077,.078],[-.39,.060+plump,.068,.066],[-.44,.058+plump,.068,.062],[-.475,.052,.058,.056],[-.5,.035,.04,.04]],{fold:folds(y=>.0022+.005*gs(y,-.41,.05)+.004*gs(y,-.05,.05),62,sd)});
  B.add('thigh'+s,cu,loft(th,{seg:20,step:.016}),C.trs,{s,shade:(x,y)=>x<0&&y>-.3?1-.35*ss(-.02,-.07,x)*ss(-.35,-.1,y):1});
  const tight=set==='cs2'?-.004:.001,sh=surf([[.05,.03,.03,.03],[.03,.052,.058,.052],[-.02,.056+plump,.061,.062],[-.1,.057+tight,.056,.076],[-.18,.054+tight,.053,.072],[-.28,.050+tight,.05,.058],[-.345,.054,.060,.061],[-.375,.055,.062,.063],[-.38,.047,.052,.054]],{fold:folds(y=>.002+.0055*gs(y,-.335,.04)+.003*gs(y,-.02,.04),75,sd+1)});
  B.add('shin'+s,cu,loft(sh,{seg:18,step:.014}),C.trs,{s});
  B.add('thigh'+s,cu,ribbon(th,[[PI/2,.03],[PI/2,-.44]],.007,.0022,16),C.trs,{s,shade:()=>.72});B.add('shin'+s,cu,ribbon(sh,[[PI/2,.02],[PI/2,-.37]],.007,.0022,14),C.trs,{s,shade:()=>.72});
  foot(B,s,C);
  if(set==='cs2'){B.add('thigh'+s,'smooth',ribbon(th,[[.75,.02],[1.25,-.10]],.006,.003,6),'#15171a',{s})}
  if(set==='rust'){B.add('thigh'+s,'canvas',patch(th,-.75,.75,-.43,-.24,.004,{nv:8}),'#5f594d',{s});B.add('shin'+s,'canvas',patch(sh,-.8,.8,-.1,.02,.004),'#5f594d',{s});
   B.add('thigh'+s,'canvas',patch(th,1.0,2.1,-.26,-.09,.011,{dome:.4}),'#56534b',{s});B.add('thigh'+s,'canvas',patch(th,.96,2.14,-.12,-.075,.016),'#47453f',{s})}
  if(set==='r6'){const pad=surf([[.09,.05,.06],[.05,.058,.068],[0,.059,.072],[-.07,.057,.066],[-.1,.054,.06]]);
   B.add('shin'+s,'smooth',patch(pad,-.95,.95,-.085,.075,.013,{nu:8,nv:8,round:.35,dome:.7}),'#33363a',{s});B.add('shin'+s,'smooth',patch(pad,-.6,.6,-.045,.045,.026,{round:.4,dome:.25,base:.01}),'#4a4e53',{s});
   B.add('shin'+s,'smooth',loft(sh,{seg:18,off:.004,y0:-.075,y1:-.05}),'#24262a',{s});
   B.add('shin'+s,'refl',loft(sh,{seg:18,off:.0075,y0:-.245,y1:-.2}),'#d5d9d6',{s});B.add('shin'+s,'cloth',loft(sh,{seg:18,off:.0045,y0:-.257,y1:-.188}),'#d8c640',{s});
   B.add('thigh'+s,'cloth',patch(th,1.0,2.1,-.27,-.10,.010,{dome:.4}),'#a84725',{s});B.add('thigh'+s,'cloth',patch(th,.96,2.14,-.135,-.09,.015),'#9a4021',{s});
   }}

 /* torso surface */
 const wide=set==='rust'?.008:set==='r6'?.002:0,TR=[[.885,.172,.120,.128],[.93,.171,.118,.126],[1.0,.158,.110,.112],[1.07,.150,.108,.106],[1.15,.153,.113,.110],[1.24,.166,.124,.120],[1.32,.179,.127,.126],[1.38,.186,.121,.126],[1.425,.186,.108,.118],[1.455,.170,.092,.104],[1.48,.128,.074,.090],[1.505,.075,.062,.078]].map(q=>[q[0],q[1]+wide,q[2]+wide,q[3]+wide]);
 const tf=folds(y=>.0025+.0035*gs(y,1.05,.06)+.002*gs(y,1.3,.05),48,1.3),ts=surf(TR,{p:2.3,fold:(t,y)=>tf(t,y)*ss(1.5,1.4,y)});
 const neck=surf([[1.43,.066,.06,.07,-.012],[1.49,.057,.055,.062,-.006],[1.55,.054,.053,.06,.0],[1.6,.052,.05,.058,.004]]);
 T('torso','skin',loft(neck,{seg:18,step:.03}),skin,{shade:(x,y,z)=>(z>0?.74:.9)*(.85+.15*Math.min(1,Math.abs(x)/.03))});

 if(set==='cs2'){
  B.M('jacket',{map:torsoTex('jk_cs2',ts,t=>{const a='#1f6f78',l='#c9cecd',d='#23282e';t.x.fillStyle=a;t.x.fillRect(0,0,t.W,t.H);
   t.both(s=>{t.poly(l,[[0,1.505],[.5*s,1.505],[.5*s,1.33],[.3*s,1.33],[.17*s,1.29],[0,1.225]]);t.poly(d,[[.2*s,.885],[.31*s,.885],[.29*s,1.31],[.235*s,1.31]]);
    t.line('#f08a3c',5,[[0,1.219],[.17*s,1.284],[.3*s,1.324],[.5*s,1.324]]);t.seam([[0,1.225],[.17*s,1.29],[.3*s,1.33],[.5*s,1.33]]);t.seam([[.2*s,.885],[.235*s,1.31]]);t.seam([[.31*s,.885],[.29*s,1.31]]);
    t.line('rgba(0,0,0,.75)',6,[[.09*s,1.10],[.15*s,.96]]);t.line('rgba(255,255,255,.3)',1.5,[[.095*s,1.10],[.155*s,.96]])});
   t.creases(34,.13,.9,1.4);t.poly(d,[[-.5,.885],[.5,.885],[.5,.915],[-.5,.915]]);for(let i=0;i<200;i++)t.line('rgba(0,0,0,.35)',2,[[i/200-.5,.885],[i/200-.5,.915]]);
   t.line('#15181b',13,[[0,.885],[0,1.505]]);t.line('#8f979b',3,[[0,.885],[0,1.505]],[3,3])})});
  T('torso','jacket',loft(ts,{seg:36,step:.014,atlas:1}),'#fff');
  const col=surf([[1.468,.088,.074,.088,-.008],[1.5,.071,.068,.075,-.004],[1.535,.066,.068,.07,0],[1.54,.062,.064,.066,0]],{p:2.1});
  T('torso','cloth',loft(col,{seg:26,step:.012,a0:.13,a1:TAU-.13}),'#23282e');T('torso','cloth',loft(col,{seg:26,step:.03,a0:.13,a1:TAU-.13,y0:1.526,y1:1.536,off:.0015}),'#f08a3c');
  T('torso','metal',new THREE.BoxGeometry(.008,.022,.004),'#aab2b6',{m:mtx(0,1.475,.083,-.6)})}
 if(set==='r6'){
  B.M('jacket',{map:torsoTex('jk_r6',ts,t=>{t.x.fillStyle='#b9502a';t.x.fillRect(0,0,t.W,t.H);t.poly('#3b4148',[[-.5,1.505],[.5,1.505],[.5,1.405],[.2,1.40],[0,1.375],[-.2,1.40],[-.5,1.405]]);t.seam([[-.5,1.405],[-.2,1.40],[0,1.375],[.2,1.40],[.5,1.405]]);
   t.both(s=>{t.seam([[.25*s,.885],[.25*s,1.42]]);t.seam([[.13*s,.885],[.12*s,1.05],[.14*s,1.39]])});t.creases(44,.15,.9,1.38);t.poly('rgba(0,0,0,.18)',[[-.5,1.02],[.5,1.02],[.5,1.055],[-.5,1.055]]);t.seam([[-.5,1.055],[.5,1.055]]);t.seam([[-.5,1.02],[.5,1.02]]);
   t.poly('#a44523',[[-.022,.885],[.022,.885],[.022,1.5],[-.022,1.5]]);t.seam([[.022,.885],[.022,1.5]])})});
  T('torso','jacket',loft(ts,{seg:36,step:.014,atlas:1}),'#fff');
  const col=surf([[1.466,.09,.076,.09,-.008],[1.5,.073,.070,.077,-.004],[1.528,.070,.072,.073,0],[1.533,.065,.067,.068,0]]);T('torso','cloth',loft(col,{seg:26,step:.012,a0:.2,a1:TAU-.2}),'#3b4148');
  for(const[y,w]of[[1.105,.05]]){T('torso','cloth',loft(ts,{seg:36,off:.0045,y0:y-w*.75,y1:y+w*.75}),'#d8c640');T('torso','refl',loft(ts,{seg:36,off:.0075,y0:y-w/2,y1:y+w/2}),'#d5d9d6')}
  const hs='#25272b';for(const s of[1,-1]){ // light chest harness
   T('torso','smooth',ribbon(ts,[[.10,1.245],[.30,1.33],[.52,1.41],[.75,1.45],[1.3,1.462],[2.1,1.45],[2.7,1.36],[3.05,1.25]],.034,.007,20),hs,{s});
   T('torso','smooth',ribbon(ts,[[.10,1.225],[.6,1.215],[1.57,1.2],[2.5,1.21],[PI,1.22]],.034,.006,26),hs,{s});
   T('torso','metal',patch(ts,.36,.52,1.34,1.378,.012),'#9aa3a8',{s});T('torso','cloth',patch(ts,.42,.98,1.262,1.332,.011,{dome:.3}),'#a84725',{s})}
  T('torso','metal',new THREE.TorusGeometry(.019,.0042,8,18),'#b9c0c4',{m:mtx(0,1.232,.142)});T('torso','smooth',patch(ts,-.17,.17,1.212,1.256,.008),hs);
  T('torso','smooth',loft(ts,{seg:36,off:.007,y0:.985,y1:1.03}),hs);T('torso','metal',patch(ts,-.2,.2,.983,1.032,.014),'#8d969b');
  for(const s of[1,-1])T('torso','metal',new THREE.TorusGeometry(.02,.004,7,14),'#b9c0c4',{s,m:mtx(.125,.975,.098,0,.7,0,1,1.35,1)});}
 if(set==='rust'){
  const sh=surf(TR.map(q=>[q[0],q[1]-.012,q[2]-.010,q[3]-.012]),{p:2.3});T('torso','cloth',loft(sh,{seg:26,step:.03}),'#8c8f88');
  T('torso','knit',patch(sh,-.75,.75,.96,1.43,.006,{nu:8,nv:12}),'#5f6a63'); // knitted under-layer in the opening
  const CR=[[.79,.198,.128,.142],[.85,.190,.125,.140],[.93,.180,.122,.134]].concat(TR.slice(2)),cf=folds(y=>.003+.0045*gs(y,1.06,.05)+.002*gs(y,1.3,.05),44,2.1);
  const co=surf(CR,{p:2.25,fold:(t,y)=>cf(t,y)*ss(1.5,1.42,y)+.007*ss(1.0,.8,y)*Math.sin(t*6+.6)}),gap=.17;
  const cm=torsoTex('jk_rust',co,t=>{t.x.fillStyle='#8a7350';t.x.fillRect(0,0,t.W,t.H);blot(t.x,t.W,t.H,90,.12,90);t.poly('#75603f',[[-.5,1.505],[.5,1.505],[.5,1.36],[.22,1.385],[0,1.36],[-.22,1.385],[-.5,1.36]]);t.seam([[-.5,1.36],[-.22,1.385],[0,1.36],[.22,1.385],[.5,1.36]]);
   t.both(s=>{t.seam([[.25*s,.79],[.25*s,1.4]]);t.seam([[.13*s,.79],[.125*s,1.36]]);t.seam([[.04*s,.79],[.04*s,1.36]])});t.poly('#6d6a58',[[.27,.86],[.36,.87],[.355,.97],[.265,.96]]);t.line('rgba(235,220,180,.7)',2.5,[[.275,.865],[.355,.875],[.35,.965],[.27,.955],[.275,.865]],[7,5]);
   t.creases(60,.17,.8,1.4);t.x.save();t.x.filter='blur(6px)';t.line('rgba(40,28,16,.55)',34,[[-.5,.79],[.5,.79]]);t.line('rgba(225,205,165,.35)',9,[[-.5,.805],[.5,.805]]);t.x.restore();t.seam([[-.5,.815],[.5,.815]])});
  B.M('jacket',{map:cm,roughness:.95,side:THREE.DoubleSide});T('torso','jacket',loft(co,{seg:23,step:.015,atlas:1,a0:gap,a1:PI}),'#fff');T('torso','jacket',loft(co,{seg:23,step:.015,atlas:1,a0:-PI,a1:-gap}),'#fff');
  for(const s of[1,-1]){T('torso','canvas',ribbon(co,[[.2,.795],[.2,1.2],[.25,1.38]],.03,.006,22),'#7a6545',{s});
   T('torso','canvas',patch(co,.42,1.12,.865,1.0,.012,{dome:.35}),'#84704e',{s});T('torso','canvas',patch(co,.39,1.15,.965,1.012,.018),'#6f5b3c',{s});
   T('torso','canvas',ribbon(co,[[.27,1.41],[.36,1.34],[.27,1.24]],.05,.012,10),'#6b5638',{s})}
  T('torso','canvas',patch(co,.46,1.0,1.215,1.32,.009,{dome:.3}),'#84704e');T('torso','canvas',patch(co,.44,1.02,1.295,1.33,.014),'#6f5b3c');
  for(let i=0;i<4;i++)T('torso','metal',new THREE.CylinderGeometry(.008,.008,.005,10),'#7d6a45',{m:mtx(-.028,.9+i*.09,.137,PI/2-.02)});
  // scarf: two loose wraps and a short tail
  const wrap=(y,rx,rz,h,tilt,c)=>{const g=new THREE.TorusGeometry(1,.3,8,28),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getY(i),p.getX(i)),q=Math.hypot(p.getX(i),p.getY(i))-1,w=1+.13*Math.sin(a*7+y*90+p.getZ(i)*9);p.setXYZ(i,Math.cos(a)*(rx+q*.075*w),y+p.getZ(i)*h*w-Math.sin(a)*-tilt,Math.sin(a)*(rz+q*.075*w))}g.computeVertexNormals();const ix=g.index;for(let i=0;i<ix.count;i+=3){const t=ix.getX(i);ix.setX(i,ix.getX(i+1));ix.setX(i+1,t)}g.computeVertexNormals();T('torso','knit',g,c)};
  wrap(1.482,.082,.080,.10,-.014,'#b98a35');wrap(1.515,.068,.070,.085,-.012,'#c4953c');
  T('torso','knit',ribbon(co,[[.42,1.46],[.34,1.36],[.30,1.25]],.062,.022,12),'#b98a35',{s:-1})}

 /* arms */
 for(const s of[1,-1]){const sd=s*2.1+5,R=r.ru-.058,U='upper'+s,F='fore'+s;
  const up=surf([[.050,.004,.004],[.046,.022,.026],[.034,.040,.046],[.010,.053+R*.6,.060],[-.03,.057+R,.064],[-.08,.057+R,.061],[-.15,.051+R,.055],[-.23,.046+R,.049],[-.285,.046+R,.048],[-.31,.041,.043],[-.325,.025,.028]],{fold:folds(y=>.0018+.0045*gs(y,-.25,.045)+.0025*gs(y,-.04,.03),80,sd)});
  if(set==='cs2'){B.add(U,'cloth',loft(up,{seg:18,step:.013,y0:-.256}),'#c9cecd',{s});B.add(U,'cloth',loft(up,{seg:18,step:.013,y1:-.256}),C.sl,{s})}else B.add(U,C.mat,loft(up,{seg:18,step:.013}),C.sl,{s});
  if(set!=='rust'){
   const fo=surf([[.04,.025,.028],[.025,.043,.045],[-.01,.049+R,.051],[-.07,.046+R,.049],[-.14,.041+R,.043],[-.205,.036+R,.038],[-.232,.035+R,.037],[-.24,.029,.031]],{fold:folds(y=>.0015+.004*gs(y,-.03,.035)+.003*gs(y,-.19,.03),85,sd+2)});
   B.add(F,'cloth',loft(fo,{seg:16,step:.012}),C.sl,{s});B.add(F,'cloth',loft(fo,{seg:16,off:.004,y0:-.238,y1:-.212}),set==='cs2'?'#23282e':'#3b4148',{s});
   if(set==='cs2'){B.add(U,'cloth',ribbon(up,[[PI/2,.05],[PI/2,-.29]],.034,.0055,18),'#1f6f78',{s});B.add(U,'cloth',loft(up,{seg:18,off:.005,y0:-.262,y1:-.25}),'#f08a3c',{s});hand(B,F,s,skin,'skin')}
   else{B.add(U,'cloth',loft(up,{seg:18,off:.0045,y0:-.2,y1:-.13}),'#d8c640',{s});B.add(U,'refl',loft(up,{seg:18,off:.0075,y0:-.188,y1:-.142}),'#d5d9d6',{s});B.add(F,'smooth',patch(fo,.7,2.6,-.06,.02,.006,{nu:8}),'#3b4148',{s});
    hand(B,F,s,'#4a4f55','cloth');B.add(F,'smooth',patch(surf([[-.225,.02,.027],[-.3,.018,.036],[-.36,.014,.036]]),.7,2.4,-.325,-.25,.005),'#2a2d31',{s})}
  }else{
   const fo=surf([[.03,.03,.032],[.01,.039,.042],[-.03,.0425,.045],[-.08,.041,.044],[-.15,.034,.036],[-.21,.027,.030],[-.255,.0245,.029],[-.265,.02,.024]]);B.add(F,'skin',loft(fo,{seg:16,step:.022}),skin,{s});
   for(const[y,q,h]of[[.012,.055,.03],[-.022,.053,.022]]){const g=surf([[y-h,q-.012],[y-h*.9,q-.002],[y-h*.3,q+.003],[y+h*.4,q+.001],[y+h*.8,q-.012]],{fold:folds(()=>.002,60,sd+y*50)});B.add(F,'canvas',loft(g,{seg:18,step:.012}),y>0?'#8a7350':'#a48c66',{s})}
   hand(B,F,s,skin,'skin');if(s<0)B.add(F,'smooth',loft(fo,{seg:16,off:.004,y0:-.235,y1:-.212}),'#3d2a1c',{s})}
 }

 /* head and headgear */
 const cut=set==='rust'?.012:.008,hs=head(B,skin,hair,set==='rust'?.55:look[2],cut),H=(m,g,c,o)=>B.add('head',m,g,c,o);
 if(set==='cs2'){
  const cap=surf([[.200,.0845,.103,.105],[.206,.0865,.105,.107],[.232,.0845,.102,.106],[.256,.073,.088,.093],[.274,.053,.063,.068],[.285,.028,.032,.036],[.2885,.008,.009,.01],[.289,.001,.001,.001]],{p:2.15});
  H('cloth',loft(cap,{seg:32,step:.009}),'#23282e');H('cloth',loft(cap,{seg:32,off:.0015,y0:.2005,y1:.214}),'#1f6f78');
  for(let i=0;i<6;i++){const a=i*PI/3;H('cloth',ribbon(cap,[[a,.21],[a,.284]],.0045,.0018,10),'#15181c')}H('cloth',ball(.007,8,6),'#1f6f78',{m:mtx(0,.289,0,0,0,0,1,.5,1)});
  const br=new THREE.BoxGeometry(1,1,1,18,1,8),p=br.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)*2,v=p.getZ(i)+.5,e=Math.sqrt(Math.max(0,1-u*u*.93)),x=u*.077;p.setXYZ(i,x,.207+p.getY(i)*.005-.020*u*u-.016*v,.103*Math.sqrt(Math.max(0,1-Math.pow(u*.86,2)))-.012+v*(.012+.066*Math.pow(e,.75)))}br.computeVertexNormals();H('cloth',br,'#23282e');
  B.M('glass',{color:'#ffffff',transparent:true,opacity:.26,roughness:.08,metalness:.1,depthWrite:false,side:THREE.DoubleSide});
  const ls=surf([[.134,.078,.102],[.16,.081,.108],[.182,.081,.107]],{p:2.2});H('glass',loft(ls,{seg:28,a0:-1.15,a1:1.15,y0:.139,y1:.177,step:.01}),'#bfe4e8');
  H('smooth',ribbon(ls,[[-1.17,.177],[0,.179],[1.17,.177]],.0055,.003,28),'#1a1c1f');
  for(const s of[1,-1])H('smooth',new THREE.BoxGeometry(.003,.007,.095),'#1a1c1f',{s,m:mtx(.0805,.172,.012,.06,.02)});
 }
 if(set==='rust'){
  const hat=surf([[.186,.085,.103,.106],[.192,.0885,.1065,.109],[.222,.0885,.106,.109],[.228,.085,.102,.106],[.25,.078,.092,.099],[.272,.062,.071,.079],[.288,.038,.043,.049],[.297,.014,.015,.017],[.299,.001,.001,.001]],{p:2.1,fold:(t,y)=>.0012*Math.sin(t*4+y*70)*ss(.3,.28,y)});
  H('knit',loft(hat,{seg:32,step:.009}),'#56613f');H('knit',loft(hat,{seg:32,step:.012,off:.0035,y0:.188,y1:.224}),'#65714b')}
 if(set==='r6'){
  const hel=surf([[.188,.093,.110,.116],[.195,.097,.114,.121],[.222,.097,.113,.121],[.25,.088,.102,.110],[.275,.069,.080,.087],[.293,.042,.048,.053],[.302,.015,.017,.018],[.3035,.001,.001,.001]],{p:2.15});
  H('smooth',loft(hel,{seg:36,step:.008}),'#e9e7de');H('smooth',loft(hel,{seg:36,off:.0045,y0:.188,y1:.198,step:.006}),'#2b2d31');
  for(const a of[-.36,0,.36])H('smooth',ribbon(hel,[[a,.215],[a*1.1,.25],[a*1.7,.287]],.013,.005,10),a?'#e9e7de':'#cf5a2c');
  for(const s of[1,-1]){H('smooth',patch(hel,1.15,1.5,.222,.246,.0012,{base:0}),'#2b2d31',{s});H('smooth',patch(hel,1.68,2.03,.222,.246,.0012,{base:0}),'#2b2d31',{s});
   H('refl',ribbon(hel,[[.6,.208],[1.4,.208],[2.4,.208]],.011,.0015,14),'#d5d9d6',{s});
   H('smooth',ribbon(surf([[.03,.052,.085,.02],[.06,.060,.09,.05],[.1,.072,.09,.08],[.2,.083,.1,.1]]),[[1.2,.195],[1.15,.12],[.95,.075],[.6,.048]],.011,.004,12),'#25272b',{s})}
  H('smooth',new THREE.CylinderGeometry(.017,.019,.016,16),'#2b2d31',{m:mtx(0,.226,.121,PI/2-.12)});H('refl',new THREE.CylinderGeometry(.013,.013,.004,16),'#f4f6f2',{m:mtx(0,.226,.13,PI/2-.12)})
  H('smooth',ribbon(surf([[.02,.03,.09,.03],[.036,.045,.094,.03],[.06,.055,.097,.04]]),[[-.62,.046],[0,.040],[.62,.046]],.013,.004,10),'#25272b')}

 const g=B.done(),J={};for(const n in B.bones)J[n]=B.bones[n].b;for(const s of[1,-1]){J['upper'+s].rotation.order=J['fore'+s].rotation.order='XYZ'}
 g.userData.people={J,r,ph:Math.random()*TAU,amp:0,dir:1,last:null};pose(g,0,0);return g}

/* ---------- animation ---------- */
function pose(g,t,vx){
 const D=g.userData.people;if(!D)return;const J=D.J,dt=D.last===null?0:clamp(t-D.last,0,.1),sp=Math.abs(vx||0),first=D.last===null;D.last=t;
 const want=Math.min(1,sp/1.4);D.amp=first?want:D.amp+(want-D.amp)*Math.min(1,dt*10);if(sp>.05)D.dir=vx>0?1:-1;
 D.ph=(D.ph+dt*(sp>.05?TAU*(1.05+Math.min(sp,6)*.22):0))%(TAU*64);
 const a=D.amp,br=Math.sin(t*1.7),sw=Math.sin(t*.8);let low=0;
 for(let i=0;i<2;i++){const s=i?-1:1,p=D.ph+i*PI,lift=Math.max(0,Math.sin(p))*a,sp2=-Math.cos(p)*.062*a*D.dir,z=A_TH*s+sp2,k=.07*a+.52*lift,h=-.035*a-.3*lift,T=J['thigh'+s],S=J['shin'+s],F=J['foot'+s];
  T.rotation.set(h,0,z);S.rotation.set(k,0,A_SH*s);F.rotation.set(-(h+k)*.75,0,-(z+A_SH*s));
  const drop=(TH*Math.cos(z)*Math.cos(h)+SH*Math.cos(z+A_SH*s)*Math.cos(h+k));if(drop>low)low=drop;
  const U=J['upper'+s],E=J['fore'+s],q=Math.sin(p+PI)*a;
  U.rotation.set(-.03+.07*q,0,(D.r.out+.008*br)*s);E.rotation.set(-FLEX+.02*br-.06*q,0,-FIN*s)}
 J.root.position.y=low-(TH*Math.cos(A_TH)+SH*Math.cos(A_TH+A_SH));
 J.root.position.x=.003*sw*(1-a);
 J.torso.rotation.set(.012+.004*br,.02*sw*(1-a)+.035*Math.sin(D.ph)*a,-.018*a*D.dir);J.pelvis.rotation.y=-.03*Math.sin(D.ph)*a;
 J.torso.scale.set(1,1+.0015*br,1+.012*br);J.head.rotation.set(-.01-.004*br,-J.torso.rotation.y+.03*sw*(1-a),.018*a*D.dir)}

window.ZPeople={SHAPE,build,pose};
})();
