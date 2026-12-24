/* Practice opponent. It moves with the same physics as you and talks to the game with the same messages a real player sends. */
(function(){
'use strict';
const W=window.World,M=window.Move,clamp=(v,a,b)=>v<a?a:v>b?b:v,rnd=(a,b)=>a+Math.random()*(b-a),D=Math.PI/180;
const wrap=a=>{a=(a+Math.PI)%(Math.PI*2);if(a<0)a+=Math.PI*2;return a-Math.PI};
const LV={easy:{err:4.6,react:.6,turn:4.5,dmg:.55,move:.35},normal:{err:2.7,react:.36,turn:8,dmg:.8,move:.7},hard:{err:1.5,react:.22,turn:14,dmg:1,move:1}};
const nodes=[];
(function(){const G=[[28,1],[27,-7.5],[27.5,9.5],[19.4,-5],[20,-10.2],[13,-9.4],[6,-9.2],[0,-9.2],[-6,-9.4],[12.6,-14.6],[5,-15],[-3.6,-15.2],[21.8,-19],[28.5,-19],[29.3,-12.5],[13.5,10],[18.8,5.4],[20.6,11.6],[29.4,14],[27,18.8],[18,16.4],[6.6,0],[2.9,.4],[0,3],[4,-8.4],[3.7,-5.2],[1.6,-3.4],[10.4,0],[13.4,.4],[19.4,.2]],
 K=[[7.4,-5],[3,-5.4],[3,0],[7.4,1.5],[3,2.6],[8.3,5.6],[0,-4]],S=[[12,-19],[5,-19.2],[2,-17.9],[-2,-17.9],[-5,-19.2],[-12,-19]];
 for(const[l,y]of[[G,0],[K,4],[S,3]])for(const[x,z]of l)for(const s of[1,-1])nodes.push({x:x*s,z:z*s,y,n:[]});
 const find=(x,z,y)=>nodes.reduce((b,n)=>{const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*9;return d<b.d?{d,n}:b},{d:1e9}).n;
 for(const a of nodes)for(const b of nodes){if(a===b||a.y!==b.y)continue;const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>15)continue;const ox=-dz/d*.42,oz=dx/d*.42;let ok=true;
  for(const s of[-1,0,1])for(const h of[.32,.95])if(ok&&!W.clear([a.x+ox*s,a.y+h,a.z+oz*s],[b.x+ox*s,b.y+h,b.z+oz*s]))ok=false;
  if(ok&&a.y>0)for(let u=.1;u<1&&ok;u+=.1)if(W.clear([a.x+dx*u,a.y+.3,a.z+dz*u],[a.x+dx*u,a.y-.4,a.z+dz*u]))ok=false; // no walking over gaps
  if(ok)a.n.push([b,d])}
 for(const s of[1,-1])for(const[a,b]of[[find(7.4*s,-5*s,4),find(19.4*s,-5*s,0)],[find(12*s,-19*s,3),find(21.8*s,-19*s,0)]]){const d=Math.hypot(a.x-b.x,a.z-b.z);a.n.push([b,d]);b.n.push([a,d])}
})();
function nearest(x,y,z){let b=null,bd=1e9;for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*4;if(d<bd&&(d<2||W.clear([x,y+.9,z],[n.x,n.y+.9,n.z]))){bd=d;b=n}}
  if(!b)for(const n of nodes){const d=Math.hypot(n.x-x,n.z-z)+Math.abs(n.y-y)*4;if(d<bd){bd=d;b=n}}return b}
function route(a,b){if(!a||!b)return[];const dist=new Map([[a,0]]),prev=new Map(),open=new Set([a]);
  while(open.size){let c=null,cd=1e9;for(const n of open){const d=dist.get(n);if(d<cd){cd=d;c=n}}if(c===b)break;open.delete(c);for(const[n,d]of c.n){const q=cd+d;if(q<(dist.has(n)?dist.get(n):1e9)){dist.set(n,q);prev.set(n,c);open.add(n)}}}
  if(a!==b&&!prev.has(b))return[a];const r=[b];while(r[0]!==a){r.unshift(prev.get(r[0]))}return r}

