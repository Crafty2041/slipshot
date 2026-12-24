/* The game itself: input, guns, rounds, opponent, heads-up display.
   Each browser owns its own movement and health. The shooter decides what was hit; the player who made the match keeps score. */
(function(){
'use strict';
const $=id=>document.getElementById(id),M=window.Move,W=window.World,V=window.View,V3=THREE.Vector3;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rad=Math.PI/180,DT=1/120,HP=150,WIN=5,REVEAL=45,clock=()=>performance.now()/1000;
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;

/* ---------- settings ---------- */
const ACTIONS=[['fwd','Forward','KeyW'],['back','Back','KeyS'],['left','Left','KeyA'],['right','Right','KeyD'],['jump','Jump','Space'],['slide','Slide / crouch','ShiftLeft'],['slide2','Slide (second key)','KeyC'],['dash','Dash','KeyQ'],['hook','Grapple (hold)','KeyE'],['nade','Grenade','KeyG'],['reload','Reload','KeyR'],['fire','Fire','Mouse0'],['ads','Aim down sights','Mouse2'],['w0','Rifle','Digit1'],['w1','SMG','Digit2'],['w2','Shotgun','Digit3'],['w3','Hand cannon','Digit4'],['next','Next gun','WheelDown'],['prev','Previous gun','WheelUp']];
const DEF={sens:1.5,adsSens:1,fov:103,vol:60,low:false,full:false,level:'normal',keys:Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]))};
let S={...DEF,keys:{...DEF.keys}};
try{const s=JSON.parse(localStorage.getItem('slipshot')||'null');if(s)S={...S,...s,keys:{...S.keys,...s.keys}}}catch(e){}
const save=()=>{try{localStorage.setItem('slipshot',JSON.stringify(S))}catch(e){}};
const keyName=c=>!c?'none':({Space:'Space',ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',AltLeft:'Alt',Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',Mouse3:'Mouse 4',Mouse4:'Mouse 5',WheelUp:'Wheel up',WheelDown:'Wheel down',CapsLock:'Caps',Tab:'Tab'})[c]||c.replace(/^Key|^Digit/,'').replace('Arrow','');

/* ---------- state ---------- */
const canvas=$('gl');
const me={p:M.create(),yaw:0,pitch:0,hp:HP,life:0,dead:true,w:0,ammo:WEAPONS.map(w=>w.mag),rel:-1,relT:1,next:0,bloom:0,rp:0,ry:0,lastShot:-9,swap:0,nadeCd:0,hurt:-9,fireBuf:0,eye:1.65,dip:0,dipV:0,roll:0,fk:1,shake:0,step:0,flash:0,deadT:0,px:0,py:0,pz:0,look:0};
const foe={on:false,buf:[],off:null,jit:0,s:null,hp:HP,life:-1,dead:true,o:null,step:0,ready:false};
const match={ph:'idle',r:0,sc:[0,0],tm:0,n:0,rm:[false,false]};
let mode='menu',host=true,bot=null,ready=false,locked=false,last=performance.now(),acc=0,T=0,hostSend=0,netSend=0,pingT=0,rtt=0,nades=[],nid=0,dyaw=0,dpitch=0,fps=60,binding=null,hitT=0,hitK='',alive=true;
const G=window.game={me,foe,match,WEAPONS,fake:false,get S(){return S},get mode(){return mode},get bot(){return bot},get host(){return host},get rtt(){return rtt},get fps(){return fps},get nades(){return nades}};
const active=()=>locked||G.fake,mine=()=>host?0:1,playing=()=>mode==='free'||match.ph==='live'||match.ph==='end';
const send=m=>{if(mode==='net')Net.send(m);else if(bot)bot.receive(m)};

/* ---------- input ---------- */
const held=new Set(),tap=new Set();
const act=c=>{for(const a of ACTIONS)if(S.keys[a[0]]===c)return a[0];return null};
function down(c){held.add(c);tap.add(c);const a=act(c);if(!a||me.dead&&mode!=='free')return;
  if(a==='reload')reload();else if(a==='nade')toss();else if(a[0]==='w'&&a.length===2)swap(+a[1]);else if(a==='next')swap((me.w+1)%4);else if(a==='prev')swap((me.w+3)%4);else if(a==='fire')me.fireBuf=.12}
const on=a=>{const c=S.keys[a];return!!c&&(held.has(c)||tap.has(c))};
addEventListener('keydown',e=>{if(binding){e.preventDefault();if(e.code!=='Escape')bind(e.code);else bind(null);return}
  if(!active())return;if(e.code!=='F11'&&e.code!=='F12'&&e.code!=='F5')e.preventDefault();
  if(e.repeat)return;if(match.ph==='over'&&e.code==='KeyR'&&mode!=='free'){rematch();return}down(e.code)});
addEventListener('keyup',e=>held.delete(e.code));
let swallow=false;addEventListener('click',e=>{if(swallow){swallow=false;e.preventDefault();e.stopPropagation()}},true);
addEventListener('mousedown',e=>{if(binding){e.preventDefault();swallow=e.button===0;bind(e.button===0&&e.target!==binding.el?null:'Mouse'+e.button);return}if(active()){e.preventDefault();down('Mouse'+e.button)}});
addEventListener('mouseup',e=>{held.delete('Mouse'+e.button);if(e.button>2)e.preventDefault()});
addEventListener('auxclick',e=>{if(active())e.preventDefault()});addEventListener('contextmenu',e=>{if(mode!=='menu'||binding)e.preventDefault()});
addEventListener('wheel',e=>{const c=e.deltaY>0?'WheelDown':'WheelUp';if(binding){bind(c);return}if(active()&&e.deltaY){down(c);held.delete(c)}},{passive:true});
addEventListener('blur',()=>{held.clear();tap.clear()});
const zoomNow=()=>on('ads')&&canAds()?WEAPONS[me.w].zoom:1,canAds=()=>active()&&!me.dead&&me.rel<0&&!me.p.mantle;
function look(dx,dy){if(me.dead)return;const q=S.sens*.022*rad*(zoomNow()<1?zoomNow()*S.adsSens:1);me.yaw-=dx*q;me.pitch=clamp(me.pitch-dy*q,-1.55,1.55);dyaw+=dx*q;dpitch+=dy*q}
addEventListener('mousemove',e=>{if(!locked)return;if(Math.abs(e.movementX)>1500||Math.abs(e.movementY)>1500)return;look(e.movementX,e.movementY)});
async function lock(){Sfx.start();
  if(S.full&&!document.fullscreenElement)try{await document.documentElement.requestFullscreen();if(navigator.keyboard&&navigator.keyboard.lock)navigator.keyboard.lock().catch(()=>{})}catch(e){}
  try{const r=canvas.requestPointerLock({unadjustedMovement:true});if(r&&r.then)await r}
  catch(e){if(e.name==='NotSupportedError')try{const r=canvas.requestPointerLock();if(r&&r.then)await r}catch(q){lockFail()}else lockFail()}}
