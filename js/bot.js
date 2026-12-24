/* Computer players. They move with the same physics as you and talk to the game with the same messages a real player sends. */
(function(){
'use strict';
const W=window.World,M=window.Move,clamp=(v,a,b)=>v<a?a:v>b?b:v,rnd=(a,b)=>a+Math.random()*(b-a),D=Math.PI/180;
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000,clock=()=>performance.now()/1000;
const wrap=a=>{a=(a+Math.PI)%(Math.PI*2);if(a<0)a+=Math.PI*2;return a-Math.PI};
const LV={easy:{err:4.6,react:.6,turn:4.5,dmg:.55,move:.35},normal:{err:2.7,react:.36,turn:8,dmg:.8,move:.7},hard:{err:1.5,react:.22,turn:14,dmg:1,move:1}};
const nodes=[]; // places to walk to. l: which of the three ways across the arena it lies on, -1 and 1 along the sides, 0 through the middle
(function(){const G=[[28,1],[27,-7.5],[27.5,9.5],[19.4,-5],[20,-10.2],[13,-9.4],[6,-9.2],[0,-9.2],[-6,-9.4],[12.6,-14.6],[5,-15],[-3.6,-15.2],[21.8,-19],[28.5,-19],[29.3,-12.5],[13.5,10],[18.8,5.4],[20.6,11.6],[29.4,14],[27,18.8],[18,16.4],[6.6,0],[2.9,.4],[0,3],[4,-8.4],[3.7,-5.2],[1.6,-3.4],[10.4,0],[13.4,.4],[19.4,.2]],
 K=[[7.4,-5],[3,-5.4],[3,0],[7.4,1.5],[3,2.6],[8.3,5.6],[0,-4]],S=[[12,-19],[5,-19.2],[2,-17.9],[-2,-17.9],[-5,-19.2],[-12,-19]];
 for(const[l,y]of[[G,0],[K,4],[S,3]])for(const[x,z]of l)for(const s of[1,-1])nodes.push({x:x*s,z:z*s,y,l:Math.abs(z)<7.6?0:Math.sign(z*s),n:[]});
 const find=(x,z,y)=>nodes.reduce((b,n)=>{const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*9;return d<b.d?{d,n}:b},{d:1e9}).n;
 for(const a of nodes)for(const b of nodes){if(a===b||a.y!==b.y)continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>15)continue;const ox=-dz/d*.42,oz=dx/d*.42;let ok=true;
  for(const s of[-1,0,1])for(const h of[.32,.95])if(ok&&!W.clear([a.x+ox*s,a.y+h,a.z+oz*s],[b.x+ox*s,b.y+h,b.z+oz*s]))ok=false;
  if(ok&&a.y>0)for(let u=.1;u<1&&ok;u+=.1)if(W.clear([a.x+dx*u,a.y+.3,a.z+dz*u],[a.x+dx*u,a.y-.4,a.z+dz*u]))ok=false; // no walking over gaps
  if(ok)a.n.push([b,d])}
 for(const s of[1,-1])for(const[a,b]of[[find(7.4*s,-5*s,4),find(19.4*s,-5*s,0)],[find(12*s,-19*s,3),find(21.8*s,-19*s,0)]]){const d=Math.hypot(a.x-b.x,a.z-b.z);a.n.push([b,d]);b.n.push([a,d])}
})();
function nearest(x,y,z){let b=null,bd=1e9;for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*4;if(d<bd&&(d<2||W.clear([x,y+.9,z],[n.x,n.y+.9,n.z]))){bd=d;b=n}}
  if(!b)for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*4;if(d<bd){bd=d;b=n}}return b}
