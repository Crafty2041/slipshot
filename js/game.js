/* The game itself: input, guns, the other players, messages between browsers, camera.
   Each browser owns its own movement and health. The shooter decides what was hit. The browser that made the match
   passes messages on, runs the bots and keeps the score (match.js). Everything drawn over the scene is in ui.js. */
(function(){
'use strict';
// browsers may keep files for ten minutes after an update, so an old page can meet these newer scripts: load the page again, once
const BUILD='7',TALK='2'; // BUILD: which files. TALK: how browsers talk to each other, only raised when older ones would not understand
try{const k='slipshot-fresh';if(document.documentElement.dataset.v===BUILD)sessionStorage.removeItem(k);else if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');location.reload();return}}catch(e){}
const M=window.Move,W=window.World,V=window.View,V3=THREE.Vector3;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rad=Math.PI/180,DT=1/120,HP=150,clock=()=>performance.now()/1000;
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

/* ---------- settings ---------- */
const ACTIONS=[['fwd','Forward','KeyW'],['back','Back','KeyS'],['left','Left','KeyA'],['right','Right','KeyD'],['jump','Jump','Space'],['slide','Slide / crouch','ShiftLeft'],['slide2','Slide (second key)','KeyC'],['dash','Dash','KeyQ'],['hook','Grapple (hold)','KeyE'],['nade','Grenade','KeyG'],['reload','Reload','KeyR'],['fire','Fire','Mouse0'],['ads','Aim down sights','Mouse2'],['w0','Rifle','Digit1'],['w1','SMG','Digit2'],['w2','Shotgun','Digit3'],['w3','Hand cannon','Digit4'],['next','Next gun','WheelDown'],['prev','Previous gun','WheelUp'],['score','Scoreboard (hold)','Tab']];
const DEF={sens:1.5,adsSens:1,fov:103,vol:60,low:false,full:false,keep:null,level:'normal',md:'duel',name:'',keys:Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]))};
let S={...DEF,keys:{...DEF.keys}};
try{const s=JSON.parse(localStorage.getItem('slipshot')||'null');if(s){const old=s.keys||{};S={...S,...s,keys:{...S.keys,...old}};for(const a of ACTIONS)if(!(a[0]in old)&&Object.values(old).includes(a[2]))S.keys[a[0]]=''}}catch(e){}
if(!MODES[S.md])S.md='duel';S.name=Match.tidy(S.name);
const save=()=>{try{localStorage.setItem('slipshot',JSON.stringify(S))}catch(e){}};

/* ---------- state ---------- */
const canvas=document.getElementById('gl');
const me={id:0,p:M.create(),yaw:0,pitch:0,hp:HP,life:0,dead:true,out:true,deadT:99,safe:0,by:-1,hitBy:-1,hitT:-9,w:0,ammo:WEAPONS.map(w=>w.mag),rel:-1,relT:1,next:0,bloom:0,rp:0,ry:0,lastShot:-9,swap:0,nadeCd:0,hurt:-9,fireBuf:0,eye:1.65,dip:0,dipV:0,roll:0,fk:1,shake:0,step:0,flash:0,px:0,py:0,pz:0,ads:0};
const match={md:'duel',ph:'lobby',g:0,r:0,tm:0,sc:[0,0],lv:'normal',note:'',n:0,pl:[]};
const ents=new Map(),bots=new Map();                    // the other players by id; the bots among them, in the browser that made the match
let mode='menu',role='',H=null,code='',joining='';      // role: '' alone, 'host' or 'guest'. H: the rules, in the browser that made the match
let ready=false,locked=false,last=performance.now(),acc=0,T=0,netT=0,pushT=0,pingT=0,sent=0,nades=[],nid=0,dyaw=0,dpitch=0,fps=60,alive=true,beep=0,prev=[0,0],watch=null,walls=null,mends=[],mendT=0,swallow=false,overT=0;
const down_=new Map();                                  // free-for-all: when each broken wall fell
const G=window.game={me,match,ents,bots,ACTIONS,DEF,HP,fake:false,save,get S(){return S},get mode(){return mode},get role(){return role},get H(){return H},get code(){return code},get link(){return code&&/^https?:$/.test(location.protocol)?location.origin+location.pathname+'?v='+BUILD+'#'+code:''} /* a new address is never an old copy of the page */,get joining(){return joining},get ready(){return ready},get T(){return T},get fps(){return fps},get nades(){return nades},picture,get gfx(){return gfx},get poor(){return poor},get watch(){return watch}};
const player=id=>match.pl.find(p=>p.id===id),my=()=>player(me.id),ffa=()=>match.md==='ffa',rule=()=>MODES[match.md],nameOf=id=>{const p=player(id);return p?p.name:'Someone'};
const mate=id=>{if(ffa()||id===me.id)return false;const a=my(),b=player(id);return!!a&&!!b&&a.side===b.side};
const active=()=>locked||G.fake,playing=()=>mode==='free'||match.ph==='live'||match.ph==='end';
const gunName=w=>w>=0&&w<4?WEAPONS[w].name+' '+WEAPONS[w].kind.toLowerCase():'Grenade';

/* ---------- input ---------- */
const held=new Set(),tap=new Set();
const act=c=>{for(const a of ACTIONS)if(S.keys[a[0]]===c)return a[0];return null};
function down(c){held.add(c);tap.add(c);const a=act(c);if(!a||me.dead)return;
  if(a==='reload')reload();else if(a==='nade')toss();else if(a[0]==='w'&&a.length===2)swap(+a[1]);else if(a==='next')swap((me.w+1)%4);else if(a==='prev')swap((me.w+3)%4);else if(a==='fire')me.fireBuf=.12}
const on=a=>{const c=S.keys[a];return!!c&&(held.has(c)||tap.has(c))};
addEventListener('keydown',e=>{if(UI.binding){e.preventDefault();UI.key(e.code);return}
  if(e.code==='Escape'&&locked){document.exitPointerLock();return} // in full screen the browser leaves this key to the page
  if(!active())return;if(e.code!=='F11'&&e.code!=='F12'&&e.code!=='F5')e.preventDefault();
  if(e.repeat)return;if(mode==='play'&&match.ph==='over'&&e.code==='KeyR'){if(T-overT>2)rematch();return}down(e.code)}); // reloading after the last kill is a reflex, so R waits a moment