const lockFail=()=>{$('pauseNote').textContent='The browser needs a second before it can take the mouse again. Click once more.'};
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;held.clear();tap.clear();if(locked)begin();ui()});
document.addEventListener('pointerlockerror',lockFail);
function begin(){ // the player has clicked in
  $('pauseNote').textContent='';if(ready)return;ready=true;Sfx.start();
  if(mode==='net'){send({t:'r'});tryStart()}else if(mode==='bot')newMatch();else if(mode==='free'){spawnMe(0);say('Free run','No opponent. Learn the routes.',2.4)}}

/* ---------- match ---------- */
function tryStart(){if(mode==='net'&&host&&ready&&foe.ready&&match.ph==='wait')newMatch()}
function newMatch(){match.sc=[0,0];match.rm=[false,false];nextRound()}
function nextRound(){match.r++;setPhase('count',3.2);push()}
function push(){if(!host||mode==='menu'||mode==='free')return;match.n++;if(mode==='net')Net.send({t:'m',n:match.n,ph:match.ph,r:match.r,sc:match.sc,tm:r2(match.tm)})}
function setPhase(ph,tm){const was=match.ph;match.ph=ph;match.tm=tm;
  if(ph==='count'){startRound();Sfx.play('beep')}
  else if(ph==='live'&&was!=='live'){say('Go','',.7);Sfx.play('go')}
  else if(ph==='end'){const w=match.sc[mine()]>G.prev;say(w?'Round won':'Round lost',match.sc[mine()]+' – '+match.sc[1-mine()],2.3,w?'good':'bad')}
  else if(ph==='over'){const w=match.sc[mine()]>=WIN;Sfx.play(w?'win':'lose')}
  ui()}
function startRound(){W.reset();V.refresh();V.clearFx();nades=[];G.prev=match.sc[mine()];spawnMe((match.r+(host?0:1))%2);if(bot)bot.spawn(W.SPAWN[(match.r+1)%2],match.r);foe.dead=false}
function spawnMe(i){const s=W.SPAWN[i];M.place(me.p,s.x,0,s.z);me.p.ev.length=0;Object.assign(me,{yaw:s.yaw,pitch:0,hp:HP,dead:false,ammo:WEAPONS.map(w=>w.mag),rel:-1,next:0,bloom:0,rp:0,ry:0,nadeCd:0,hurt:-9,eye:1.65,dip:0,dipV:0,px:s.x,py:0,pz:s.z,shake:0,flash:0});me.life=mode==='free'?me.life+1:match.r}
function point(who){if(!host||match.ph!=='live')return;match.sc[who]++;if(match.sc[who]>=WIN)setPhase('over',0);else setPhase('end',2.6);push()}
function hostTick(dt){if(match.ph==='count'||match.ph==='end'){const b=Math.ceil(match.tm);match.tm-=dt;if(match.ph==='count'&&Math.ceil(match.tm)<b&&match.tm>0)Sfx.play('beep');if(match.tm<=0&&host){if(match.ph==='count')setPhase('live',0);else nextRound();push()}else match.tm=Math.max(0,match.tm)}
  else if(match.ph==='live')match.tm+=dt;
  if(host&&mode==='net'&&(hostSend-=dt)<=0){hostSend=.5;push()}}
function rematch(){const i=mine();if(match.rm[i]||match.ph!=='over')return;match.rm[i]=true;Sfx.play('ready');if(mode==='bot'){newMatch();return}send({t:'rm'});if(host&&match.rm[1])newMatch();ui()}
function onMatch(m){if(host||m.n<=match.n)return;match.n=m.n;match.sc=[m.sc[0]|0,m.sc[1]|0];
  if(m.r!==match.r){match.r=m.r|0;match.rm=[false,false];setPhase('count',+m.tm);if(m.ph!=='count')setPhase(m.ph,+m.tm)}else if(m.ph!==match.ph)setPhase(String(m.ph),+m.tm);else if(m.ph==='live')match.tm=+m.tm+rtt/2000}

