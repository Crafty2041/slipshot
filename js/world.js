/* Arena layout, collision and ray tests. No rendering in here. Metres, y up.
   The arena is the same when turned half way round, so neither spawn has an edge. */
(function(){
'use strict';
const solids=[],pads=[];
let nid=0;
function box(cx,cz,w,d,y0,y1,mat,o){
  const s=Object.assign({id:nid++,kind:'box',x0:cx-w/2,x1:cx+w/2,z0:cz-d/2,z1:cz+d/2,y0,y1,mat,alive:true,hp:0,max:0},o);
  s.hp=s.max;solids.push(s);return s}
// up: '+x','-x','+z','-z' = the direction in which it climbs
function ramp(x0,x1,z0,z1,y0,y1,up,mat){const s={id:nid++,kind:'ramp',x0,x1,z0,z1,y0,y1,up,mat,alive:true,max:0};
  const H=y1-y0;s.gx=up==='+x'?H/(x1-x0):up==='-x'?-H/(x1-x0):0;s.gz=up==='+z'?H/(z1-z0):up==='-z'?-H/(z1-z0):0;
  solids.push(s);return s}
function hAt(s,x,z){x=x<s.x0?s.x0:x>s.x1?s.x1:x;z=z<s.z0?s.z0:z>s.z1?s.z1:z;
  return s.y0+(s.up==='+x'?(x-s.x0)*s.gx:s.up==='-x'?(x-s.x1)*s.gx:s.up==='+z'?(z-s.z0)*s.gz:(z-s.z1)*s.gz)}
// both halves
const flip={'+x':'-x','-x':'+x','+z':'-z','-z':'+z'};
const box2=(cx,cz,w,d,y0,y1,m,o)=>{box(cx,cz,w,d,y0,y1,m,o);box(-cx,-cz,w,d,y0,y1,m,o)};
const ramp2=(x0,x1,z0,z1,y0,y1,up,m)=>{ramp(x0,x1,z0,z1,y0,y1,up,m);ramp(-x1,-x0,-z1,-z0,y0,y1,flip[up],m)};
const pad2=(x,z,vx,vy,vz)=>{pads.push({x,z,y:0,r:1.15,vx,vy,vz});if(x||z)pads.push({x:-x,z:-z,y:0,r:1.15,vx:-vx,vy,vz:-vz})};
const BR={max:55};

// shell
box(0,0,66,50,-1,0,'floor');
box(-32.5,0,1,50,0,10,'wall');box(32.5,0,1,50,0,10,'wall');
box(0,-24.5,64,1,0,10,'wall');box(0,24.5,64,1,0,10,'wall');

// centre building: deck at 4 m with a hole over the lift pad
box2(-5.5,0,7,14,3.7,4,'deck');box2(0,-4.5,4,5,3.7,4,'deck');
box2(-8.7,-6.7,.6,.6,0,3.7,'ink');box2(8.7,-6.7,.6,.6,0,3.7,'ink');
box2(-4.4,-3.6,.8,.8,0,3.7,'ink');box2(4.4,-3.6,.8,.8,0,3.7,'ink');
for(let i=-4;i<=4;i++){const x=i*2,w=Math.abs(i)===4?1.4:2,cx=i===4?7.7:i===-4?-7.7:x;
  if(Math.abs(i)!==2)box2(cx,-6.85,w,.3,0,2.2,'brk',BR);
  box2(cx,-6.85,w,.3,2.2,3.7,'brk',BR)}
for(const z of[-2,0,2,4]){if(z!==0)box2(8.85,z,.3,2,0,2.2,'brk',BR);box2(8.85,z,.3,2,2.2,3.7,'brk',BR)}
box2(8.85,5.7,.3,1.4,0,2.2,'brk',BR);box2(8.85,5.7,.3,1.4,2.2,3.7,'brk',BR);
ramp2(9,18,-7,-3,0,4,'-x','ramp');
// deck cover
box2(5,-6.85,8,.3,4,4.95,'conc');
for(const x of[-6.6,-4.6,-2.6])box2(x,-4,2,.3,4,6.2,'brk',BR);
box2(5.4,-1.2,1,2.6,4,5.2,'red');
pad2(0,0,0,15.4,0);

// side walkways at 3 m, ramp on one end and a crate climb on the other
box2(0,-19,26,4,2.7,3,'deck');
for(const x of[-12.6,-4.2,4.2,12.6]){box2(x,-17.4,.6,.6,0,2.7,'ink');box2(x,-20.6,.6,.6,0,2.7,'ink')}
ramp2(13,20.5,-21,-17,0,3,'-x','ramp');
box2(-14.6,-19,2.8,2.8,0,1.5,'wood');
for(const x of[-9,-7,4,6])box2(x,-17.15,2,.25,3,4.1,'brk',BR);
box2(0,-19.6,1,2.4,3,4.3,'red');
for(const x of[-7.4,-5.4,6.6,8.6])box2(x,-18.6,2,.3,0,2.7,'brk',BR);

// lanes
box2(0,-12,4.4,1.1,0,1.25,'conc');
box2(-7.2,-12.6,1.9,1.9,0,1.9,'crate',{max:70});box2(-9.1,-12.9,1.5,1.5,0,1.3,'crate',{max:60});
box2(9.5,-11.6,2.2,2.2,0,2.7,'ink');
box2(16,-12.4,3,1,0,1.25,'red');
pad2(-15,-9,9.8,14,5.4);
// spawn ends
box2(22,2.2,.9,9.5,0,3.4,'conc');
box2(16.6,2,1.2,3,0,1.25,'conc');
box2(25.5,-12.5,2.6,6.4,0,2.7,'cont');box2(23.2,-14.4,2,2,0,1.35,'wood');
box2(24.6,14,6,2.5,0,2.6,'cont');box2(20.4,14.6,2,2,0,1.3,'crate',{max:70});
for(const z of[-6.6,9])box2(20,z,1.6,1.6,0,1.6,'crate',{max:70});
// overhead rig: grapple targets
box(0,0,.7,49,10.3,11,'truss');box(0,0,64,.7,10.3,11,'truss');box(0,0,5.4,5.4,7.4,10.3,'screen');

const R=.35;
function overlap(x,y,z,h,skip){for(let i=0;i<solids.length;i++){const s=solids[i];if(!s.alive||s===skip)continue;
  if(x+R<=s.x0||x-R>=s.x1||z+R<=s.z0||z-R>=s.z1||y>=s.y1||y+h<=s.y0)continue;
  if(s.kind==='ramp'&&y>=hAt(s,x,z)-1e-4)continue;return s}return null}

const hit={t:0,nx:0,ny:0,nz:0,s:null};
function ray(ox,oy,oz,dx,dy,dz,max,out){
  let best=max,bs=null,bnx=0,bny=0,bnz=0;
  for(let i=0;i<solids.length;i++){const s=solids[i];if(!s.alive)continue;
    let t0=-1e9,t1=best,ax=0,sg=0,a,b,q;
    if(dx!==0){q=1/dx;a=(s.x0-ox)*q;b=(s.x1-ox)*q;let g=-1;if(a>b){const c=a;a=b;b=c;g=1}if(a>t0){t0=a;ax=0;sg=g}if(b<t1)t1=b}else if(ox<=s.x0||ox>=s.x1)continue;
    if(t0>t1)continue;
    if(dy!==0){q=1/dy;a=(s.y0-oy)*q;b=(s.y1-oy)*q;let g=-1;if(a>b){const c=a;a=b;b=c;g=1}if(a>t0){t0=a;ax=1;sg=g}if(b<t1)t1=b}else if(oy<=s.y0||oy>=s.y1)continue;
    if(t0>t1)continue;
    if(dz!==0){q=1/dz;a=(s.z0-oz)*q;b=(s.z1-oz)*q;let g=-1;if(a>b){const c=a;a=b;b=c;g=1}if(a>t0){t0=a;ax=2;sg=g}if(b<t1)t1=b}else if(oz<=s.z0||oz>=s.z1)continue;
    if(t0>t1)continue;
    if(s.kind==='ramp'){ // f<0 is inside
      const base=s.y0+(s.gx>0?-s.x0*s.gx:s.gx<0?-s.x1*s.gx:s.gz>0?-s.z0*s.gz:-s.z1*s.gz);
      const f=oy-(base+ox*s.gx+oz*s.gz),df=dy-(dx*s.gx+dz*s.gz);
      if(df===0){if(f>0)continue}else{const t=-f/df;if(df<0){if(t>t0){t0=t;ax=3}}else if(t<t1)t1=t}
      if(t0>t1)continue}
    if(t0<0||t0>=best)continue;
    best=t0;bs=s;
    if(ax===3){const l=Math.hypot(s.gx,1,s.gz);bnx=-s.gx/l;bny=1/l;bnz=-s.gz/l}else{bnx=ax===0?sg:0;bny=ax===1?sg:0;bnz=ax===2?sg:0}}
  if(!bs)return null;const o=out||hit;o.t=best;o.s=bs;o.nx=bnx;o.ny=bny;o.nz=bnz;return o}
const clear=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;return!ray(a[0],a[1],a[2],dx/l,dy/l,dz/l,l)};

function reset(){for(const s of solids){s.alive=true;s.hp=s.max}}
function near(x,y,z,r){const o=[];for(const s of solids){if(!s.max||!s.alive)continue;
  const dx=Math.max(s.x0-x,0,x-s.x1),dy=Math.max(s.y0-y,0,y-s.y1),dz=Math.max(s.z0-z,0,z-s.z1);if(dx*dx+dy*dy+dz*dz<r*r)o.push(s.id)}return o}
const SPAWN=[{x:-28.5,z:0,yaw:Math.atan2(-10.5,-5.5)},{x:28.5,z:0,yaw:Math.atan2(10.5,5.5)}]; // facing the ramp up to the deck
// round start: place i of n at one end of the arena
const start=(end,i,n)=>{const s=SPAWN[end],o=n>1?(i-(n-1)/2)*3.4*(end?1:-1):0;return{x:s.x,y:0,z:s.z+o,yaw:s.yaw}};
// free-for-all: twelve sheltered places in order round the arena, so that every second or third one is far from the last. x, z, look at x, z
const FFA=[];for(const s of[1,-1])for(const[x,z,ax,az]of[[25,1,21,-5],[27,17.8,17,16.6],[6.2,20.2,11.5,18.6],[-16,22.7,-8,22.4],[-12.2,11,-14.5,8],[-28.2,14.4,-28,4]])FFA.push({x:x*s,y:0,z:z*s,yaw:Math.atan2(-(ax-x)*s,-(az-z)*s)});
const mend=id=>{const s=solids[id];s.alive=true;s.hp=s.max};
window.World={solids,pads,hAt,overlap,ray,clear,reset,near,mend,start,SPAWN,FFA,R};
})();