addEventListener('keyup',e=>held.delete(e.code));
addEventListener('click',e=>{if(swallow){swallow=false;e.preventDefault();e.stopPropagation()}},true);
addEventListener('mousedown',e=>{if(UI.binding){e.preventDefault();swallow=e.button===0;UI.key('Mouse'+e.button,e.target);return}if(active()&&mode!=='menu'){e.preventDefault();down('Mouse'+e.button)}});
addEventListener('mouseup',e=>{held.delete('Mouse'+e.button);if(e.button>2)e.preventDefault()});
addEventListener('auxclick',e=>{if(active())e.preventDefault()});addEventListener('contextmenu',e=>{if(mode!=='menu'||UI.binding)e.preventDefault()});
addEventListener('wheel',e=>{const c=e.deltaY>0?'WheelDown':'WheelUp';if(UI.binding){UI.key(c);return}if(active()&&e.deltaY){down(c);held.delete(c)}},{passive:true});
addEventListener('blur',()=>{held.clear();tap.clear()});
const canAds=()=>active()&&!me.dead&&me.rel<0&&!me.p.mantle,aiming=()=>on('ads')&&canAds(),zoomNow=()=>aiming()?WEAPONS[me.w].zoom:1;
function look(dx,dy){if(me.dead)return;const q=S.sens*.022*rad*(zoomNow()<1?zoomNow()*S.adsSens:1);me.yaw-=dx*q;me.pitch=clamp(me.pitch-dy*q,-1.55,1.55);dyaw+=dx*q;dpitch+=dy*q}
addEventListener('mousemove',e=>{if(!locked)return;if(Math.abs(e.movementX)>1500||Math.abs(e.movementY)>1500)return;look(e.movementX,e.movementY)});
async function lock(){Sfx.start();
  if(S.full&&!document.fullscreenElement)try{await document.documentElement.requestFullscreen();if(navigator.keyboard&&navigator.keyboard.lock)navigator.keyboard.lock().catch(()=>{})}catch(e){}
  // With raw movement Chrome only fences the hidden cursor in once. If anything in Windows drops that fence, the cursor wanders to the next screen and a shot clicks there.
  // Without raw movement Chrome keeps moving the cursor back to the middle, but the Windows mouse speed then counts too
  try{const r=S.keep?canvas.requestPointerLock():canvas.requestPointerLock({unadjustedMovement:true});if(r&&r.then)await r}
  catch(e){if(e.name==='NotSupportedError')try{const r=canvas.requestPointerLock();if(r&&r.then)await r}catch(q){noLock()}else noLock()}}
const noLock=()=>{if(mode!=='menu')UI.lockFailed()};
// The mouse and the focus went at the same moment, and not by Alt+Tab or the Windows key: a shot has clicked on another screen
let freeT=-1e9,blurT=-1e9,awayT=-1e9;
addEventListener('keydown',e=>{if(/^(Alt|Meta)/.test(e.code))awayT=performance.now()},true);
function slipped(){const now=performance.now();if(S.keep!==null||mode==='menu'||!screen.isExtended||now-freeT>400||now-blurT>400||now-awayT<2000)return;
  S.keep=true;save();UI.tell('Your mouse slipped to another screen, so “Keep my mouse on this screen” is now on. You can turn it off in Settings.')}
addEventListener('blur',()=>{blurT=performance.now();slipped()});
document.addEventListener('pointerlockchange',()=>{const had=locked;locked=document.pointerLockElement===canvas;if(had&&!locked){freeT=performance.now();setTimeout(slipped,0)}held.clear();tap.clear();if(locked){if(mode==='menu'){document.exitPointerLock();return}if(ready)here(true);else begin()}else if(ready)here(false);UI.screens()});
document.addEventListener('pointerlockerror',noLock);
function begin(){ // the player has clicked in
  if(ready)return;ready=true;Sfx.start();
  if(mode==='free'){spawnMe(W.start(0,0,1),0);UI.say('Free run','No opponent. Learn the routes.',2.4)}
  else here(true)}
// whoever lets go of the mouse is left out of new rounds until they click again. Counted, because the two messages can overtake each other
let grabs=0;
function here(yes){if(mode!=='play'||!role&&!yes)return;if(H)H[yes?'enter':'away'](0,match.g);else post({t:'r',to:0,g:match.g,a:yes?0:1,c:++grabs})}

/* ---------- match: what every browser does with the news from the one that made it ---------- */
let busy=false,later=null;
function onMatch(m){if(busy){if(!later||m.n>later.n)later=m;return}busy=true;try{apply(m)}finally{busy=false}if(later){const q=later;later=null;onMatch(q)}}
function apply(m){if(!(m.n>match.n)||!Array.isArray(m.pl))return;const old=mode==='play'&&(m.g|0)===match.g?match.pl:null,g0=match.g;match.n=m.n;me.id=m.y|0;
  match.md=MODES[m.md]?m.md:'duel';match.g=m.g|0;match.lv=String(m.lv);match.note=String(m.o||'');match.sc=[m.sc[0]|0,m.sc[1]|0];
  match.pl=m.pl.slice(0,12).map(q=>({id:q[0]|0,name:String(q[1]),side:q[2]|0,bot:!!q[3],k:q[4]|0,d:q[5]|0,alive:!!(q[6]&1),in:!!(q[6]&2),vote:!!(q[6]&4),going:!!(q[6]&8),ping:q[7]|0,sp:q[8]|0}));
  for(const e of[...ents.values()])if(!player(e.id)){if(e.o)V.free(e.o);ents.delete(e.id)}
  for(const p of match.pl)if(p.id!==me.id&&!ents.has(p.id))ents.set(p.id,{id:p.id,buf:[],off:null,jit:0,s:null,hp:HP,life:0,kl:0,dead:true,on:false,safe:false,o:null,step:0});
  if(m.ph==='lobby'){if(mode==='play')toMenu();match.ph='lobby';match.tm=0;match.r=m.r|0;UI.screens();return}
  if(mode!=='play'||match.g!==g0)enterMatch(); // the news of a short stop in the lobby can get lost
  if(old&&role){for(const p of old)if(!p.bot&&!player(p.id))UI.news(p.name+' left');for(const p of match.pl)if(!p.bot&&p.id!==me.id&&!old.some(q=>q.id===p.id))UI.news(p.name+' joined')}
  if(H)makeBots();looks();
  if((m.r|0)!==match.r){match.r=m.r|0;match.ph='';newRound()}
  if(m.ph!==match.ph)setPhase(String(m.ph),+m.tm);else if(!H){const t=+m.tm+(m.ph==='live'&&my()?my().ping/2000:0);if(Math.abs(t-match.tm)>.25)match.tm=t} // small differences would make the clock flicker
  UI.screens()}
function looks(){for(const e of ents.values()){const k=mate(e.id)?'mate':'them';if(!e.o||e.o.kind!==k){if(e.o)V.free(e.o);e.o=V.fighter(k);e.o.g.visible=false}}}
function enterMatch(){mode='play';ready=false;acc=0;nades=[];mends=[];down_.clear();me.w=0;match.ph='';match.r=-1;bots.clear();sitOut();W.reset();V.refresh();V.clearFx();UI.reset();looks();V.warm();if(active())setTimeout(begin,0)}
const spot=(p,r)=>ffa()?W.FFA[p.sp%W.FFA.length]:W.start((r+p.side)%2,p.sp,rule().per);
function newRound(){ // everything back in its place; only those the roster calls alive take part
  W.reset();V.refresh();V.clearFx();nades=[];mends=[];down_.clear();prev=match.sc.slice();watch=null;
  if(walls&&walls.r===match.r)breakIds(walls.b,true);
  const p=my();if(p&&p.alive)spawnMe(spot(p,match.r),0);else sitOut();
  for(const b of bots.values()){const q=player(b.id);if(q&&q.alive)b.spawn(spot(q,match.r),0)}}