/* ---------- messages from the other player ---------- */
const num=a=>a.every(v=>typeof v==='number'&&isFinite(v));
function onMsg(m){try{handle(m)}catch(e){console.warn('Ignored a bad message',e)}}
function handle(m){const now=clock();switch(m.t){
  case's':{if(!num([m.T,...m.p,...m.v,...m.a,m.hp,m.l]))return;const d=now-m.T;if(foe.off===null||d<foe.off)foe.off=d;else foe.off+=(d-foe.off)*.003;foe.jit+=(Math.min(.2,d-foe.off)-foe.jit)*.06;
    if(m.l!==foe.life){foe.buf.length=0;foe.life=m.l;foe.dead=!!(m.f&16)}const b=foe.buf;if(b.length&&m.T<=b[b.length-1].T){if(m.T<b[0].T)return;let i=b.length;while(i>0&&b[i-1].T>m.T)i--;b.splice(i,0,m)}else b.push(m);if(b.length>40)b.shift();foe.hp=m.hp;foe.on=true;if(m.f&16)foe.dead=true;break}
  case'm':onMatch(m);break;
  case'f':{if(!foe.o||!foe.on)return;const w=WEAPONS[clamp(m.w|0,0,3)],a=foe.o.muzzle||new V3(foe.s.x,foe.s.y+1.4,foe.s.z);foe.o.flash=.05;foe.o.rec=1;Sfx.play(w.id,a);
    for(const q of m.e.slice(0,12)){if(!num(q))continue;const b=new V3(q[0],q[1],q[2]);V.trail(a,b,false);const s=W.solids[q[6]];if(s)V.impact(b,{x:q[3],y:q[4],z:q[5]},s)}
    const q=m.e[0];if(q){const ab=new V3(q[0]-a.x,q[1]-a.y,q[2]-a.z),l=ab.length(),e=new V3(me.p.x-a.x,me.p.y+1.4-a.y,me.p.z-a.z),t=e.dot(ab)/(l||1);if(t>2&&t<l&&e.addScaledVector(ab,-t/(l||1)).length()<1.5)Sfx.play('tick')}break}
  case'h':if(m.l===me.life)hurt(+m.d,+m.x,+m.z,m.w,!!m.hd);break;
  case'k':if(m.l!==foe.life||foe.dead)return;foe.dead=true;if(foe.s)V.burst(foe.s.x,foe.s.y,foe.s.z);Sfx.play('kill');hitMark('kill');say(m.w===9?'They blew themselves up':'Eliminated',m.w<4&&m.w>=0?WEAPONS[m.w].name+' '+WEAPONS[m.w].kind.toLowerCase():m.w===4?'Grenade':'',1.6,'good');point(mine());break;
  case'b':breakIds(m.b);break;
  case'g':if(num([...m.p,...m.v]))nades.push({id:m.i,own:false,x:m.p[0],y:m.p[1],z:m.p[2],vx:m.v[0],vy:m.v[1],vz:m.v[2],t:0,m:V.nade()});Sfx.play('throw',{x:m.p[0],y:m.p[1],z:m.p[2]});break;
  case'x':{if(!num(m.p))return;const i=nades.findIndex(n=>!n.own&&n.id===m.i);if(i>=0){V.drop(nades[i].m);nades.splice(i,1)}boom(m.p,m.b);if(m.d&&m.l===me.life)hurt(+m.d,m.p[0],m.p[2],4,false);shove(m.p);break}
  case'e':if(foe.s){Sfx.play(String(m.e),foe.s)}break;
  case'r':foe.ready=true;tryStart();ui();break;
  case'rm':match.rm[1-mine()]=true;if(host&&match.rm[0])newMatch();ui();break;
  case'p':Net.send({t:'q',a:m.a});if(m.r&&!foe.ready){foe.ready=true;tryStart();ui()}break;
  case'q':rtt=rtt?lerp(rtt,performance.now()-m.a,.3):performance.now()-m.a;break}}

/* ---------- damage ---------- */
function hurt(d,x,z,w,head){if(me.dead||!playing()||!(d>0))return;d=Math.min(d,200);me.hp-=d;me.hurt=T;me.shake=Math.min(1,me.shake+d*.008);Sfx.play('hurt');dirMark(x,z,d);if(me.hp<=0)die(w)}
function die(w){me.dead=true;me.hp=0;me.deadT=0;me.p.hook=null;V.burst(me.p.x,me.p.y,me.p.z);Sfx.play('dead');send({t:'k',l:me.life,w});say('Down',w===9?'Your own grenade':foe.on?'':'',1.6,'bad');point(1-mine())}
function breakIds(ids){let n=0;for(const i of ids||[]){const s=W.solids[i];if(!s||!s.max||!s.alive)continue;s.alive=false;V.setBroken(s);V.shatter(s);if(n++<2)Sfx.play('smash',{x:(s.x0+s.x1)/2,y:(s.y0+s.y1)/2,z:(s.z0+s.z1)/2})}}