function create(level,post){ // post(msg) delivers a message to the player's side
  const L=LV[level]||LV.normal,b={p:M.create(),yaw:0,pitch:0,hp:150,life:0,dead:true,w:0,ammo:WEAPONS.map(w=>w.mag),rel:0,next:0,see:0,lost:9,path:[],repath:0,sd:1,sT:0,jT:1,slT:1,slide:0,burst:0,rest:0,ex:0,ey:0,sx:0,sy:0,stuck:0,acc:0,send:0,hurt:-9,t:0,goal:null,last:null,ev:[]};
  const inp={f:0,s:0,jump:false,slide:false,dash:false,hook:false,ads:false,yaw:0,pitch:0,frozen:false};
  b.spawn=(s,life)=>{M.place(b.p,s.x,0,s.z);b.p.ev.length=0;b.yaw=s.yaw;b.pitch=0;b.hp=150;b.life=life;b.dead=false;b.ammo=WEAPONS.map(w=>w.mag);b.rel=0;b.see=0;b.lost=9;b.path=[];b.goal=null;b.w=0;b.last=null};
  b.receive=m=>{ // what the player sends to the opponent
    if(m.t==='h'&&m.l===b.life&&!b.dead)b.harm(m.d,m.w);
    else if(m.t==='x'){if(m.d&&m.l===b.life&&!b.dead)b.harm(m.d,4);const dx=b.p.x-m.p[0],dy=b.p.y+.9-m.p[1],dz=b.p.z-m.p[2],d=Math.hypot(dx,dy,dz);if(d<4.6&&!b.dead){const k=(1-d/4.6)*13/(d||1);b.p.vx+=dx*k;b.p.vz+=dz*k;b.p.vy=Math.max(b.p.vy,4+dy*k);b.p.ground=false}}};
  b.harm=(d,w)=>{b.hp-=d;b.hurt=b.t;b.lost=Math.min(b.lost,1);if(b.hp<=0){b.dead=true;b.hp=0;post({t:'k',l:b.life,w})}};
  b.update=(dt,me,live)=>{b.t+=dt;
    if(!b.dead){think(dt,me,live);b.acc+=dt;let n=0;while(b.acc>=1/120&&n++<14){M.step(b.p,inp,1/120);b.acc-=1/120}
      for(const e of b.p.ev)if(e!=='land'||b.p.fall>6)post({t:'e',e});b.p.ev.length=0;if(b.t-b.hurt>6&&b.hp<150)b.hp=Math.min(150,b.hp+25*dt)}
    if((b.send-=dt)<=0){b.send=1/60;const p=b.p;post({t:'s',T:b.t,p:[p.x,p.y,p.z],v:[p.vx,p.ground?0:p.vy,p.vz],a:[b.yaw,b.pitch],f:(p.ground?1:0)|(p.sliding?2:0)|(p.h<1.5?4:0)|(b.dead?16:0)|(b.rel>0?32:0),w:b.w,h:p.hook?[p.hook.x,p.hook.y,p.hook.z]:0,hp:b.hp,l:b.life})}};
  function think(dt,me,live){
    const p=b.p,ey=p.y+p.h-.15,dx=me.p.x-p.x,dz=me.p.z-p.z,my=me.p.y+me.p.h*.62,dist=Math.hypot(dx,dz);
    inp.frozen=!live;inp.jump=inp.dash=inp.hook=false;
    const see=!me.dead&&(W.clear([p.x,ey,p.z],[me.p.x,me.p.y+me.p.h-.2,me.p.z])||W.clear([p.x,ey,p.z],[me.p.x,my,me.p.z]));
    if(see){b.see+=dt;b.lost=0;b.last={x:me.p.x,y:me.p.y,z:me.p.z}}else{b.see=Math.max(0,b.see-dt*2);b.lost+=dt}
    // aim
    b.ex+=(-b.ex*1.6+rnd(-1,1)*9)*dt*3;b.ey+=(-b.ey*1.6+rnd(-1,1)*9)*dt*3;
    const mv=1+Math.min(1.2,M.speed(me.p)*.06)+(me.p.ground?0:.35),er=L.err*D*mv*.55;let ty,tp;
    if(see){ty=Math.atan2(-dx,-dz)+b.ex*er;tp=Math.atan2(my-ey,dist)+b.ey*er*.7}
    else{const t=b.path[0]||b.last;ty=t?Math.atan2(-(t.x-p.x),-(t.z-p.z)):b.yaw;tp=0}
    const mx=L.turn*dt;b.yaw+=clamp(wrap(ty-b.yaw)*Math.min(1,dt*L.turn*1.6),-mx,mx);b.pitch+=clamp((tp-b.pitch)*Math.min(1,dt*L.turn*1.6),-mx,mx);
    // legs
    let gx=0,gz=0;b.sT-=dt;b.jT-=dt;b.slT-=dt;b.slide-=dt;
    if(b.sT<=0){b.sd=Math.random()<.5?1:-1;b.sT=rnd(.35,1.1)}
    const fight=see&&dist<26&&Math.abs(me.p.y-p.y)<2.4;
    if(fight){const u=dist||1,want=b.w===2?4:b.w===1?8:13,a=clamp((dist-want)/5,-1,1);gx=dx/u*a+dz/u*b.sd;gz=dz/u*a-dx/u*b.sd;b.repath=0;b.path=[]}
    else{b.repath-=dt;
      if(b.repath<=0||!b.path.length){b.repath=1.1;let t=b.lost<7&&b.last?nearest(b.last.x,b.last.y,b.last.z):null;if(!t||Math.hypot(t.x-p.x,t.z-p.z)<2.5){if(!b.goal||Math.hypot(b.goal.x-p.x,b.goal.z-p.z)<2.5)b.goal=Math.random()<.75?nearest(me.p.x,me.p.y,me.p.z):nodes[Math.random()*nodes.length|0];t=b.goal}
        b.path=route(nearest(p.x,p.y,p.z),t);if(b.path.length>1){const q=b.path[0],r=b.path[1];if((r.x-q.x)*(p.x-q.x)+(r.z-q.z)*(p.z-q.z)>0&&Math.abs(q.y-p.y)<1&&W.clear([p.x,p.y+.6,p.z],[r.x,r.y+.6,r.z]))b.path.shift()}}
      while(b.path.length&&Math.hypot(b.path[0].x-p.x,b.path[0].z-p.z)<1)b.path.shift();
      const t=b.path[0];if(t){const u=Math.hypot(t.x-p.x,t.z-p.z)||1;gx=(t.x-p.x)/u;gz=(t.z-p.z)/u;if(u>7&&b.slT<=0&&p.ground&&Math.random()<L.move*dt*2){b.slide=.6;b.slT=2}}}
    const g=Math.hypot(gx,gz);if(g>1){gx/=g;gz/=g}
    const sy=Math.sin(b.yaw),cy=Math.cos(b.yaw);inp.f=-gx*sy-gz*cy;inp.s=gx*cy-gz*sy;
    if(fight&&b.jT<=0&&Math.random()<L.move*dt*2.4){inp.jump=true;b.jT=rnd(.8,2)}
    if(fight&&b.slT<=0&&Math.random()<L.move*dt*1.6){b.slide=rnd(.5,.9);b.slT=rnd(1.5,3)}
    if(fight&&b.t-b.hurt<.25&&p.dash>0&&Math.random()<L.move*dt*5)inp.dash=true;
    if(b.slide>0&&b.slide<.12&&Math.random()<L.move*.2)inp.jump=true;inp.slide=b.slide>0;
    if(live&&g>.3&&M.speed(p)<1.2&&!p.mantle){b.stuck+=dt;if(b.stuck>.3){inp.jump=true;b.sd*=-1}if(b.stuck>1.1){b.stuck=0;b.path=[];b.goal=nodes[Math.random()*nodes.length|0];b.last=null;b.lost=9;b.repath=0}}else b.stuck=Math.max(0,b.stuck-dt);
    inp.yaw=b.yaw;inp.pitch=b.pitch;
    // gun
    const ww=dist<6.5?2:dist<17?1:0;if(b.rel<=0&&b.burst<=0&&ww!==b.w&&Math.random()<dt*2){b.w=ww;b.next=b.t+.4}
    const w=WEAPONS[b.w];if(b.rel>0){b.rel-=dt;if(b.rel<=0)b.ammo[b.w]=w.mag;return}
    if(b.ammo[b.w]<=0||!see&&b.lost>1.5&&b.ammo[b.w]<w.mag*.6){b.rel=w.reload;return}
    b.burst-=dt;if(b.burst<=0){b.rest-=dt;if(b.rest<=0){b.burst=rnd(.35,.95);b.rest=rnd(.12,.45)/(.5+L.move)}}
    if(!live||!see||b.see<L.react||b.burst<=0||b.t<b.next||Math.abs(wrap(Math.atan2(-dx,-dz)-b.yaw))>7*D)return;
    b.next=b.t+60/w.rpm*(w.auto?1:1.25);b.ammo[b.w]--;shoot(w,me,ey)}
  function shoot(w,me,ey){const p=b.p,o=new THREE.Vector3(p.x,ey,p.z),e=[],h=me.p.h,X=(x,y,z)=>new THREE.Vector3(x,y,z),hd=X(me.p.x,me.p.y+h-.17,me.p.z),hb=[[hd,hd,.145,1],[X(me.p.x,me.p.y+h-.42,me.p.z),X(me.p.x,me.p.y+.3,me.p.z),.23,0]];let dmg=0,head=false;
    for(let i=0;i<w.pellets;i++){const s=(w.pellets>1?w.hip:w.hip*.7)*D*Math.sqrt(Math.random()),a=rnd(0,7),y=b.yaw+Math.cos(a)*s,q=b.pitch+Math.sin(a)*s,d=X(-Math.sin(y)*Math.cos(q),Math.sin(q),-Math.cos(y)*Math.cos(q)),r=W.ray(o.x,o.y,o.z,d.x,d.y,d.z,120),mt=r?r.t:120,hit=View.hitBody(hb,o,d,mt),t=hit?hit.t:mt;
      if(hit){const fall=1-(1-w.min)*clamp((t-w.near)/(w.far-w.near),0,1);dmg+=w.dmg*fall*(hit.head?w.head:1);head=head||hit.head}
      e.push([o.x+d.x*t,o.y+d.y*t,o.z+d.z*t,r&&!hit?r.nx:0,r&&!hit?r.ny:0,r&&!hit?r.nz:0,r&&!hit?r.s.id:-1]);
      if(r&&!hit&&r.s.max&&r.s.alive){r.s.hp-=w.dmg;if(r.s.hp<=0)post({t:'b',b:[r.s.id]})}}
    post({t:'f',w:WEAPONS.indexOf(w),e});if(dmg)post({t:'h',l:me.life,d:Math.round(dmg*L.dmg),hd:head?1:0,w:WEAPONS.indexOf(w),x:p.x,z:p.z})}
  return b}
window.Bot={create,nodes,route,nearest};
})();