function setPhase(ph,tm){const was=match.ph;match.ph=ph;match.tm=tm;const p=my();
  if(ph==='wait'){if(p){spawnMe(spot(p,match.r+1),0)}}   // stand at the start while the others click in
  else if(ph==='count')beep=9;
  else if(ph==='live'&&was==='count'){UI.say('Go','',.7);Sfx.play('go')}
  else if(ph==='end'&&was&&p){const w=match.sc[p.side]>prev[p.side],l=match.sc[1-p.side]>prev[1-p.side];UI.say(w?'Round won':l?'Round lost':'Draw',match.sc[p.side]+' – '+match.sc[1-p.side],2.3,w?'good':l?'bad':'')}
  else if(ph==='over'){overT=T;if(was)Sfx.play(won()?'win':'lose')}}
const rank=()=>match.pl.slice().sort((a,b)=>b.k-a.k||a.d-b.d||a.id-b.id);
const won=()=>{const p=my();return!!p&&(ffa()?rank()[0].id===me.id:match.sc[p.side]>match.sc[1-p.side])};
function sitOut(){me.dead=me.out=true;me.deadT=99;me.by=-1;me.p.hook=null;me.safe=0}
function spawnMe(s,safe){M.place(me.p,s.x,s.y,s.z);me.p.ev.length=0;Object.assign(me,{yaw:s.yaw,pitch:0,hp:HP,dead:false,out:false,deadT:0,safe,by:-1,hitBy:-1,ammo:WEAPONS.map(w=>w.mag),rel:-1,next:0,bloom:0,rp:0,ry:0,nadeCd:0,hurt:-9,eye:1.65,dip:0,dipV:0,px:s.x,py:s.y,pz:s.z,shake:0,flash:0});me.life++;watch=null}
function rematch(){const p=my();if(match.ph!=='over'||!p||p.vote)return;Sfx.play('ready');if(H)H.vote(0,match.g);else post({t:'r',to:0,g:match.g,v:1})}

/* ---------- match: only in the browser that made it ---------- */
function push(){pushT=.5;const n=++sent;for(const k of Net.links)if(k.id>=0)Net.to(k.id,Object.assign(H.snap(k.id),{n}));onMatch(Object.assign(H.snap(0),{n}))}
function makeBots(){for(const id of[...bots.keys()])if(!player(id))bots.delete(id);
  for(const p of match.pl)if(p.bot&&!bots.has(p.id))bots.set(p.id,Bot.create(H.lv,{id:p.id,post:m=>{if('kbx'.includes(m.t))m.r=match.r;deliver(m,p.id)},foes:()=>foesOf(p.id)}))}
function hostTick(dt){H.tick(dt);if(!role)return;if((pushT-=dt)<=0)push();if((pingT-=dt)<=0){pingT=1;Net.all({t:'p',a:performance.now()})}}
function rebuild(){ // free-for-all: walls come back after a while, when nobody is near
  const ids=[];for(const[id,t]of down_){if(T-t<30)continue;const s=W.solids[id],near=q=>!q.dead&&q.x>s.x0-1.3&&q.x<s.x1+1.3&&q.z>s.z0-1.3&&q.z<s.z1+1.3&&q.y<s.y1+.4&&q.y+q.h>s.y0-.4;
    if(!bodies().some(near))ids.push(id)}
  if(ids.length){const m={t:'u',i:0,b:ids,r:match.r};Net.all(m);mends.push(...ids);for(const id of ids)down_.delete(id)}}
const body=(p,o)=>({id:o.id,x:p.x,y:p.y,z:p.z,vx:p.vx,vz:p.vz,h:p.h,ground:p.ground,dead:o.dead,life:o.life,safe:o.safe===true||o.safe>0});
function bodies(){const o=[];for(const p of match.pl){if(p.id===me.id)o.push(body(me.p,me));else if(bots.has(p.id)){const b=bots.get(p.id);o.push(body(b.p,b))}else{const e=ents.get(p.id);if(e&&e.on&&e.s)o.push(body(e.s,e))}}return o}
function foesOf(id){const a=player(id);return bodies().filter(q=>q.id!==id&&(ffa()||!a||player(q.id).side!==a.side))}
const spots=new Map(); // free-for-all: the place each player used last, and when
function pick(id){ // where to come back in free-for-all: any place that is far enough from the others, out of their sight, and not the one from last time
  const foes=foesOf(id).filter(q=>!q.dead),own=spots.get(id),taken=new Set();for(const[k,v]of spots)if(k!==id&&T-v.t<3)taken.add(v.s);
  const all=W.FFA.map(s=>{let d=99,seen=false;for(const q of foes){d=Math.min(d,Math.hypot(q.x-s.x,q.z-s.z));seen=seen||W.clear([q.x,q.y+q.h-.15,q.z],[s.x,s.y+1.6,s.z])||W.clear([q.x,q.y+q.h-.15,q.z],[s.x,s.y+.8,s.z])}return{s,d,seen}}).filter(q=>!taken.has(q.s));
  let ok=[];for(const min of[18,12])if(!ok.length)ok=all.filter(q=>!q.seen&&q.d>=min&&!(own&&own.s===q.s));
  if(!ok.length)ok=[all.reduce((a,b)=>b.d-(b.seen?40:0)>a.d-(a.seen?40:0)?b:a)];const s=ok[Math.random()*ok.length|0].s;spots.set(id,{s,t:T});return s}

/* ---------- messages ---------- */
// m.to: missing = everybody, 0 = whoever made the match, otherwise one player. m.i = who sent it, filled in on the way
function post(m){if(role==='guest')Net.up(m);else if(mode!=='free')deliver(m,0)}
function deliver(m,from){m.i=from;
  if(m.to===undefined){Net.all(m,from);if(m.t==='x')for(const b of bots.values())if(b.id!==from)b.receive(m);if(from)onMsg(m)}
  else if(m.to===0){if(from)onMsg(m)}
  else if(bots.has(m.to))bots.get(m.to).receive(m);else Net.to(m.to,m)}
const num=a=>a.every(v=>typeof v==='number'&&isFinite(v));
function onMsg(m){try{handle(m)}catch(e){G.bad=(G.bad||0)+1;console.warn('Ignored a bad message',e)}}
function fromGuest(m,k){try{
  if(k.id<0){if(m.t!=='hi')return;if(m.v!==TALK){Net.refuse(k,'version');return}const p=H.add(m.n);if(!p){Net.refuse(k,'full');if(match.ph==='lobby'){H.note=(Match.tidy(m.n)||'Someone')+' could not get in. '+H.rule().name+' is for '+H.rule().max+'.';push()}return}
    k.id=p.id;if(match.ph!=='lobby')Net.to(k.id,{t:'w',r:match.r,b:W.solids.filter(s=>s.max&&!s.alive).map(s=>s.id)});Sfx.play('ready');push();return}
  const p=H.get(k.id);if(!p)return;
  if(m.t==='r'){if(m.v)H.vote(k.id,m.g);else if(!(m.c<=k.grabs)){k.grabs=m.c;H[m.a?'away':'enter'](k.id,m.g)}}
  else if(m.t==='nm')H.rename(k.id,m.n);else if(m.t==='sd'){const q=H.get(m.o);H.move(k.id,m.s,q&&q.bot?q.id:undefined)}
  else if(m.t==='q'){const d=performance.now()-m.a;if(d>=0&&d<9000)p.ping=p.ping?lerp(p.ping,d,.3):d}
  else if(typeof m.t==='string'&&m.t.length===1&&'sfhkbgxe'.includes(m.t))deliver(m,k.id)}catch(e){G.bad=(G.bad||0)+1;console.warn('Ignored a bad message',e)}}
