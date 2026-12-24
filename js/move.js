/* Player movement. One fixed step at a time; the same code drives you and the bot.
   Order of ideas: keep speed whenever the player does something clever, bleed it slowly when they don't. */
(function(){
'use strict';
const W=window.World,R=W.R,STAND=1.8,LOW=1.1,STEP=.5;
const C={
  run:8.2,back:7,crouch:3.6,ads:4.8,accel:75,friction:9,stopspeed:3,
  gravity:21,jump:7.9,coyote:.1,buffer:.13,airAccel:55,airCap:1.5,airEase:26,
  slideMin:5.2,slideBoost:3.6,slideTop:13.2,slideDrag:3.1,slideCd:.7,slideSteer:2.3,slideHill:19,slideEnd:4.2,
  dashSpeed:25,dashTime:.15,dashKeep:12.2,dashMax:2,dashCd:3.6,
  hookRange:32,hookPull:46,hookTop:19.5,hookTime:1.7,hookCd:7,
  reach:2.15,cap:27};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

function create(){return{x:0,y:0,z:0,vx:0,vy:0,vz:0,h:STAND,ground:true,sliding:false,crouch:false,
  coyote:0,jbuf:0,slideCd:0,slideT:0,air:0,gx:0,gz:0,dash:C.dashMax,dashCd:0,dashT:0,dx:0,dz:0,
  hook:null,hookCd:0,mantle:null,step:0,jHeld:false,sHeld:false,dHeld:false,hHeld:false,padT:0,fall:0,ev:[]}}
function place(p,x,y,z){const e=p.ev;Object.assign(p,create(),{x,y,z});p.ev=e}
const speed=p=>Math.hypot(p.vx,p.vz);

function side(p,ax){ // resolve one horizontal axis
  for(let n=0;n<4;n++){const s=W.overlap(p.x,p.y,p.z,p.h);if(!s)return;
    const top=s.kind==='ramp'?W.hAt(s,p.x,p.z):s.y1;
    if(top-p.y<=STEP&&(p.ground||p.vy<=0)&&!W.overlap(p.x,top+.001,p.z,p.h,s)){p.step+=top-p.y;p.y=top+.0005;if(p.vy<0)p.vy=0;continue}
    if(ax===0){if(p.vx>0)p.x=s.x0-R-.0005;else p.x=s.x1+R+.0005;p.bx=Math.abs(p.vx);p.vx=0}
    else{if(p.vz>0)p.z=s.z0-R-.0005;else p.z=s.z1+R+.0005;p.bx=Math.abs(p.vz);p.vz=0}}}

function groundUnder(p,y0,reach){ // highest surface between y0 and y0-reach
  let best=-1e9,b=null;for(const s of W.solids){if(!s.alive||p.x+R<=s.x0||p.x-R>=s.x1||p.z+R<=s.z0||p.z-R>=s.z1)continue;
    const t=s.kind==='ramp'?W.hAt(s,p.x,p.z):s.y1;if(t<=y0+.02&&t>=y0-reach&&t>best){best=t;b=s}}return b?{y:best,s:b}:null}

function tryMantle(p,wx,wz){
  const l=Math.hypot(wx,wz);if(l<.3)return false;wx/=l;wz/=l;
  const px=p.x+wx*.5,pz=p.z+wz*.5;let top=p.y+.05,found=false;
  for(let n=0;n<5;n++){const s=W.overlap(px,top,pz,.12);if(!s)break;const t=s.kind==='ramp'?W.hAt(s,px,pz):s.y1;if(t<=top)break;top=t+.001;found=true;if(top-p.y>C.reach)return false}
  if(!found)for(let y=p.y+.3;y<p.y+C.reach;y+=.3){const s=W.overlap(px,y,pz,.1);if(s&&s.kind==='box'&&s.y1-p.y<=C.reach){top=s.y1+.001;found=true;break}}
  const up=top-p.y;if(!found||up<=STEP||up>C.reach)return false;
  if(W.overlap(px,top,pz,LOW)||W.overlap(p.x,p.y+.02,p.z,up+LOW-.1))return false;
  const sp=Math.max(speed(p),p.bx||0);
  p.mantle={t:0,T:.11+up*.085,x:p.x,y:p.y,z:p.z,tx:px+wx*.12,ty:top,tz:pz+wz*.12,dx:wx,dz:wz,sp:clamp(sp*.92,5.5,12)};
  if(W.overlap(p.mantle.tx,top,p.mantle.tz,LOW)){p.mantle.tx=px;p.mantle.tz=pz}
  p.h=LOW;p.sliding=false;p.hook=null;p.dashT=0;p.ev.push('mantle');return true}

/* i: f,s (-1..1), jump, slide, dash, hook, ads (held), yaw, pitch, frozen */
function step(p,i,dt){
  const sy=Math.sin(i.yaw),cy=Math.cos(i.yaw);
  let f=i.frozen?0:i.f,r=i.frozen?0:i.s,l=Math.hypot(f,r);if(l>1){f/=l;r/=l;l=1}
  const wx=-sy*f+cy*r,wz=-cy*f-sy*r;
  const jp=i.jump&&!p.jHeld&&!i.frozen,sp=i.slide&&!p.sHeld,dp=i.dash&&!p.dHeld&&!i.frozen,hp=i.hook&&!p.hHeld&&!i.frozen;
  p.jHeld=i.jump;p.sHeld=i.slide;p.dHeld=i.dash;p.hHeld=i.hook;
  p.jbuf=jp?C.buffer:Math.max(0,p.jbuf-dt);p.slideCd=Math.max(0,p.slideCd-dt);p.padT=Math.max(0,p.padT-dt);
  p.hookCd=p.hook?p.hookCd:Math.max(0,p.hookCd-dt);
  if(p.dash<C.dashMax){p.dashCd-=dt;if(p.dashCd<=0){p.dash++;p.dashCd=C.dashCd}}
  p.step*=Math.exp(-dt*16);p.bx=0;

  if(p.mantle){const m=p.mantle;m.t+=dt;const u=Math.min(1,m.t/m.T),up=Math.min(1,u*1.5),fw=clamp((u-.4)/.6,0,1);
    p.x=m.x+(m.tx-m.x)*fw;p.z=m.z+(m.tz-m.z)*fw;p.y=m.y+(m.ty-m.y)*(1-(1-up)*(1-up));p.vy=0;
    if(u>=1){p.mantle=null;p.vx=m.dx*m.sp;p.vz=m.dz*m.sp;p.ground=true;p.coyote=C.coyote;p.crouch=true;p.gx=p.gz=0;p.fall=0}
    return}

  // dash
  if(dp&&p.dash>0&&p.dashT<=0){let dx=wx,dz=wz;if(l<.1){dx=-sy;dz=-cy}const q=Math.hypot(dx,dz);
    if(p.dash===C.dashMax)p.dashCd=C.dashCd;p.dash--;p.dashT=C.dashTime;p.dx=dx/q;p.dz=dz/q;p.keep=Math.max(speed(p),C.dashKeep);p.hook=null;p.ev.push('dash')}
  if(p.dashT>0){p.dashT-=dt;p.vx=p.dx*C.dashSpeed;p.vz=p.dz*C.dashSpeed;if(p.vy<0)p.vy=0;if(!p.ground)p.vy*=.9;
    if(p.dashT<=0){p.vx=p.dx*Math.min(p.keep,16);p.vz=p.dz*Math.min(p.keep,16)}}

  // grapple
  if(hp&&p.hookCd<=0&&!p.hook){const cp=Math.cos(i.pitch),dx=-sy*cp,dy=Math.sin(i.pitch),dz=-cy*cp,h=W.ray(p.x,p.y+p.h-.15,p.z,dx,dy,dz,C.hookRange);
    if(h){p.hook={x:p.x+dx*h.t,y:p.y+p.h-.15+dy*h.t,z:p.z+dz*h.t,t:0,s:h.s};p.hookCd=C.hookCd;p.ev.push('hook')}else{p.hookCd=.6;p.ev.push('hookmiss')}}
  if(p.hook){const k=p.hook;k.t+=dt;let dx=k.x-p.x,dy=k.y-(p.y+p.h*.6),dz=k.z-p.z,d=Math.hypot(dx,dy,dz);
    if(!i.hook||k.t>C.hookTime||d<1.9||!k.s.alive||p.jbuf>0){if(p.jbuf>0){p.vy=Math.max(p.vy+3,6.5);p.jbuf=0;p.ev.push('jump')}else if(d<1.9)p.vy=Math.max(p.vy,6);p.hook=null;p.ev.push('unhook')}
    else{dx/=d;dy/=d;dz/=d;p.vx+=dx*C.hookPull*dt;p.vy+=(dy*C.hookPull+(p.ground?6:0))*dt;p.vz+=dz*C.hookPull*dt;
      const v=Math.hypot(p.vx,p.vy,p.vz);if(v>C.hookTop){const q=1-(1-C.hookTop/v)*Math.min(1,dt*12);p.vx*=q;p.vy*=q;p.vz*=q}
      if(p.vy>1&&p.ground){p.ground=false;p.coyote=0}}}

  // stance
  const v0=speed(p);
  if(p.sliding){p.slideT+=dt;if(!i.slide||v0<C.slideEnd||(!p.ground&&p.air>.25&&!i.slide)){p.sliding=false;p.crouch=true}}
  else if(i.slide&&p.ground&&!i.frozen&&v0>C.slideMin&&(sp||p.landed||p.slideArm)){p.sliding=true;p.slideT=0;p.slideArm=false;
    if(p.slideCd<=0&&v0<C.slideTop){const q=Math.min(C.slideTop,v0+C.slideBoost)/v0;p.vx*=q;p.vz*=q}
    p.slideCd=C.slideCd;p.ev.push('slide')}
  if(sp&&!p.ground)p.slideArm=true;if(!i.slide)p.slideArm=false;
  p.landed=false;
  const wantLow=p.sliding||i.slide||p.crouch&&false,h=wantLow?LOW:STAND;
  if(h<p.h)p.h=h;else if(h>p.h&&!W.overlap(p.x,p.y+.001,p.z,STAND))p.h=STAND;
  p.crouch=p.h===LOW&&!p.sliding;

  // jump
  if(p.jbuf>0&&(p.ground||p.coyote>0)&&!i.frozen&&p.dashT<.06){p.dashT=0;p.jbuf=0;p.coyote=0;const up=p.ground?Math.max(0,p.vx*p.gx+p.vz*p.gz)*.5:0;
    p.vy=C.jump+Math.min(up,4);p.ground=false;p.air=0;if(p.sliding){p.sliding=false;p.slideArm=true}p.ev.push('jump')}

  if(p.dashT<=0){
    if(p.ground){
      if(p.sliding){
        const v=speed(p)||1e-6;let nx=p.vx/v,nz=p.vz/v;
        if(l>.1){const cr=nx*wz-nz*wx,a=clamp(cr*C.slideSteer,-C.slideSteer,C.slideSteer)*dt,ca=Math.cos(a),sa=Math.sin(a),tx=nx*ca-nz*sa;nz=nx*sa+nz*ca;nx=tx}
        const drag=(C.slideDrag+Math.max(0,p.slideT-.55)*6+Math.max(0,v-C.slideTop)*.9)*dt,nv=Math.max(0,v-drag);
        p.vx=nx*nv-p.gx*C.slideHill*dt;p.vz=nz*nv-p.gz*C.slideHill*dt;if(p.gx*nx+p.gz*nz<-.05)p.slideT=Math.min(p.slideT,.4)}
      else{
        const top=p.crouch?C.crouch:i.ads?C.ads:f<0?C.back:C.run,v=speed(p);
        const over=v>top+.3&&l>.1;                       // carry extra speed for a moment instead of snapping to run speed
        const drop=(over?Math.max(v-top,1)*3.4+3:Math.max(v,C.stopspeed)*C.friction)*dt,q=v>0?Math.max(0,v-drop)/v:0;p.vx*=q;p.vz*=q;
        if(l>.05){const cur=p.vx*wx/l+p.vz*wz/l,add=clamp(top*l-cur,0,C.accel*dt);p.vx+=wx/l*add;p.vz+=wz/l*add;
          const nv=speed(p),lim=Math.max(top,v-drop);if(nv>lim){p.vx*=lim/nv;p.vz*=lim/nv}}}
    }else if(l>.05){
      const ux=wx/l,uz=wz/l,v=speed(p);
      const cur=p.vx*ux+p.vz*uz,add=C.airCap-cur;        // strafe steering: gains only at an angle to travel
      if(add>0){const a=Math.min(add,C.airAccel*dt);p.vx+=ux*a;p.vz+=uz*a}
      const top=C.run*.92,v2=speed(p);if(v2>top&&v2>v&&v2>13.5){const q=Math.max(v,13.5)/v2;p.vx*=q;p.vz*=q}
      if(cur<top){const nx=p.vx+ux*C.airEase*dt,nz=p.vz+uz*C.airEase*dt,n=Math.hypot(nx,nz),lim=Math.max(top,v);const q=n>lim?lim/n:1;p.vx=nx*q;p.vz=nz*q}
    }}
  {const v=speed(p);if(v>C.cap){p.vx*=C.cap/v;p.vz*=C.cap/v}}

  // move
  const was=p.ground,ovx=p.vx,ovz=p.vz;
  if(!p.ground)p.vy-=C.gravity*(p.hook?.3:p.dashT>0?.1:1)*dt;
  p.vy=Math.max(p.vy,-32);
  p.x+=p.vx*dt;if(p.vx)side(p,0);p.z+=p.vz*dt;if(p.vz)side(p,1);
  if(p.bx>1.5&&(!p.ground||i.jump)&&l>.1&&(p.vy<6.5)&&!i.frozen&&(wx*ovx+wz*ovz>-1)&&tryMantle(p,wx,wz))return;
  if(p.bx>.1&&!p.ground&&f>0&&p.vy<4&&!i.frozen&&tryMantle(p,wx,wz))return;
  if(was&&p.vy<=0){
    const rise=p.vx*p.gx+p.vz*p.gz,g=groundUnder(p,p.y+STEP*.6,STEP*.6+.38);
    if(g&&!(rise>3.2&&g.y<p.y-.03)){if(g.y>p.y+.03&&g.s.kind==='box')p.step+=g.y-p.y;p.y=g.y;p.vy=0;p.gx=g.s.gx||0;p.gz=g.s.gz||0;
      if(W.overlap(p.x,p.y+.002,p.z,p.h)){p.h=LOW}}
    else{p.ground=false;p.air=0;p.coyote=C.coyote;p.vy=rise>0?Math.min(rise*.95,9):0;p.gx=p.gz=0}}
  else{
    const oy=p.y;p.y+=p.vy*dt;p.air+=dt;p.coyote=Math.max(0,p.coyote-dt);p.ground=false;
    if(p.vy>0){const s=W.overlap(p.x,p.y,p.z,p.h);if(s){if(p.h>LOW&&!W.overlap(p.x,p.y,p.z,LOW))p.h=LOW;else{p.y=oy;p.vy=0}}}
    else{const g=groundUnder(p,oy+.12,oy-p.y+.14);
      if(g&&p.y<=g.y){const im=-p.vy;p.y=g.y;p.ground=true;p.gx=g.s.gx||0;p.gz=g.s.gz||0;p.landed=true;p.fall=im;
        const down=-(p.gx*p.vx+p.gz*p.vz);if(down>0&&i.slide){const k=im*.35/Math.hypot(p.gx,p.gz),n=Math.hypot(p.gx,p.gz);p.vx-=p.gx/n*Math.min(k,4);p.vz-=p.gz/n*Math.min(k,4)}
        p.vy=0;p.ev.push('land')}}}
  // jump pads
  if(p.padT<=0&&p.ground)for(const d of W.pads){if(Math.abs(p.y-d.y)<.3&&Math.hypot(p.x-d.x,p.z-d.z)<d.r){
    p.vy=d.vy;if(d.vx||d.vz){p.vx=d.vx;p.vz=d.vz}else{p.vx*=.45;p.vz*=.45}p.ground=false;p.sliding=false;p.air=0;p.coyote=0;p.gx=p.gz=0;p.padT=.4;p.dashT=0;p.ev.push('pad');break}}
  if(p.y<-20){p.y=2;p.x=p.z=0}
}
window.Move={C,create,place,step,speed,STAND,LOW};
})();