/* ---------- guns ---------- */
function reload(){const w=WEAPONS[me.w];if(me.dead||me.rel>=0||me.ammo[me.w]>=w.mag||me.swap>0)return;me.rel=0;me.relT=w.reload;Sfx.play('reload')}
function swap(i){if(i===me.w||me.dead)return;me.w=i;me.rel=-1;me.swap=.26;me.bloom=0;me.next=Math.max(me.next,T+.24);Sfx.play('swap')}
const eyeAt=(o)=>o.set(V.camera.position.x,V.camera.position.y,V.camera.position.z);
const dirOf=(y,p,o)=>o.set(-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
function spread(){const w=WEAPONS[me.w],a=on('ads')&&canAds(),sp=M.speed(me.p),mv=me.p.sliding?.15:Math.min(1,sp/8);return(a?w.ads+w.move*.25*mv:w.hip+w.move*mv+(me.p.ground?0:.35))+me.bloom*(a?.35:1)}
const o1=new V3(),d1=new V3(),mz=new V3();
function guns(dt){const w=WEAPONS[me.w];me.swap=Math.max(0,me.swap-dt);me.bloom=Math.max(0,me.bloom-dt*3.2);me.fireBuf-=dt;me.flash-=dt;me.nadeCd=Math.max(0,me.nadeCd-dt);
  if(T-me.lastShot>.07){const k=Math.exp(-dt*9);me.rp*=k;me.ry*=k}
  if(me.rel>=0){me.rel+=dt/me.relT;if(me.rel>=1){me.rel=-1;me.ammo[me.w]=w.mag;Sfx.play('reloaded')}}
  if(me.dead||!playing())return;
  const want=active()&&(w.auto?on('fire')||me.fireBuf>0:me.fireBuf>0);if(!want)return;
  if(me.ammo[me.w]<=0){if(me.fireBuf>0&&me.rel<0)Sfx.play('dry');me.fireBuf=0;reload();return}
  if(T<me.next||me.swap>0)return;if(me.rel>=0)me.rel=-1;
  me.next=Math.max(me.next+60/w.rpm,T);if(me.next<T+60/w.rpm*.5)me.next=T+60/w.rpm;me.fireBuf=0;shot(w)}
function shot(w){me.ammo[me.w]--;me.lastShot=T;me.flash=.045;eyeAt(o1);const sp=spread()*rad,ev=[];let dmg=0,head=false,brk=[];V.muzzleWorld(mz);const from=mz.clone(),aimP=me.pitch+me.rp,aimY=me.yaw+me.ry;
  for(let i=0;i<w.pellets;i++){const a=Math.random()*Math.PI*2,q=sp*(w.pellets>1?Math.sqrt((i+Math.random())/w.pellets):Math.sqrt(Math.random()));
    dirOf(aimY,aimP,d1);const rx=Math.cos(aimY),rz=-Math.sin(aimY),t1=Math.tan(q)*Math.cos(a),t2=Math.tan(q)*Math.sin(a),ux=Math.sin(aimY)*Math.sin(aimP),uy=Math.cos(aimP),uz=Math.cos(aimY)*Math.sin(aimP);d1.x+=rx*t1+ux*t2;d1.y+=uy*t2;d1.z+=rz*t1+uz*t2;d1.normalize();
    const r=W.ray(o1.x,o1.y,o1.z,d1.x,d1.y,d1.z,140),mt=r?r.t:140,h=foe.on&&!foe.dead&&foe.o&&foe.o.hb.length?V.hitBody(foe.o.hb,o1,d1,mt):null,t=h?h.t:mt,e=new V3(o1.x+d1.x*t,o1.y+d1.y*t,o1.z+d1.z*t);
    if(h){const fall=1-(1-w.min)*clamp((t-w.near)/(w.far-w.near),0,1);dmg+=w.dmg*fall*(h.head?w.head:1);head=head||h.head;if(i<4)V.blood(e,h.head)}
    else if(r){V.impact(e,{x:r.nx,y:r.ny,z:r.nz},r.s);if(r.s.max&&r.s.alive){r.s.hp-=w.dmg;if(r.s.hp<=0){brk.push(r.s.id);breakIds([r.s.id])}}}
    V.trail(from,e,true);ev.push([r2(e.x),r2(e.y),r2(e.z),h||!r?0:r3(r.nx),h||!r?0:r3(r.ny),h||!r?0:r3(r.nz),h||!r?-1:r.s.id])}
  send({t:'f',w:me.w,e:ev});if(brk.length)send({t:'b',b:brk});
  if(dmg>0){dmg=Math.round(dmg);send({t:'h',l:foe.life,d:dmg,hd:head?1:0,w:me.w,x:r2(me.p.x),z:r2(me.p.z)});if(!foe.dead){hitMark(head?'head':'hit');Sfx.play(head?'head':'hit');dmgNum(dmg,head)}G.dealt=(G.dealt||0)+dmg}
  Sfx.play(w.id);V.kick(w.kick);const a=on('ads')?.8:1;me.rp+=w.up*rad*a*(.85+Math.random()*.3);me.ry+=(Math.random()-.5)*2*w.side*rad*a;me.pitch=Math.min(1.55,me.pitch+w.up*rad*a*.35);me.bloom=Math.min(2.2,me.bloom+w.bloom);me.shake=Math.min(1,me.shake+w.kick*.05)}

/* ---------- grenades ---------- */
function toss(){if(me.dead||!playing()||me.nadeCd>0)return;me.nadeCd=8;eyeAt(o1);dirOf(me.yaw,clamp(me.pitch+.09,-1.5,1.5),d1);const n={id:++nid,own:true,x:o1.x+d1.x*.4,y:o1.y+d1.y*.4-.08,z:o1.z+d1.z*.4,vx:d1.x*21+me.p.vx*.5,vy:d1.y*21+Math.max(0,me.p.vy)*.4,vz:d1.z*21+me.p.vz*.5,t:0,m:V.nade()};nades.push(n);Sfx.play('throw');V.kick(.5);
  send({t:'g',i:n.id,p:[r2(n.x),r2(n.y),r2(n.z)],v:[r2(n.vx),r2(n.vy),r2(n.vz)]})}
function nadeStep(dt){for(let i=nades.length-1;i>=0;i--){const n=nades[i];n.t+=dt;const l=Math.hypot(n.vx,n.vy,n.vz)*dt||1e-6,dx=n.vx*dt/l,dy=n.vy*dt/l,dz=n.vz*dt/l,r=W.ray(n.x,n.y,n.z,dx,dy,dz,l+.1);let hit=!!r;
    if(n.own&&!hit&&foe.on&&!foe.dead&&foe.s){const q=foe.s;if(Math.hypot(n.x-q.x,n.z-q.z)<.55&&n.y>q.y-.1&&n.y<q.y+q.h+.1)hit=true}
    if(hit&&r){n.x+=dx*Math.max(0,r.t-.1);n.y+=dy*Math.max(0,r.t-.1);n.z+=dz*Math.max(0,r.t-.1)}else if(!hit){n.x+=dx*l;n.y+=dy*l;n.z+=dz*l}
    n.vy-=15*dt;n.m.position.set(n.x,n.y,n.z);n.m.rotation.x+=dt*9;n.m.visible=!(hit&&!n.own);
    if(n.own&&(hit||n.t>4||n.y<-5)){V.drop(n.m);nades.splice(i,1);explode(n)}else if(!n.own&&(n.t>5)){V.drop(n.m);nades.splice(i,1)}else if(!n.own&&hit){n.vx=n.vy=n.vz=0}}}
function blast(p,q,h){const cx=q.x,cy=q.y+h*.5,cz=q.z,d=Math.max(0,Math.hypot(cx-p[0],cy-p[1],cz-p[2])-.45);if(d>4.4)return 0;const a=W.ray(p[0],p[1],p[2],(cx-p[0]),(cy-p[1]),(cz-p[2]),1),k=a?(a.s.max?.6:.0):1;return 95*(1-d/4.4*.75)*k}
function explode(n){const p=[r2(n.x),r2(n.y),r2(n.z)];const d=foe.on&&!foe.dead&&foe.s?Math.round(blast(p,foe.s,foe.s.h)):0,self=Math.round(blast(p,me.p,me.p.h)*.35),ids=W.near(p[0],p[1],p[2],2.4);boom(p,ids);send({t:'x',i:n.id,p,b:ids,d,l:foe.life});if(d){hitMark('hit');Sfx.play('hit');dmgNum(d,false)}shove(p);if(self&&!me.dead)hurt(self,p[0],p[2],9,false)}
function boom(p,ids){V.boom(p[0],p[1],p[2]);Sfx.play('boom',{x:p[0],y:p[1],z:p[2]});breakIds(ids);const d=Math.hypot(me.p.x-p[0],me.p.y+1-p[1],me.p.z-p[2]);me.shake=Math.min(1,me.shake+Math.max(0,1-d/16))}
function shove(p){if(me.dead||match.ph==='count')return;const dx=me.p.x-p[0],dy=me.p.y+.9-p[1],dz=me.p.z-p[2],d=Math.hypot(dx,dy,dz);if(d>4.6)return;const k=(1-d/4.6)*15/(d||1);me.p.vx+=dx*k;me.p.vz+=dz*k;me.p.vy=Math.max(me.p.vy,0)+Math.min(11,4+Math.max(0,dy)*k);me.p.ground=false;me.p.sliding=false;me.p.coyote=0;me.p.mantle=null}

/* ---------- the opponent on screen ---------- */
function foeFrame(dt){if(!foe.on||!foe.o){return}const b=foe.buf;if(!b.length)return;
  const delay=mode==='bot'?.02:clamp(foe.jit*2.6+.03,.034,.16),t=clock()-foe.off-delay;let i=b.length-1;while(i>0&&b[i].T>t)i--;const a=b[i],c=b[i+1];let s;
  const mk=(p,v,q,z)=>({x:p[0],y:p[1],z:p[2],vx:v[0],vy:v[1],vz:v[2],yaw:q[0],pitch:q[1],ground:!!(z.f&1),sliding:!!(z.f&2),h:z.f&4?M.LOW:M.STAND,reload:!!(z.f&32),w:clamp(z.w|0,0,3),hook:z.h&&num(z.h)?z.h:null});
  if(c&&t>a.T){const u=clamp((t-a.T)/(c.T-a.T||1),0,1),jump=Math.hypot(c.p[0]-a.p[0],c.p[1]-a.p[1],c.p[2]-a.p[2])>6,k=jump?1:u;let dy=c.a[0]-a.a[0];dy=Math.atan2(Math.sin(dy),Math.cos(dy));s=mk([0,1,2].map(j=>lerp(a.p[j],c.p[j],k)),[0,1,2].map(j=>lerp(a.v[j],c.v[j],k)),[a.a[0]+dy*k,lerp(a.a[1],c.a[1],k)],k>.5?c:a)}
  else{const e=clamp(t-a.T,0,.12);s=mk([a.p[0]+a.v[0]*e,Math.max(0,a.p[1]+a.v[1]*e),a.p[2]+a.v[2]*e],a.v,a.a,a)}
  foe.s=s;foe.o.g.visible=!foe.dead;V.pose(foe.o,s,dt);if(foe.dead){foe.o.rope.visible=false;return}
  const sp=Math.hypot(s.vx,s.vz);if(s.ground&&!s.sliding&&sp>4.2){foe.step+=sp*dt;if(foe.step>2.3){foe.step=0;Sfx.play('step',s)}}}

/* ---------- each frame ---------- */
const inp={f:0,s:0,jump:false,slide:false,dash:false,hook:false,ads:false,yaw:0,pitch:0,frozen:false};
function frame(now){if(!alive)return;requestAnimationFrame(frame);const real=(now-last)/1000;last=now;const dt=clamp(real,0,.1);if(real>0)fps+=(1/Math.max(real,.001)-fps)*.05;T+=dt;
  try{tick(dt,now/1000)}catch(e){console.error(e);if(!G.err)G.err=String(e&&e.stack||e)}}
function tick(dt,now){
  if(mode==='menu'){const a=now*.05;V.camera.position.set(Math.cos(a)*25,10.5+Math.sin(a*1.7)*2,Math.sin(a)*18.5);V.camera.lookAt(0,2.6,0);V.camera.rotation.z=0;setFov(62);V.fxFrame(dt,now);V.board(5,5,'1V1');V.render(false);return}
  hostTick(dt);
  if(mode==='net'&&(pingT-=dt)<=0){pingT=1;Net.send({t:'p',a:performance.now(),r:ready?1:0})}
  // movement
  const p=me.p,frozen=mode!=='free'&&(match.ph==='count'||match.ph==='wait'||match.ph==='over');
  if(!me.dead){acc+=dt;let n=0;
    while(acc>=DT&&n++<14){const a=active();inp.f=a?(on('fwd')?1:0)-(on('back')?1:0):0;inp.s=a?(on('right')?1:0)-(on('left')?1:0):0;inp.jump=a&&on('jump');inp.slide=a&&(on('slide')||on('slide2'));inp.dash=a&&on('dash');inp.hook=a&&on('hook');inp.ads=on('ads')&&canAds();inp.yaw=me.yaw;inp.pitch=me.pitch;inp.frozen=frozen;
      me.px=p.x;me.py=p.y;me.pz=p.z;M.step(p,inp,DT);acc-=DT;tap.clear();
      if(p.ev.length){for(const e of p.ev){if(e==='land'){me.dipV-=Math.min(2.6,p.fall*.17);if(p.fall<5)continue}else if(e==='jump')me.dipV+=.5;Sfx.play(e);if(e!=='hookmiss')send({t:'e',e})}p.ev.length=0}}
    if(T-me.hurt>6&&me.hp<HP)me.hp=Math.min(HP,me.hp+28*dt);
    if(p.ground&&!p.sliding){const sp=M.speed(p);if(sp>4){me.step+=sp*dt;if(me.step>2.35){me.step=0;Sfx.play('step')}}}}
  else{me.deadT+=dt;if(mode==='free'&&me.deadT>1.2)spawnMe(0)}
  const spd=M.speed(p),k=r=>1-Math.exp(-dt*r),u=acc/DT;
  // camera
  const eyeT=p.sliding?.82:p.h<1.5?.95:1.65;me.eye+=(eyeT-me.eye)*k(p.sliding?17:14);me.dipV+=(-me.dip*190-me.dipV*19)*dt;me.dip+=me.dipV*dt;
  const strafe=inp.s*(p.ground?1:.6);me.roll+=((p.sliding?.038:0)-strafe*.011-me.roll)*k(10);me.shake*=Math.exp(-dt*7);
  const cam=V.camera;cam.position.set(lerp(me.px,p.x,u),lerp(me.py,p.y,u)+me.eye+me.dip-p.step,lerp(me.pz,p.z,u));
  const sh=me.shake*me.shake*.02;
  if(me.dead&&foe.s){cam.position.y+=Math.min(1.1,me.deadT*1.4);const dx=foe.s.x-cam.position.x,dz=foe.s.z-cam.position.z,ty=Math.atan2(-dx,-dz);me.yaw+=Math.atan2(Math.sin(ty-me.yaw),Math.cos(ty-me.yaw))*k(4);me.pitch+=(clamp(Math.atan2(foe.s.y+1-cam.position.y,Math.hypot(dx,dz)),-1.2,1)-me.pitch)*k(4)}
  cam.rotation.set(clamp(me.pitch+me.rp+Math.sin(now*61)*sh,-1.56,1.56),me.yaw+me.ry+Math.sin(now*47)*sh,me.roll+Math.sin(now*53)*sh*.6);
  const ads=on('ads')&&canAds(),w=WEAPONS[me.w];me.ads=lerp(me.ads||0,ads?1:0,k(18));me.fk+=(1+clamp((Math.hypot(spd,p.vy*.4)-9)*.013,0,.13)-me.fk)*k(8);
  const base=2*Math.atan(Math.tan(S.fov*rad/2)*9/16);setFov(2*Math.atan(Math.tan(base/2)*lerp(me.fk,w.zoom,me.ads))/rad);cam.updateMatrixWorld();
  Object.assign(Sfx.ear,{x:cam.position.x,y:cam.position.y,z:cam.position.z,yaw:me.yaw});Sfx.motion(p.sliding&&!me.dead,me.dead?0:Math.hypot(spd,p.vy*.6));
  // opponent, guns, grenades
  if(bot)bot.update(dt,me,match.ph==='live');foeFrame(dt);guns(dt);nadeStep(dt);
  if(mode==='net'&&T-netSend>=1/62&&Net.backlog<16000){netSend=T;Net.send({t:'s',T:r3(clock()),p:[r3(p.x),r3(p.y),r3(p.z)],v:[r2(p.vx),p.ground?0:r2(p.vy),r2(p.vz)],a:[r3(me.yaw),r3(me.pitch)],f:(p.ground?1:0)|(p.sliding?2:0)|(p.h<1.5?4:0)|(ads?8:0)|(me.dead?16:0)|(me.rel>=0?32:0),w:me.w,h:p.hook?[r2(p.hook.x),r2(p.hook.y),r2(p.hook.z)]:0,hp:Math.round(me.hp),l:me.life})}
  V.gunFrame({w:me.w,ads,speed:spd,ground:p.ground,sliding:p.sliding,dyaw:dyaw/Math.max(dt,.004)*.012,dpitch:dpitch/Math.max(dt,.004)*.012,reload:me.rel,swap:me.swap/.26,flash:me.flash>0,vy:p.ground?0:p.vy,visible:!me.dead,hook:!!p.hook},dt);dyaw=dpitch=0;
  V.rope(me.dead?null:p.hook);V.fxFrame(dt,now);V.board(match.sc[mine()],match.sc[1-mine()],mode==='free'?'FREE RUN':match.ph==='wait'?'WAITING':'ROUND '+match.r);V.render(!me.dead);hud(dt,spd,now)}
let fovNow=0;function setFov(f){if(Math.abs(f-fovNow)<.01)return;fovNow=f;V.camera.fov=f;V.camera.updateProjectionMatrix()}

/* ---------- heads-up display ---------- */
const memo={};const put=(id,v)=>{if(memo[id]!==v){memo[id]=v;$(id).textContent=v}},sty=(id,k,v)=>{const q=id+k;if(memo[q]!==v){memo[q]=v;$(id).style.setProperty(k,v)}},cls=(id,c,v)=>{const q=id+'.'+c;if(memo[q]!==v){memo[q]=v;$(id).classList.toggle(c,v)}};
let sayT=0;function say(a,b,t,c){$('msgA').textContent=a;$('msgB').textContent=b||'';$('msg').className='on '+(c||'');sayT=t}
function hitMark(k){hitT=k==='kill'?.32:k==='head'?.2:.14;$('hit').className='on '+k}
function dmgNum(d,h){const e=document.createElement('b');e.textContent=d;if(h)e.className='head';e.style.setProperty('--x',(Math.random()*50+18)+'px');e.style.setProperty('--y',(-Math.random()*26-8)+'px');$('nums').append(e);setTimeout(()=>e.remove(),620)}
const marks=[];function dirMark(x,z,d){const e=document.createElement('i');$('dirs').append(e);marks.push({e,x,z,t:1.1});if(marks.length>5){marks[0].e.remove();marks.shift()}}
const pv=new V3();
function hud(dt,spd,now){const w=WEAPONS[me.w],p=me.p;
  put('hp',Math.ceil(me.hp));sty('hpBar','--v',(me.hp/HP).toFixed(3));cls('hpBox','low',me.hp<50&&!me.dead);sty('hurtV','opacity',(clamp(1-(T-me.hurt)/.7,0,1)*.65+(me.hp<50&&!me.dead?.28:0)).toFixed(2));
  put('ammo',me.ammo[me.w]);put('mag',w.mag);put('gunName',w.name);put('gunKind',w.kind);cls('ammoBox','low',me.ammo[me.w]<=w.mag*.25);cls('ammoBox','rel',me.rel>=0);sty('relBar','--v',(me.rel>=0?me.rel:0).toFixed(2));
  for(let i=0;i<4;i++)cls('g'+i,'on',me.w===i);
  put('speed',spd.toFixed(1));sty('speedBar','--v',clamp(spd/18,0,1).toFixed(2));cls('speedBox','fast',spd>10.5);
  sty('dash0','--v',(p.dash>=1?1:1-p.dashCd/M.C.dashCd).toFixed(2));sty('dash1','--v',(p.dash>=2?1:p.dash===1?1-p.dashCd/M.C.dashCd:0).toFixed(2));cls('abDash','ok',p.dash>0);
  sty('hookV','--v',(p.hook?0:1-p.hookCd/M.C.hookCd).toFixed(2));cls('abHook','ok',p.hookCd<=0||!!p.hook);sty('nadeV','--v',(1-me.nadeCd/8).toFixed(2));cls('abNade','ok',me.nadeCd<=0);
  const px=Math.tan(spread()*rad)/Math.tan(V.camera.fov*rad/2)*innerHeight/2;sty('cross','--g',(3+Math.min(90,px)).toFixed(1)+'px');cls('cross','ads',on('ads')&&canAds());cls('cross','hide',me.dead);
  if(hitT>0&&(hitT-=dt)<=0)$('hit').className='';if(sayT>0&&(sayT-=dt)<=0)$('msg').className='';
  for(let i=marks.length-1;i>=0;i--){const m=marks[i];m.t-=dt;if(m.t<=0){m.e.remove();marks.splice(i,1);continue}const a=Math.atan2(-(m.x-p.x),-(m.z-p.z))-me.yaw;m.e.style.transform=`rotate(${(-a/rad).toFixed(1)}deg)`;m.e.style.opacity=Math.min(1,m.t*1.6)}
  const a=match.sc[mine()],b=match.sc[1-mine()];for(let i=0;i<WIN;i++){cls('a'+i,'on',i<a);cls('b'+i,'on',i<b)}
  const show=match.ph==='count'?String(Math.max(1,Math.ceil(match.tm-.2))):'';put('count',show);if(show!==memo.cc){memo.cc=show;const e=$('count');e.style.animation='none';void e.offsetWidth;e.style.animation=''}
  const left=REVEAL-match.tm;put('timer',mode==='free'?'FREE':match.ph==='live'?left>0?'0:'+String(Math.ceil(left)).padStart(2,'0'):'REVEAL':match.ph==='wait'?'–':'R'+match.r);cls('timer','hot',match.ph==='live'&&left<=0);
  const rev=match.ph==='live'&&left<=0&&foe.on&&!foe.dead&&foe.s&&!me.dead;if(rev){pv.set(foe.s.x,foe.s.y+2.15,foe.s.z).project(V.camera);const f=pv.z<1&&Math.abs(pv.x)<1.05&&Math.abs(pv.y)<1.05;cls('mark','on',f);if(f){$('mark').style.transform=`translate(${((pv.x+1)/2*innerWidth).toFixed(1)}px,${((1-pv.y)/2*innerHeight).toFixed(1)}px)`;put('markD',Math.round(Math.hypot(foe.s.x-p.x,foe.s.z-p.z))+' m')}}else cls('mark','on',false);
  if((G.hudT=(G.hudT||0)-dt)<=0){G.hudT=.5;put('net',Math.round(fps)+' fps'+(mode==='net'?'  ·  '+Math.round(rtt)+' ms':''))}}

/* ---------- screens ---------- */
function ui(){const m=mode==='menu',over=match.ph==='over'&&!m,wait=mode==='net'&&match.ph==='wait';document.body.dataset.mode=mode;$('menu').hidden=!m;$('hud').hidden=m;$('over').hidden=!over;$('pause').hidden=m||active()||over;$('overActs').hidden=active();
  $('waitNote').hidden=!(wait&&ready);
  if(over){const a=match.sc[mine()],b=match.sc[1-mine()];$('overT').textContent=a>b?'You win':'You lose';$('overS').textContent=a+' – '+b;$('over').className=a>b?'good':'bad';$('overN').textContent=match.rm[mine()]?'Waiting for the other player…':match.rm[1-mine()]?'They want a rematch. Press R.':active()?'Press R for a rematch, or Esc for the menu.':'Same map, scores back to zero.'}
  if(!$('pause').hidden){const f=!ready;$('pauseT').textContent=f?(mode==='net'?'Connected':mode==='bot'?'Practice match':'Free run'):'Paused';$('pauseS').textContent=f?(mode==='net'?(foe.ready?'The other player is ready. Click to start.':'Click to get ready. The match starts when you both have.'):mode==='bot'?'First to five rounds against the bot.':'No opponent. Reset with your own grenade.'):mode==='net'?'The match keeps going while you are here.':'Click to carry on.'}}
function enter(k,isHost){mode=k;host=isHost;ready=false;bot=null;Object.assign(foe,{on:false,buf:[],off:null,jit:0,s:null,hp:HP,life:-1,dead:true,ready:false,step:0});Object.assign(match,{ph:k==='free'?'idle':'wait',r:0,sc:[0,0],tm:0,n:0,rm:[false,false]});rtt=0;me.life=0;me.w=0;W.reset();V.refresh();V.clearFx();nades=[];$('msg').className='';
  if(!foe.o)foe.o=V.fighter();foe.o.g.visible=false;foe.o.rope.visible=false;spawnMe(isHost?0:1);acc=0;
  if(k==='bot'){bot=Bot.create(S.level,onMsg);foe.off=null}
  $('wait').hidden=true;show('');ui();if(G.fake)begin()}
function leave(note){Net.close();mode='menu';bot=null;ready=false;match.ph='idle';if(foe.o){foe.o.g.visible=false;foe.o.rope.visible=false}V.rope(null);Sfx.motion(false,0);if(document.pointerLockElement)document.exitPointerLock();W.reset();V.refresh();V.clearFx();$('wait').hidden=true;$('main').hidden=false;status(note||'');ui()}
const status=(t,bad)=>{$('status').textContent=t;$('status').classList.toggle('bad',!!bad)};
const web=/^https?:$/.test(location.protocol),linkFor=c=>location.origin+location.pathname+'#'+c;
const netH={msg:onMsg,state(s,w){if(s==='waiting'){$('code').textContent=w;$('waitHint').textContent=web?'Send your friend the link. The match opens as soon as they join.':'Your friend opens their copy of the game and types this code.';$('copy').textContent=web?'Copy link':'Copy code';$('copy').disabled=false}
  else if(s==='open'){Sfx.play('ready');enter('net',G.hosting)}else if(s==='lost')leave(w)}};
function hostGame(){Sfx.start();G.hosting=true;$('main').hidden=true;$('wait').hidden=false;$('code').textContent='·····';$('waitHint').textContent='Getting a code…';$('copy').disabled=true;status('');Net.host(netH)}
function joinGame(c){c=(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==5){status('The code has 5 letters or numbers.',true);$('joinCode').focus();return}Sfx.start();G.hosting=false;status('Joining '+c+'…');$('joinCode').value=c;Net.join(c,netH)}
G.host_=hostGame;G.join=joinGame;G.enter=enter;G.leave=leave;G.look=look;G.down=down;G.up=c=>held.delete(c);G.begin=begin;G.spawnMe=spawnMe;G.ui=ui;G.setPhase=setPhase;G.hurt=hurt;G.tick=tick;G.onMsg=onMsg;
function show(id){for(const k of['settings','how'])$(k).hidden=k!==id}
$('bHost').onclick=hostGame;$('fJoin').onsubmit=e=>{e.preventDefault();joinGame($('joinCode').value)};$('cancel').onclick=()=>leave();$('bBot').onclick=()=>enter('bot',true);$('bFree').onclick=()=>enter('free',true);
$('copy').onclick=async()=>{const c=$('code').textContent,t=web?linkFor(c):c;try{await navigator.clipboard.writeText(t);$('copy').textContent='Copied'}catch(e){$('waitHint').textContent=t}};
for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>show(b.dataset.show);for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>{show('');save()};
$('resume').onclick=lock;$('quit').onclick=()=>leave();$('bRe').onclick=()=>{rematch();if(!active())lock()};$('bQuit').onclick=()=>leave();canvas.onclick=()=>{if(mode!=='menu'&&!locked)lock()};
for(const b of document.querySelectorAll('#level button'))b.onclick=()=>{S.level=b.dataset.v;save();fill()};
/* settings */
const SL=[['sens',v=>v.toFixed(2)],['adsSens',v=>v.toFixed(2)],['fov',v=>v+'°'],['vol',v=>v+'%']];
for(const[k,f]of SL)$('s_'+k).oninput=e=>{S[k]=+e.target.value;$('o_'+k).textContent=f(S[k]);if(k==='vol')Sfx.volume(S.vol/100);save()};
$('s_low').onchange=e=>{S.low=e.target.checked;V.quality(S.low);save()};$('s_full').onchange=e=>{S.full=e.target.checked;save();if(!S.full&&document.fullscreenElement)document.exitFullscreen()};
$('reset').onclick=()=>{S.keys={...DEF.keys};save();fill()};
function bind(c){const b=binding;binding=null;if(c){for(const k in S.keys)if(S.keys[k]===c&&k!==b.k)S.keys[k]=S.keys[b.k]==='' ?'':S.keys[b.k];S.keys[b.k]=c;save()}fill()}
function fill(){for(const[k,f]of SL){$('s_'+k).value=S[k];$('o_'+k).textContent=f(S[k])}$('s_low').checked=S.low;$('s_full').checked=S.full;for(const b of document.querySelectorAll('#level button'))b.setAttribute('aria-pressed',b.dataset.v===S.level);
  const box=$('keys');box.textContent='';for(const[k,n]of ACTIONS){const l=document.createElement('span');l.textContent=n;const b=document.createElement('button');b.className='key';b.type='button';b.textContent=keyName(S.keys[k]);b.setAttribute('aria-label',n+': '+keyName(S.keys[k])+'. Change');b.onclick=()=>{if(binding)return;b.textContent='Press a key';b.classList.add('wait');binding={k,el:b}};box.append(l,b)}
  $('ctrlNote').hidden=!Object.values(S.keys).some(c=>/^Control/.test(c));for(const e of document.querySelectorAll('[data-key]'))e.textContent=keyName(S.keys[e.dataset.key])}
addEventListener('beforeunload',e=>{if(mode==='net'&&match.ph!=='over'){e.preventDefault();e.returnValue=''}});
setInterval(()=>{if(document.hidden&&mode==='net')Net.send({t:'p',a:performance.now(),r:ready?1:0})},1000);

/* ---------- go ---------- */
try{V.init(canvas);if(S.low)V.quality(true);Sfx.volume(S.vol/100);fill();ui();requestAnimationFrame(t=>{last=t;frame(t)});document.body.classList.add('up')}
catch(e){console.error(e);G.err=String(e&&e.stack||e);status('3D could not start in this browser. Try Chrome, Edge or Firefox on a computer with graphics acceleration turned on.',true);document.body.classList.add('up');$('menu').hidden=false}
const h=location.hash.slice(1);if(/^[A-Za-z0-9]{5}$/.test(h)){history.replaceState(null,'',location.pathname+location.search);joinGame(h)}
})();