function fromHost(m){try{
  if(m.t==='m'){if(!role){role='guest';joining='';UI.status('')}onMatch(m)}
  else if(m.t==='no'){leave(m.w==='full'?'That match is full. If you were just in it, try again in ten seconds.':'Your versions differ. Open the link again, or ask your friend for a new one.',true)}
  else if(m.t==='w'){walls=m;if(mode==='play'&&m.r===match.r)breakIds(m.b,true)}
  else if(m.t==='p')Net.up({t:'q',a:m.a});else if(typeof m.i==='number')handle(m)}catch(e){G.bad=(G.bad||0)+1;console.warn('Ignored a bad message',e)}}
function handle(m){if(mode!=='play')return;if(m.t==='u'){if(m.i===0&&m.r===match.r)mends.push(...m.b);return}
  const e=ents.get(m.i),now=clock();if(!e)return;switch(m.t){
  case's':{if(!num([m.T,...m.p,...m.v,...m.a,m.hp,m.l])||m.l<e.life)return;const d=now-m.T;if(e.off===null||d<e.off)e.off=d;else e.off+=(d-e.off)*.003;e.jit+=(Math.min(.2,d-e.off)-e.jit)*.06;
    if(m.l!==e.life){e.buf.length=0;e.life=m.l;e.dead=!!(m.f&16)}const b=e.buf;if(b.length&&m.T<=b[b.length-1].T){if(m.T<b[0].T)return;let i=b.length;while(i>0&&b[i-1].T>m.T)i--;b.splice(i,0,m)}else b.push(m);if(b.length>40)b.shift();
    e.hp=m.hp;e.on=true;e.safe=!!(m.f&64);if(m.f&16)e.dead=true;break}
  case'f':{if(!e.o||!e.on||!e.s)return;const w=WEAPONS[clamp(m.w|0,0,3)],a=e.o.muzzle||new V3(e.s.x,e.s.y+1.4,e.s.z),ours=mate(e.id);e.o.flash=.05;e.o.rec=1;Sfx.play(w.id,a);
    for(const q of m.e.slice(0,12)){if(!num(q))continue;const b=new V3(q[0],q[1],q[2]);V.trail(a,b,ours?'mate':'them');const s=W.solids[q[6]];if(s)V.impact(b,{x:q[3],y:q[4],z:q[5]},s)}
    const q=m.e[0];if(q&&!ours&&!me.dead){const ab=new V3(q[0]-a.x,q[1]-a.y,q[2]-a.z),l=ab.length(),n=new V3(me.p.x-a.x,me.p.y+1.4-a.y,me.p.z-a.z),t=n.dot(ab)/(l||1);if(t>2&&t<l&&n.addScaledVector(ab,-t/(l||1)).length()<1.5)Sfx.play('tick')}break}
  case'h':if(m.l===me.life&&!mate(e.id))hurt(+m.d,+m.x,+m.z,m.w|0,e.id);break;
  case'k':if(!(m.l>e.kl))return;e.kl=m.l;if(m.l>=e.life){e.life=m.l;e.dead=true;if(e.s)V.burst(e.s.x,e.s.y,e.s.z)} // the news may come after the state that already shows it
    UI.feed(m.by,e.id,m.w|0);if(m.by===me.id){Sfx.play('kill');UI.hitMark('kill');UI.say('Eliminated',who(e.id)+gunName(m.w),1.2,'good')}
    if(H)H.kill(e.id,m.by,m.l,m.r);break;
  case'b':if(m.r===match.r)breakIds(m.b);break;
  case'g':if(num([...m.p,...m.v]))nades.push({id:m.g,own:e.id,x:m.p[0],y:m.p[1],z:m.p[2],vx:m.v[0],vy:m.v[1],vz:m.v[2],t:0,m:V.nade()});Sfx.play('throw',{x:m.p[0],y:m.p[1],z:m.p[2]});break;
  case'x':{if(!num(m.p))return;const i=nades.findIndex(n=>n.own===e.id&&n.id===m.g);if(i>=0){V.drop(nades[i].m);nades.splice(i,1)}boom(m.p,m.r===match.r?m.b:[]);
    if(!mate(e.id))for(const q of m.d||[])if(q[0]===me.id&&q[1]===me.life)hurt(+q[2],m.p[0],m.p[2],4,e.id);shove(m.p);break}
  case'e':if(e.s)Sfx.play(String(m.e),e.s);break}}
const who=id=>match.md==='duel'?'':nameOf(id)+' · ';

/* ---------- damage ---------- */
function hurt(d,x,z,w,by){if(me.dead||me.safe>0||!playing()||!(d>0))return;d=Math.min(d,200);me.hp-=d;me.hurt=T;me.shake=Math.min(1,me.shake+d*.008);Sfx.play('hurt');UI.from(x,z);
  if(by!==me.id){me.hitBy=by;me.hitT=T}if(me.hp<=0)die(w,by===me.id&&me.hitBy>=0&&T-me.hitT<4?me.hitBy:by)} // blowing yourself up does not rob the one who was winning
function die(w,by){me.dead=true;me.hp=0;me.deadT=0;me.by=by;me.p.hook=null;V.burst(me.p.x,me.p.y,me.p.z);Sfx.play('dead');if(mode==='free')return;
  post({t:'k',l:me.life,w,by,r:match.r});UI.feed(by,me.id,w);UI.say('Down',w===9?'Your own grenade':who(by)+gunName(w),1.6,'bad');if(H)H.kill(me.id,by,me.life,match.r)}
function breakIds(ids,quiet){let n=0;for(const i of ids||[]){const s=W.solids[i];if(!s||!s.max||!s.alive)continue;s.alive=false;V.setBroken(s);if(H&&ffa())down_.set(s.id,T);if(quiet)continue;V.shatter(s);if(n++<2)Sfx.play('smash',{x:(s.x0+s.x1)/2,y:(s.y0+s.y1)/2,z:(s.z0+s.z1)/2})}}
function mendStep(){for(let i=mends.length-1;i>=0;i--){const s=W.solids[mends[i]],p=me.p;if(!s||!s.max||s.alive){mends.splice(i,1);continue} // never close a wall on top of this player
  if(!me.dead&&p.x+.5>s.x0&&p.x-.5<s.x1&&p.z+.5>s.z0&&p.z-.5<s.z1&&p.y<s.y1+.1&&p.y+p.h>s.y0-.1)continue;W.mend(s.id);V.setBroken(s);mends.splice(i,1)}}