// shortest way from a to b. With a lane, the other two ways count as longer
function route(a,b,lane){if(!a||!b)return[];const dist=new Map([[a,0]]),prev=new Map(),open=new Set([a]);
  while(open.size){let c=null,cd=1e9;for(const n of open){const d=dist.get(n);if(d<cd){cd=d;c=n}}if(c===b)break;open.delete(c);for(const[n,d]of c.n){const q=cd+d*(lane===undefined||n.l===lane?1:1.6);if(q<(dist.has(n)?dist.get(n):1e9)){dist.set(n,q);prev.set(n,c);open.add(n)}}}
  if(a!==b&&!prev.has(b))return[a];const r=[b];while(r[0]!==a){r.unshift(prev.get(r[0]))}return r}

const lives=new Map(); // by id: a bot made again for the next match counts on, because the others ignore news about lives they have seen end
let turn=0; // which way each bot prefers: never the same as the one that spawned just before it, so that two on a team split up
function create(level,io){ // io: id, post(message), foes() = everybody this bot may shoot, dead or alive
  const L=LV[level]||LV.normal,b={id:io.id,p:M.create(),yaw:0,pitch:0,hp:150,life:lives.get(io.id)||0,dead:true,deadT:0,safe:0,w:0,ammo:WEAPONS.map(w=>w.mag),rel:0,next:0,foe:null,hold:0,look:0,by:-1,see:0,lost:9,last:null,path:[],repath:0,goal:null,sd:1,sT:0,jT:1,slT:1,slide:0,burst:0,rest:0,ex:0,ey:0,stuck:0,acc:0,send:0,hurt:-9,ax:0,az:0,idle:0,walk:0,lane:0,t:clock()};
  const inp={f:0,s:0,jump:false,slide:false,dash:false,hook:false,ads:false,yaw:0,pitch:0,frozen:false};
  b.spawn=(s,safe)=>{M.place(b.p,s.x,s.y||0,s.z);b.p.ev.length=0;lives.set(b.id,++b.life);turn+=1+(Math.random()*2|0);
    Object.assign(b,{yaw:s.yaw,pitch:0,hp:150,dead:false,deadT:0,safe:safe||0,w:0,ammo:WEAPONS.map(w=>w.mag),rel:0,foe:null,hold:0,look:0,by:-1,hurt:-9,see:0,lost:9,last:null,path:[],goal:null,slide:0,stuck:0,idle:0,walk:0,lane:turn%3-1})};
  b.receive=m=>{const by=Number.isInteger(m.i)?m.i:-1;
    if(m.t==='h'){if(m.l===b.life)harm(m.d,m.w,by)}
    else if(m.t==='x'){const c=(m.d||[]).find(c=>c[0]===b.id&&c[1]===b.life);if(c)harm(c[2],4,by);
      const dx=b.p.x-m.p[0],dy=b.p.y+.9-m.p[1],dz=b.p.z-m.p[2],d=Math.hypot(dx,dy,dz);if(d<4.6&&!b.dead){const k=(1-d/4.6)*13/(d||1);b.p.vx+=dx*k;b.p.vz+=dz*k;b.p.vy=Math.max(b.p.vy,4+dy*k);b.p.ground=false}}};
  function harm(d,w,by){if(b.dead||b.safe>0||!(d>0))return;b.hp-=Math.min(d,200);b.hurt=b.t;b.by=by;b.look=0;b.lost=Math.min(b.lost,1);
    if(b.hp<=0){const p=b.p;b.hp=0;b.dead=true;b.deadT=0;p.hook=null;p.vx=p.vy=p.vz=0;io.post({t:'k',l:b.life,w,by})}}
  b.update=(dt,live,rate)=>{b.t=Math.max(b.t+dt,clock()-.05);b.safe=Math.max(0,b.safe-dt); // its clock never falls behind the real one, or the others would draw it late
    if(b.dead)b.deadT+=dt;
    else{think(dt,live);b.acc=Math.min(b.acc+dt,.12);while(b.acc>=1/120){M.step(b.p,inp,1/120);b.acc-=1/120}
      for(const e of b.p.ev)if(e!=='land'||b.p.fall>6)io.post({t:'e',e});b.p.ev.length=0;if(b.t-b.hurt>6&&b.hp<150)b.hp=Math.min(150,b.hp+25*dt)}
    if((b.send-=dt)<=0){b.send=Math.max(0,b.send+1/(rate||60));const p=b.p,h=p.hook;
      io.post({t:'s',T:r3(b.t),p:[r3(p.x),r3(p.y),r3(p.z)],v:[r2(p.vx),p.ground?0:r2(p.vy),r2(p.vz)],a:[r3(b.yaw),r3(b.pitch)],f:(p.ground?1:0)|(p.sliding?2:0)|(p.h<1.5?4:0)|(b.dead?16:0)|(b.rel>0?32:0)|(b.safe>0?64:0),w:b.w,h:h?[r2(h.x),r2(h.y),r2(h.z)]:0,hp:Math.ceil(b.hp),l:b.life})}};
  const sees=(f,ey)=>{const e=[b.p.x,ey,b.p.z];return W.clear(e,[f.x,f.y+f.h-.2,f.z])||W.clear(e,[f.x,f.y+f.h*.62,f.z])};
  /* Whom to fight: one it can see before one it cannot, then the nearest, with some weight on whoever just hurt it.
     It stays with one for a moment, and looks round at all the others only a few times a second. */
  function choose(fs,ey,dt){const p=b.p,ok=fs.filter(f=>!f.dead&&!(f.safe>0)),cur=ok.find(f=>f.id===b.foe);b.look-=dt;
    if(cur&&(b.look>0||ok.length<2))return cur;b.look=rnd(.16,.26);if(cur&&b.lost<1&&b.t<b.hold)return cur;
    let q=null,qc=1e9;for(const f of ok){const c=Math.hypot(f.x-p.x,f.z-p.z)+Math.abs(f.y-p.y)*1.5+((f===cur?b.lost<=0:sees(f,ey))?0:60)-(f===cur?8:0)-(f.id===b.by&&b.t-b.hurt<3?12:0);if(c<qc){qc=c;q=f}}
    const id=q?q.id:null;if(id!==b.foe){b.foe=id;b.hold=b.t+rnd(.9,1.6);b.see=0;b.lost=9;b.last=b.goal=null;b.repath=0}
    return q}
  // somewhere to go when nobody is in sight: mostly close to a foe, so that a match does not stall
  function goal(f,many){if(!f||Math.random()>.75)return nodes[Math.random()*nodes.length|0];
    const l=many?nodes.filter(n=>Math.hypot(n.x-f.x,n.z-f.z)<8):[];return l.length?l[Math.random()*l.length|0]:nearest(f.x,f.y,f.z)}
  function think(dt,live){
    const p=b.p,ey=p.y+p.h-.15,fs=io.foes().filter(f=>isFinite(f.x+f.y+f.z)),q=choose(fs,ey,dt),many=fs.length>1,lane=many?b.lane:0; // in 1v1 it has no habits: shortest way, both sides alike
    const dx=q?q.x-p.x:0,dz=q?q.z-p.z:0,my=q?q.y+q.h*.62:ey,dist=q?Math.hypot(dx,dz):99,see=!!q&&sees(q,ey);
    inp.frozen=!live;inp.jump=inp.dash=inp.hook=false;
    if(see){b.see+=dt;b.lost=0;b.last={x:q.x,y:q.y,z:q.z}}else{b.see=Math.max(0,b.see-dt*2);b.lost+=dt}if(!live)b.see=0;
    // aim
    b.ex+=(-b.ex*1.6+rnd(-1,1)*9)*dt*3;b.ey+=(-b.ey*1.6+rnd(-1,1)*9)*dt*3;let ty,tp;
    if(see){const er=L.err*D*(1+Math.min(1.2,Math.hypot(q.vx||0,q.vz||0)*.06)+(q.ground?0:.35))*.55;ty=Math.atan2(-dx,-dz)+b.ex*er;tp=Math.atan2(my-ey,dist)+b.ey*er*.7}
    else{const t=b.path[0]||b.last;ty=t?Math.atan2(-(t.x-p.x),-(t.z-p.z)):b.yaw;tp=0}
    const mx=L.turn*dt;b.yaw+=clamp(wrap(ty-b.yaw)*Math.min(1,dt*L.turn*1.6),-mx,mx);b.pitch+=clamp((tp-b.pitch)*Math.min(1,dt*L.turn*1.6),-mx,mx);
    // legs
    let gx=0,gz=0;b.sT-=dt;b.jT-=dt;b.slT-=dt;b.slide-=dt;b.walk-=dt;
    if(b.sT<=0){b.sd=Math.random()<.5+lane*.2?1:-1;b.sT=rnd(.35,1.1)}
    const fight=see&&b.walk<=0&&dist<26&&Math.abs(q.y-p.y)<2.4;
    if(fight){const u=dist||1,want=(b.w===2?4:b.w===1?8:13)*(1+lane*.2),a=clamp((dist-want)/5,-1,1);gx=dx/u*a+dz/u*b.sd;gz=dz/u*a-dx/u*b.sd;b.repath=0;b.path=[]}
    else{b.repath-=dt;
      if(b.repath<=0||!b.path.length){b.repath=1.1;let t=b.lost<7&&b.last?nearest(b.last.x,b.last.y,b.last.z):null;if(!t||Math.hypot(t.x-p.x,t.z-p.z)<2.5){if(!b.goal||Math.hypot(b.goal.x-p.x,b.goal.z-p.z)<2.5)b.goal=goal(q||fs.find(f=>!f.dead),many);t=b.goal}
        b.path=route(nearest(p.x,p.y,p.z),t,many?lane:undefined);if(b.path.length>1){const q=b.path[0],r=b.path[1];if((r.x-q.x)*(p.x-q.x)+(r.z-q.z)*(p.z-q.z)>0&&Math.abs(q.y-p.y)<1&&W.clear([p.x,p.y+.6,p.z],[r.x,r.y+.6,r.z]))b.path.shift()}}
      while(b.path.length&&Math.hypot(b.path[0].x-p.x,b.path[0].z-p.z)<1)b.path.shift();
      const t=b.path[0];if(t){const u=Math.hypot(t.x-p.x,t.z-p.z)||1;gx=(t.x-p.x)/u;gz=(t.z-p.z)/u;if(u>7&&b.slT<=0&&p.ground&&Math.random()<L.move*dt*2){b.slide=.6;b.slT=2}}}
    const g=Math.hypot(gx,gz);if(g>1){gx/=g;gz/=g}
    const sy=Math.sin(b.yaw),cy=Math.cos(b.yaw);inp.f=-gx*sy-gz*cy;inp.s=gx*cy-gz*sy;
    if(fight&&b.jT<=0&&Math.random()<L.move*dt*2.4){inp.jump=true;b.jT=rnd(.8,2)}
    if(fight&&b.slT<=0&&Math.random()<L.move*dt*1.6){b.slide=rnd(.5,.9);b.slT=rnd(1.5,3)}
    if(fight&&b.t-b.hurt<.25&&p.dash>0&&Math.random()<L.move*dt*5)inp.dash=true;
    if(b.slide>0&&b.slide<.12&&Math.random()<L.move*.2)inp.jump=true;inp.slide=live&&b.slide>0;
    // treading on the spot, mostly at a corner where the foe slips in and out of sight: stop circling and walk on for a moment
    if(!live||Math.hypot(p.x-b.ax,p.z-b.az)>.7){b.ax=p.x;b.az=p.z;b.idle=0}else if((b.idle+=dt)>.8){b.idle=0;b.walk=.6}
    if(live&&g>.3&&M.speed(p)<1.2&&!p.mantle){if(b.stuck<=.3&&b.stuck+dt>.3){b.sd*=-1;b.sT=rnd(.5,1)}b.stuck+=dt;if(b.stuck>.3)inp.jump=true;if(b.stuck>1.1){b.stuck=0;b.path=[];b.goal=nodes[Math.random()*nodes.length|0];b.last=null;b.lost=9;b.repath=0}}else b.stuck=Math.max(0,b.stuck-dt);
    inp.yaw=b.yaw;inp.pitch=b.pitch;
    // gun
    const ww=dist<6.5?2:dist<17?1:0;if(b.rel<=0&&b.burst<=0&&ww!==b.w&&Math.random()<dt*2){b.w=ww;b.next=b.t+.4}
    const w=WEAPONS[b.w];if(b.rel>0){b.rel-=dt;if(b.rel<=0)b.ammo[b.w]=w.mag;return}
    if(b.ammo[b.w]<=0||!see&&b.lost>1.5&&b.ammo[b.w]<w.mag*.6){b.rel=w.reload;return}
    b.burst-=dt;if(b.burst<=0){b.rest-=dt;if(b.rest<=0){b.burst=rnd(.35,.95);b.rest=rnd(.12,.45)/(.5+L.move)}}
    if(!live||!see||b.see<L.react||b.burst<=0||b.t<b.next||Math.abs(wrap(Math.atan2(-dx,-dz)-b.yaw))>7*D)return;
    b.next=b.t+60/w.rpm*(w.auto?1:1.25);b.ammo[b.w]--;b.safe=0;shoot(w,fs,ey)}
  function shoot(w,fs,ey){const p=b.p,X=(x,y,z)=>new THREE.Vector3(x,y,z),o=X(p.x,ey,p.z),e=[],brk=[],id=WEAPONS.indexOf(w); // a bullet stops at the first foe on its way, also at a protected one
    const at=fs.filter(f=>!f.dead).map(f=>{const hd=X(f.x,f.y+f.h-.17,f.z);return{f,hb:[[hd,hd,.145,1],[X(f.x,f.y+f.h-.42,f.z),X(f.x,f.y+.3,f.z),.23,0]],d:0,head:false}});
    for(let i=0;i<w.pellets;i++){const s=(w.pellets>1?w.hip:w.hip*.7)*D*Math.sqrt(Math.random()),a=rnd(0,7),y=b.yaw+Math.cos(a)*s,q=b.pitch+Math.sin(a)*s,d=X(-Math.sin(y)*Math.cos(q),Math.sin(q),-Math.cos(y)*Math.cos(q)),r=W.ray(o.x,o.y,o.z,d.x,d.y,d.z,120);let t=r?r.t:120,hit=null,who=null;
      for(const c of at){const h=View.hitBody(c.hb,o,d,t);if(h){hit=h;t=h.t;who=c}}
      if(who){who.d+=hit.head&&w.one||w.dmg*(1-(1-w.min)*clamp((t-w.near)/(w.far-w.near),0,1))*(hit.head?w.head:1);who.head=who.head||hit.head}
      const wall=r&&!who;e.push([r2(o.x+d.x*t),r2(o.y+d.y*t),r2(o.z+d.z*t),wall?r3(r.nx):0,wall?r3(r.ny):0,wall?r3(r.nz):0,wall?r.s.id:-1]);
      if(wall&&r.s.max){r.s.hp-=w.dmg;if(r.s.hp<=0&&!brk.includes(r.s.id))brk.push(r.s.id)}}
    io.post({t:'f',w:id,e});if(brk.length)io.post({t:'b',b:brk});
    for(const c of at)if(c.d&&!(c.f.safe>0))io.post({t:'h',to:c.f.id,l:c.f.life,d:Math.round(c.d*L.dmg),hd:c.head?1:0,w:id,x:r2(p.x),z:r2(p.z)})}
  return b}
window.Bot={create,nodes,route,nearest};
})();