/* ---------- guns ---------- */
function reload(){const w=WEAPONS[me.w];if(me.dead||me.rel>=0||me.ammo[me.w]>=w.mag||me.swap>0)return;me.rel=0;me.relT=w.reload;Sfx.play('reload')}
function swap(i){if(i===me.w||me.dead)return;me.w=i;me.rel=-1;me.swap=.26;me.bloom=0;me.next=Math.max(me.next,T+.24);Sfx.play('swap')}
const eyeAt=o=>o.set(V.camera.position.x,V.camera.position.y,V.camera.position.z);
const dirOf=(y,p,o)=>o.set(-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
function spread(){const w=WEAPONS[me.w],a=aiming(),mv=me.p.sliding?.15:Math.min(1,M.speed(me.p)/8);return(a?w.ads+w.move*.25*mv:w.hip+w.move*mv+(me.p.ground?0:.35))+me.bloom*(a?.35:1)}
const o1=new V3(),d1=new V3(),mz=new V3();
const targets=()=>{const o=[];for(const e of ents.values())if(e.on&&!e.dead&&e.s&&e.o&&e.o.hb.length&&!mate(e.id))o.push(e);return o};
function guns(dt){const w=WEAPONS[me.w];me.swap=Math.max(0,me.swap-dt);me.bloom=Math.max(0,me.bloom-dt*3.2);me.fireBuf-=dt;me.flash-=dt;me.nadeCd=Math.max(0,me.nadeCd-dt);me.safe=Math.max(0,me.safe-dt);
  if(T-me.lastShot>.07){const k=Math.exp(-dt*9);me.rp*=k;me.ry*=k}
  if(me.rel>=0){me.rel+=dt/me.relT;if(me.rel>=1){me.rel=-1;me.ammo[me.w]=w.mag;Sfx.play('reloaded')}}
  if(me.dead||!playing())return;
  const want=active()&&(w.auto?on('fire')||me.fireBuf>0:me.fireBuf>0);if(!want)return;
  if(me.ammo[me.w]<=0){if(me.fireBuf>0&&me.rel<0)Sfx.play('dry');me.fireBuf=0;reload();return}
  if(T<me.next||me.swap>0)return;if(me.rel>=0)me.rel=-1;
  me.next=Math.max(me.next+60/w.rpm,T);if(me.next<T+60/w.rpm*.5)me.next=T+60/w.rpm;me.fireBuf=0;shot(w)}
function shot(w){me.safe=0;me.ammo[me.w]--;me.lastShot=T;me.flash=.045;eyeAt(o1);const sp=spread()*rad,ev=[],brk=[],hits=new Map(),foes=targets();V.muzzleWorld(mz);const from=mz.clone(),aimP=me.pitch+me.rp,aimY=me.yaw+me.ry;
  for(let i=0;i<w.pellets;i++){const a=Math.random()*Math.PI*2,q=sp*(w.pellets>1?Math.sqrt((i+Math.random())/w.pellets):Math.sqrt(Math.random()));
    dirOf(aimY,aimP,d1);const rx=Math.cos(aimY),rz=-Math.sin(aimY),t1=Math.tan(q)*Math.cos(a),t2=Math.tan(q)*Math.sin(a),ux=Math.sin(aimY)*Math.sin(aimP),uy=Math.cos(aimP),uz=Math.cos(aimY)*Math.sin(aimP);d1.x+=rx*t1+ux*t2;d1.y+=uy*t2;d1.z+=rz*t1+uz*t2;d1.normalize();
    const r=W.ray(o1.x,o1.y,o1.z,d1.x,d1.y,d1.z,140);let t=r?r.t:140,h=null,who=null;for(const f of foes){const c=V.hitBody(f.o.hb,o1,d1,t);if(c){h=c;t=c.t;who=f}}
    const e=new V3(o1.x+d1.x*t,o1.y+d1.y*t,o1.z+d1.z*t);
    if(h){const fall=1-(1-w.min)*clamp((t-w.near)/(w.far-w.near),0,1),c=hits.get(who)||{d:0,head:false};c.d+=h.head&&w.one||w.dmg*fall*(h.head?w.head:1);c.head=c.head||h.head;hits.set(who,c);if(i<4&&!who.safe)V.blood(e,h.head)}
    else if(r){V.impact(e,{x:r.nx,y:r.ny,z:r.nz},r.s);if(r.s.max&&r.s.alive){r.s.hp-=w.dmg;if(r.s.hp<=0){brk.push(r.s.id);breakIds([r.s.id])}}}
    V.trail(from,e,'me');ev.push([r2(e.x),r2(e.y),r2(e.z),h||!r?0:r3(r.nx),h||!r?0:r3(r.ny),h||!r?0:r3(r.nz),h||!r?-1:r.s.id])}
  post({t:'f',w:me.w,e:ev});if(brk.length)post({t:'b',b:brk,r:match.r});
  let sum=0,head=false,blocked=false;for(const[e,c]of hits){if(e.safe){blocked=true;continue}const d=Math.round(c.d);sum+=d;head=head||c.head;post({t:'h',to:e.id,l:e.life,d,hd:c.head?1:0,w:me.w,x:r2(me.p.x),z:r2(me.p.z)})}
  if(sum){UI.hitMark(head?'head':'hit');Sfx.play(head?'head':'hit');UI.damage(sum,head);G.dealt=(G.dealt||0)+sum}else if(blocked){UI.hitMark('block');Sfx.play('dry')}
  Sfx.play(w.id);V.kick(w.kick);const a=on('ads')?.8:1;me.rp+=w.up*rad*a*(.85+Math.random()*.3);me.ry+=(Math.random()-.5)*2*w.side*rad*a;me.pitch=Math.min(1.55,me.pitch+w.up*rad*a*.35);me.bloom=Math.min(2.2,me.bloom+w.bloom);me.shake=Math.min(1,me.shake+w.kick*.05)}

/* ---------- grenades: whoever threw one decides where it goes off ---------- */
function toss(){if(me.dead||!playing()||me.nadeCd>0)return;me.nadeCd=8;me.safe=0;eyeAt(o1);dirOf(me.yaw,clamp(me.pitch+.09,-1.5,1.5),d1);const n={id:++nid,own:me.id,x:o1.x+d1.x*.4,y:o1.y+d1.y*.4-.08,z:o1.z+d1.z*.4,vx:d1.x*21+me.p.vx*.5,vy:d1.y*21+Math.max(0,me.p.vy)*.4,vz:d1.z*21+me.p.vz*.5,t:0,m:V.nade()};nades.push(n);Sfx.play('throw');V.kick(.5);
  post({t:'g',g:n.id,p:[r2(n.x),r2(n.y),r2(n.z)],v:[r2(n.vx),r2(n.vy),r2(n.vz)]})}
function nadeStep(dt){for(let i=nades.length-1;i>=0;i--){const n=nades[i],own=n.own===me.id;n.t+=dt;const l=Math.hypot(n.vx,n.vy,n.vz)*dt||1e-6,dx=n.vx*dt/l,dy=n.vy*dt/l,dz=n.vz*dt/l,r=W.ray(n.x,n.y,n.z,dx,dy,dz,l+.1);let hit=!!r;
    if(own&&!hit)for(const{s:q}of targets())if(Math.hypot(n.x-q.x,n.z-q.z)<.55&&n.y>q.y-.1&&n.y<q.y+q.h+.1)hit=true;
    if(hit&&r){n.x+=dx*Math.max(0,r.t-.1);n.y+=dy*Math.max(0,r.t-.1);n.z+=dz*Math.max(0,r.t-.1)}else if(!hit){n.x+=dx*l;n.y+=dy*l;n.z+=dz*l}
    n.vy-=15*dt;n.m.position.set(n.x,n.y,n.z);n.m.rotation.x+=dt*9;n.m.visible=!(hit&&!own);
    if(own&&(hit||n.t>4||n.y<-5)){V.drop(n.m);nades.splice(i,1);explode(n)}else if(!own&&n.t>5){V.drop(n.m);nades.splice(i,1)}else if(!own&&hit){n.vx=n.vy=n.vz=0}}}
function blast(p,q,h){const cx=q.x,cy=q.y+h*.5,cz=q.z,d=Math.max(0,Math.hypot(cx-p[0],cy-p[1],cz-p[2])-.45);if(d>4.4)return 0;const a=W.ray(p[0],p[1],p[2],cx-p[0],cy-p[1],cz-p[2],1),k=a?(a.s.max?.6:0):1;return 95*(1-d/4.4*.75)*k}
function explode(n){const p=[r2(n.x),r2(n.y),r2(n.z)],d=[];let sum=0,safe=false;for(const e of targets()){const q=Math.round(blast(p,e.s,e.s.h));if(!q)continue;if(e.safe){safe=true;continue}sum+=q;d.push([e.id,e.life,q])}
  const self=Math.round(blast(p,me.p,me.p.h)*.35),ids=W.near(p[0],p[1],p[2],2.4);boom(p,ids);post({t:'x',g:n.id,p,b:ids,d,r:match.r});
  if(sum){UI.hitMark('hit');Sfx.play('hit');UI.damage(sum,false)}else if(safe)UI.hitMark('block');shove(p);if(self&&!me.dead)hurt(self,p[0],p[2],9,me.id)}
function boom(p,ids){V.boom(p[0],p[1],p[2]);Sfx.play('boom',{x:p[0],y:p[1],z:p[2]});breakIds(ids);const d=Math.hypot(me.p.x-p[0],me.p.y+1-p[1],me.p.z-p[2]);if(!me.dead)me.shake=Math.min(1,me.shake+Math.max(0,1-d/16))}
function shove(p){if(me.dead||match.ph==='count'&&mode!=='free')return;const dx=me.p.x-p[0],dy=me.p.y+.9-p[1],dz=me.p.z-p[2],d=Math.hypot(dx,dy,dz);if(d>4.6)return;const k=(1-d/4.6)*15/(d||1);me.p.vx+=dx*k;me.p.vz+=dz*k;me.p.vy=Math.max(me.p.vy,0)+Math.min(11,4+Math.max(0,dy)*k);me.p.ground=false;me.p.sliding=false;me.p.coyote=0;me.p.mantle=null}

/* ---------- the other players on screen ---------- */
function show(e,dt){const b=e.buf;if(!e.on||!e.o||!b.length)return;
  const delay=bots.has(e.id)?.02:clamp(e.jit*2.6+(match.pl.length>4?.04:.03),.034,.16),t=clock()-e.off-delay;let i=b.length-1;while(i>0&&b[i].T>t)i--;const a=b[i],c=b[i+1];let s;
  const mk=(p,v,q,z)=>({x:p[0],y:p[1],z:p[2],vx:v[0],vy:v[1],vz:v[2],yaw:q[0],pitch:q[1],ground:!!(z.f&1),sliding:!!(z.f&2),h:z.f&4?M.LOW:M.STAND,reload:!!(z.f&32),safe:!!(z.f&64),w:clamp(z.w|0,0,3),hook:z.h&&num(z.h)?z.h:null});
  if(c&&t>a.T){const u=clamp((t-a.T)/(c.T-a.T||1),0,1),jump=Math.hypot(c.p[0]-a.p[0],c.p[1]-a.p[1],c.p[2]-a.p[2])>6,k=jump?1:u,dy=wrap(c.a[0]-a.a[0]);s=mk([0,1,2].map(j=>lerp(a.p[j],c.p[j],k)),[0,1,2].map(j=>lerp(a.v[j],c.v[j],k)),[a.a[0]+dy*k,lerp(a.a[1],c.a[1],k)],k>.5?c:a)}
  else{const q=clamp(t-a.T,0,.12);s=mk([a.p[0]+a.v[0]*q,Math.max(0,a.p[1]+a.v[1]*q),a.p[2]+a.v[2]*q],a.v,a.a,a)}
  e.s=s;e.o.g.visible=!e.dead;if(e.dead){e.o.rope.visible=false;return}V.pose(e.o,s,dt);
  const sp=Math.hypot(s.vx,s.vz);if(s.ground&&!s.sliding&&sp>4.2){e.step+=sp*dt;if(e.step>2.3){e.step=0;Sfx.play('step',s)}}}
function follow(){ // down in a round: watch a teammate who is still up. Someone who joined late may watch anybody
  if(!me.dead||mode!=='play'||ffa()||!me.out&&me.deadT<1.4)return null;
  const up=[...ents.values()].filter(e=>e.on&&!e.dead&&e.s),ours=up.filter(e=>mate(e.id)),pool=ours.length?ours:me.out?up:[];return pool.find(e=>e.id===watch)||pool[0]||null}
const cam_={y:0,p:0};
function chase(c,e,dt,cut){const s=e.s,k=cut?1:1-Math.exp(-dt*11);cam_.y+=wrap(s.yaw-cam_.y)*k;cam_.p+=(clamp(s.pitch,-.7,.6)-cam_.p)*k;dirOf(cam_.y,cam_.p,d1);
  const x=s.x,y=s.y+s.h-.1,z=s.z;let bx=-d1.x*2.9+Math.cos(cam_.y)*.55,by=-d1.y*2.9+.45,bz=-d1.z*2.9-Math.sin(cam_.y)*.55;const l=Math.hypot(bx,by,bz),r=W.ray(x,y,z,bx/l,by/l,bz/l,l+.25),q=r?Math.max(.3,r.t-.25)/l:1;
  c.position.set(x+bx*q,y+by*q,z+bz*q);c.rotation.set(cam_.p,cam_.y,0)}

/* ---------- a computer that can not keep up gets a simpler picture, step by step, until it runs well ---------- */
let gfx={card:'',soft:false},adN=0,adT=0,adHold=3,adWas=0,adMiss=0,adOff=false,poor=false;
const least=()=>Math.max(S.low?2:0,gfx.soft?3:0);
function adapt(real){if(adOff||document.hidden||real>3){adN=adT=0;return}if((adHold-=real)>0)return;
  adN++;adT+=real;if(adT<2)return;const f=adN/adT;adN=adT=0;if(poor!==f<30){poor=!poor;UI.screens()}if(f>=42){adWas=0;return}
  if(adWas){adMiss=f<adWas*1.1?adMiss+1:0;if(adMiss>1&&!gfx.soft){V.quality(least());S.pic=null;save();adOff=true;return}} // fewer pixels change nothing: something else sets the pace, like a browser that saves energy
  if(V.level>3)return;adWas=f;V.quality(V.level+1);S.pic={c:gfx.card,l:V.level};save();if(mode==='play')V.warm();UI.screens();adHold=1.5}
function picture(low){S.low=low;S.pic=null;save();adOff=false;adWas=adMiss=0;adHold=2;V.quality(least())}

/* ---------- each frame ---------- */
const inp={f:0,s:0,jump:false,slide:false,dash:false,hook:false,ads:false,yaw:0,pitch:0,frozen:false};
function frame(now){if(!alive)return;requestAnimationFrame(frame);run(now)}
function run(now){const real=(now-last)/1000;last=now;const dt=clamp(real,0,.1);if(real>0)fps+=(1/Math.max(real,.001)-fps)*.05;T+=dt;adapt(real);
  try{tick(dt,now/1000)}catch(e){console.error(e);if(!G.err)G.err=String(e&&e.stack||e)}}
function tick(dt,now){
  const cam=V.camera;
  if(mode==='menu'){if(H)hostTick(dt);if(mode!=='menu')return;const a=now*.05;cam.position.set(Math.cos(a)*25,10.5+Math.sin(a*1.7)*2,Math.sin(a)*18.5);cam.lookAt(0,2.6,0);cam.rotation.z=0;setFov(62);V.fxFrame(dt,now);V.board(5,5,MODES[role?match.md:S.md].name.toUpperCase());if(!document.hidden)V.render(false);return}
  if(!role&&mode==='play'&&ready&&!active()&&match.ph!=='over'){if(!document.hidden)V.render(!me.dead);UI.frame(0,0);return} // alone against bots, a pause is a pause
  if(H)hostTick(dt);
  const ph=match.ph,live=ph==='live';
  if(H)match.tm=H.tm;else match.tm=live?match.tm+dt:Math.max(0,match.tm-dt);
  if(ph==='count'){const b=Math.ceil(match.tm-.2);if(b<beep&&b>0){beep=b;Sfx.play('beep')}}
  // movement
  const p=me.p,frozen=mode!=='free'&&!playing();
  if(!me.dead){acc+=dt;let n=0;
    while(acc>=DT&&n++<14){const a=active();inp.f=a?(on('fwd')?1:0)-(on('back')?1:0):0;inp.s=a?(on('right')?1:0)-(on('left')?1:0):0;inp.jump=a&&on('jump');inp.slide=a&&(on('slide')||on('slide2'));inp.dash=a&&on('dash');inp.hook=a&&on('hook');inp.ads=aiming();inp.yaw=me.yaw;inp.pitch=me.pitch;inp.frozen=frozen;
      me.px=p.x;me.py=p.y;me.pz=p.z;M.step(p,inp,DT);acc-=DT;tap.clear();
      if(p.ev.length){for(const e of p.ev){if(e==='land'){me.dipV-=Math.min(2.6,p.fall*.17);if(p.fall<5)continue}else if(e==='jump')me.dipV+=.5;Sfx.play(e);if(e!=='hookmiss')post({t:'e',e})}p.ev.length=0}}
    if(T-me.hurt>6&&me.hp<HP)me.hp=Math.min(HP,me.hp+28*dt);
    if(p.ground&&!p.sliding){const sp=M.speed(p);if(sp>4){me.step+=sp*dt;if(me.step>2.35){me.step=0;Sfx.play('step')}}}}
  else{tap.clear();me.deadT+=dt;if(mode==='free'){if(me.deadT>1.2)spawnMe(W.start(0,0,1),0)}else if(ffa()&&live&&ready&&active()&&me.deadT>=rule().back)spawnMe(pick(me.id),rule().safe)}
  if(H&&ffa()&&live){for(const b of bots.values())if(b.dead&&b.deadT>=rule().back)b.spawn(pick(b.id),rule().safe);if((mendT-=dt)<=0){mendT=.5;rebuild()}}
  mendStep();
  const rate=match.pl.length>4?40:60;for(const b of bots.values())b.update(dt,live,rate);
  const spd=M.speed(p),k=r=>1-Math.exp(-dt*r),u=acc/DT;
  // camera
  const eyeT=p.sliding?.82:p.h<1.5?.95:1.65;me.eye+=(eyeT-me.eye)*k(p.sliding?17:14);me.dipV+=(-me.dip*190-me.dipV*19)*dt;me.dip+=me.dipV*dt;
  const strafe=me.dead?0:inp.s*(p.ground?1:.6);me.roll+=((p.sliding&&!me.dead?.038:0)-strafe*.011-me.roll)*k(10);me.shake*=Math.exp(-dt*7);
  cam.position.set(lerp(me.px,p.x,u),lerp(me.py,p.y,u)+me.eye+me.dip-p.step,lerp(me.pz,p.z,u));
  const sh=me.shake*me.shake*.02,seen=follow(),by=ents.get(me.by);
  if(me.dead&&!seen){cam.position.y+=Math.min(1.1,me.deadT*1.4);if(by&&by.s){const dx=by.s.x-cam.position.x,dz=by.s.z-cam.position.z;me.yaw+=wrap(Math.atan2(-dx,-dz)-me.yaw)*k(4);me.pitch+=(clamp(Math.atan2(by.s.y+1-cam.position.y,Math.hypot(dx,dz)),-1.2,1)-me.pitch)*k(4)}}
  cam.rotation.set(clamp(me.pitch+me.rp+Math.sin(now*61)*sh,-1.56,1.56),me.yaw+me.ry+Math.sin(now*47)*sh,me.roll+Math.sin(now*53)*sh*.6);
  if(me.out&&!seen){cam.position.set(24,9,-17);cam.lookAt(0,2,0)} // nobody to watch yet
  if(seen){chase(cam,seen,dt,watch!==seen.id);watch=seen.id}else watch=null;
  const ads=aiming(),w=WEAPONS[me.w];me.ads=lerp(me.ads,ads?1:0,k(18));me.fk+=(1+(me.dead?0:clamp((Math.hypot(spd,p.vy*.4)-9)*.013,0,.13))-me.fk)*k(8);
  const base=2*Math.atan(Math.tan(S.fov*rad/2)*9/16);setFov(2*Math.atan(Math.tan(base/2)*lerp(me.fk,w.zoom,me.ads))/rad);cam.updateMatrixWorld();
  Object.assign(Sfx.ear,{x:cam.position.x,y:cam.position.y,z:cam.position.z,yaw:cam.rotation.y});Sfx.motion(p.sliding&&!me.dead,me.dead?0:Math.hypot(spd,p.vy*.6));
  for(const e of ents.values())show(e,dt);guns(dt);nadeStep(dt);
  if(role&&T>=netT){netT=Math.max(netT+1/(rate+2),T-1/rate);post({t:'s',T:r3(clock()),p:[r3(p.x),r3(p.y),r3(p.z)],v:[r2(p.vx),p.ground?0:r2(p.vy),r2(p.vz)],a:[r3(me.yaw),r3(me.pitch)],f:(p.ground?1:0)|(p.sliding?2:0)|(p.h<1.5?4:0)|(ads?8:0)|(me.dead?16:0)|(me.rel>=0?32:0)|(me.safe>0?64:0),w:me.w,h:p.hook?[r2(p.hook.x),r2(p.hook.y),r2(p.hook.z)]:0,hp:Math.round(me.hp),l:me.life})}
  V.gunFrame({w:me.w,ads,speed:spd,ground:p.ground,sliding:p.sliding,dyaw:dyaw/Math.max(dt,.004)*.012,dpitch:dpitch/Math.max(dt,.004)*.012,reload:me.rel,swap:me.swap/.26,flash:me.flash>0,vy:p.ground?0:p.vy,visible:!me.dead,hook:!!p.hook},dt);dyaw=dpitch=0;
  V.rope(me.dead?null:p.hook);V.fxFrame(dt,now);board();if(!document.hidden)V.render(!me.dead);UI.frame(dt,me.dead?0:spd)}
const mmss=t=>(t/60|0)+':'+String(Math.floor(t%60)).padStart(2,'0');G.mmss=mmss;
function board(){const p=my();if(mode==='free'||!p){V.board(0,0,'FREE RUN');return}
  if(ffa()){const b=rank().find(q=>q.id!==me.id);V.board(p.k,b?b.k:0,match.ph==='live'?mmss(Math.max(0,rule().time-match.tm)):'FIRST TO '+rule().win)}
  else V.board(match.sc[p.side],match.sc[1-p.side],match.ph==='wait'?'WAITING':'ROUND '+(match.sc[0]+match.sc[1]+(match.ph==='end'||match.ph==='over'?0:1)))}
let fovNow=0;function setFov(f){if(Math.abs(f-fovNow)<.01)return;fovNow=f;V.camera.fov=f;V.camera.updateProjectionMatrix()}

/* a hidden tab gets no frames, but the others still need this player, and the match if it was made here: a worker's clock keeps running */
let slow=null,beatT=0;
function hidden(){if(!document.hidden||!role)return;run(performance.now());if((beatT-=1)<=0){beatT=450;Net.beat()}}
function seenOrNot(){held.clear();tap.clear();last=performance.now();if(slow){slow.terminate?slow.terminate():clearInterval(slow);slow=null}if(!document.hidden)return;
  try{slow=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'],{type:'text/javascript'})));slow.onmessage=hidden}catch(e){slow=setInterval(hidden,33)}}
document.addEventListener('visibilitychange',seenOrNot);if(document.hidden)seenOrNot(); // a link can be opened in a tab behind this one

/* ---------- making, joining and leaving ---------- */
function toMenu(){mode='menu';ready=false;watch=null;bots.clear();nades=[];mends=[];for(const e of ents.values()){if(e.o){V.free(e.o);e.o=null}e.on=false;e.buf.length=0}V.rope(null);Sfx.motion(false,0);if(document.pointerLockElement)document.exitPointerLock();W.reset();V.refresh();V.clearFx();UI.reset()}
function leave(note,bad){Net.close();toMenu();H=null;role='';code='';joining='';walls=null;spots.clear();ents.clear();Object.assign(match,{ph:'lobby',g:0,r:0,tm:0,sc:[0,0],n:0,pl:[],note:''});sent=0;me.id=0;me.life=0;UI.status(note||'',!!bad);UI.screens()}
function hostGame(){Sfx.start();leave();role='host';make();Net.host({code(c){code=c;UI.screens()},msg:fromGuest,left(k){if(H&&k.id>=0)H.remove(k.id)},fail(w){leave(w,true)}})}
function make(){H=Match.create(S.md,push);H.lv=S.level;H.add(S.name)}
function joinGame(c){c=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==5){UI.status('The code has 5 letters or numbers.',true);return false}
  Sfx.start();leave();joining=c;UI.screens();try{sessionStorage.setItem('slipshot-code',c)}catch(e){}
  Net.join(c,{open(){code=c;Net.up({t:'hi',v:TALK,n:S.name})},msg:fromHost,fail(w){leave(w,true)}});return true}
function playBots(){leave();make();while(H.add('',true));H.start();lock()}
function freeRun(){leave();mode='free';match.ph='idle';me.w=0;spawnMe(W.start(0,0,1),0);UI.reset();UI.screens();if(G.fake)begin();else lock()}
const fromLink=()=>{const h=location.hash.slice(1);if(!/^[A-Za-z0-9]{5}$/.test(h))return;history.replaceState(null,'',location.pathname+location.search);
  if(matchMedia('(hover:none) and (pointer:coarse)').matches)UI.status('You need a mouse and keyboard. Open this link on a computer.',true); // a phone would take a place and never play
  else if(role==='guest'||role&&Net.links.size)UI.tell('Leave this match first, then open the link again.');else joinGame(h)};
addEventListener('hashchange',fromLink);
addEventListener('beforeunload',e=>{if(role&&(mode==='play'&&match.ph!=='over'||Net.links.size)){e.preventDefault();e.returnValue=''}});

Object.assign(G,{player,my,mate,rule,rank,active,has:on,spread,aiming,lock,look,down,up:c=>held.delete(c),begin,rematch,leave:()=>leave(),hostGame,joinGame,playBots,freeRun,tick,spawnMe,hurt,onMatch,fromGuest,fromHost,
  toLobby(){if(H&&role)H.lobby('');else leave()},startMatch(){if(H&&H.start())lock()},
  setMode(md){if(role==='guest'||!MODES[md])return;if(H)H.setMode(md);if(!H||H.md===md){S.md=md;save()}UI.screens()},setLevel(l){S.level=l;save();if(H)H.level(l);UI.screens()},
  addBot(side){if(H)H.add('',true,side)},removeBot(id){if(H&&H.get(id)&&H.get(id).bot)H.remove(id)},
  moveTo(s,o){if(H)H.move(0,s,o);else post({t:'sd',to:0,s,o})},
  setName(n){S.name=Match.tidy(n);save();if(H)H.rename(0,S.name);else if(role)post({t:'nm',to:0,n:S.name})},
  fullscreen(f){S.full=f;save();if(!f&&document.fullscreenElement)document.exitFullscreen()}});

/* ---------- go ---------- */
addEventListener('DOMContentLoaded',()=>{
  try{gfx=V.who();const p=S.pic,l=Math.max(least(),p&&p.c===gfx.card&&p.l<5?p.l|0:gfx.weak&&innerWidth*innerHeight*devicePixelRatio**2>3e6?1:0);V.init(canvas,l>1);V.quality(l);Sfx.volume(S.vol/100);UI.start();UI.screens();requestAnimationFrame(t=>{last=t;frame(t)})}
  catch(e){console.error(e);G.err=String(e&&e.stack||e);UI.status('3D could not start in this browser. Try Chrome, Edge or Firefox on a computer with graphics acceleration turned on.',true)}
  document.body.classList.add('up');fromLink()});
})();
