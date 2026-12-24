/* The rules: who is playing, the phases, the score. Runs only in the browser of the player who made the match.
   No drawing, network or page code in here, so it can be tested alone. */
(function(){
'use strict';
const MODES={
  duel:{name:'1v1',max:2,per:1,win:5,reveal:45},
  duo:{name:'2v2',max:4,per:2,win:5,reveal:60},
  ffa:{name:'Free-for-all',max:6,per:9,win:20,time:300,back:2.5,safe:1.5}};
const WAIT=20,COUNT=3.2,END=2.6,TRADE=.25,BOTS=['AI zo','AI Stanky','AI Crafty','AI Crackhead','AI Taught','AI FancyYet','AI Mythical','AI Worth','AI Rusty','AI Bagel','AI Chronix'];
const known=md=>Object.keys(MODES).includes(md); // not MODES[md]: every object also has a 'constructor'
// names come from other people: printable, single spaces, 12 characters, and something to see
const tidy=s=>{const n=Array.from((typeof s==='string'?s:'').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,'').replace(/\s+/g,' ').trim()).slice(0,12).join('').trim();return /[^\s\p{M}\p{DI}\u2800]/u.test(n)?n:''};

function create(md,change=()=>{}){ // change() is called once after everything that others should hear about
  const H={md:known(md)?md:'duel',ph:'lobby',g:0,r:0,tm:0,sc:[0,0],lv:'normal',note:'',pl:[]};let ids=-1,due=0,renew=false;
  const rule=()=>MODES[H.md],ffa=()=>H.md==='ffa',get=id=>H.pl.find(p=>p.id===id),humans=()=>H.pl.filter(p=>!p.bot);
  const seated=()=>H.pl.filter(p=>!p.going),on=s=>seated().filter(p=>p.side===s);
  const cut=p=>{const i=H.pl.indexOf(p);if(i>=0)H.pl.splice(i,1)};
  const near=()=>{const n=s=>on(s).filter(p=>!p.bot).length;return n(1)>n(0)?1:0};                  // the side with the most people
  const free=bot=>{if(ffa())return 0;const s=bot?1-near():near();return on(s).length<rule().per?s:1-s}; // friends share a team, bots go against them
  function named(name,p){const taken=n=>H.pl.some(q=>q!==p&&q.name.toLowerCase()===n.toLowerCase());const left=p.bot?BOTS.filter(b=>!taken(b)):[];let n=tidy(name)||left[Math.random()*left.length|0],i=1;
    if(!n){while(taken('Player '+i))i++;return'Player '+i}
    const b=Array.from(n).slice(0,10).join('').trim();while(taken(n))n=b+' '+ ++i;return n}
  const phase=(ph,tm)=>{H.ph=ph;H.tm=tm;due=0;if(ph==='over')for(const p of H.pl)p.vote=p.bot};

  /* who is here */
  function add(name,bot,want){let old=null;
    if(seated().length>=rule().max){if(!bot){const s=near();old=seated().filter(p=>p.bot).sort((a,b)=>(b.side===s)-(a.side===s))[0]}if(!old)return null} // a friend takes a bot's place
    const side=old?old.side:(want===0||want===1)&&!ffa()&&on(want).length<rule().per?want:free(bot),busy=!ffa()&&(H.ph==='count'||H.ph==='live');
    const p={id:++ids,name:'',side,bot:!!bot,k:0,d:0,alive:false,in:!!bot,vote:!!bot,ping:0,sp:0,dl:0,going:false,old:null};
    if(old){if(busy){old.going=true;p.old=old.id}else cut(old);renew=H.md==='duel'}               // but not in the middle of a round. In 1v1 the friend does not inherit the bot's score
    p.name=named(name,p);H.note='';H.pl.push(p);if(ffa())seat(p);settle();change();return p}
  function remove(id){const p=get(id);if(!p)return;cut(p);const o=p.old!==null&&get(p.old);if(o){o.going=false;renew=false}settle(p.name+' left.');change()}
  function rename(id,name){const p=get(id);if(!p||p.bot)return;const n=named(name,p);if(n!==p.name){p.name=n;change()}}
  function move(id,side,other){const p=get(id);if(H.ph!=='lobby'||H.md!=='duo'||!p||p.side===side||(side!==0&&side!==1))return; // to a free place, or swap
    if(on(side).length>=2){const q=typeof other==='number'?get(other):on(side).find(q=>q.bot);if(!q||q.side!==side)return;q.side=p.side}p.side=side;change()}
  function setMode(md){const hs=humans();if(H.ph!=='lobby'||!known(md)||hs.length>MODES[md].max)return false;if(md===H.md)return true; // picking it again must not undo the teams
    const all=[...hs,...H.pl.filter(p=>p.bot).slice(0,MODES[md].max-hs.length)];H.md=md;H.pl=[];for(const p of all){p.side=free(p.bot);H.pl.push(p)}H.note='';change();return true}
  function level(l){if(typeof l!=='string'||!l||l.length>12||l===H.lv)return;H.lv=l;change()}

  /* phases: lobby, wait (everyone clicks in), count, live, end, then count again or over */
  const enough=()=>humans().length>0&&(ffa()?seated().length>1:on(0).length>0&&on(1).length>0);
  // who has clicked in: at least one person, and somebody on each side (free-for-all: two players), or nobody would have an opponent
  const able=()=>humans().some(p=>p.in)&&(ffa()?H.pl.filter(p=>p.in).length>1:[0,1].every(s=>on(s).some(p=>p.in)));
  const fair=()=>ffa()?able():humans().some(p=>p.in)&&[0,1].every(s=>H.pl.some(p=>p.side===s&&p.alive));
  function settle(why){ // after anything that happened: move on as soon as the rules allow it, so that a match can never hang
    if(H.ph==='lobby')return;
    if(!enough())back(why);
    else if(H.ph==='wait'){if(able()&&(H.tm<=0||H.pl.every(p=>p.in)))round()}
    else if(H.ph==='count'){if(!fair())round()}                                                   // someone left and their side would start empty
    else if(H.ph==='live')check();
    else if(H.ph==='over'&&H.pl.every(p=>p.vote)){fresh();round()}}
  function fresh(){H.sc=[0,0];H.note='';for(const p of H.pl){p.k=p.d=0;p.vote=p.bot}renew=false}
  function seat(p){const used=new Set(H.pl.filter(q=>q!==p).map(q=>q.sp));for(let i=0;i<12;i++){const s=(p.id*5+i)%12;if(!used.has(s)){p.sp=s;return}}}
  function places(){if(ffa()){const n=H.pl.length,o=Math.random()*12|0;H.pl.map(p=>[Math.random(),p]).sort((a,b)=>a[0]-b[0]).forEach(([,p],i)=>p.sp=(o+Math.round(i*12/n))%12)}
    else for(const s of[0,1])H.pl.filter(p=>p.side===s).sort((a,b)=>b.in-a.in).forEach((p,i)=>p.sp=i)}
  function start(){if(H.ph!=='lobby'||!enough())return false;H.g++;fresh();for(const p of H.pl)p.in=p.bot;places();phase('wait',WAIT);change();return true}
  function round(){H.pl=H.pl.filter(p=>!p.going);for(const p of H.pl){p.old=null;p.alive=false}if(renew){renew=false;H.sc=[0,0];for(const p of H.pl)p.k=p.d=0}if(!able()){phase('wait',WAIT);return}
    H.r++;for(const p of H.pl){p.alive=p.in;p.dl=0}places();phase('count',COUNT)}
  function enter(id,g){const p=get(id);if(!p||g!==H.g||p.in||H.ph==='lobby')return;p.in=true; // this player has clicked in
    if(H.ph==='count'&&!ffa()&&!p.alive)round();else settle();change()}                           // just too late: count down again rather than watch a whole round
  function away(id,g){const p=get(id);if(!p||p.bot||g!==H.g||!p.in||H.ph==='lobby')return;p.in=false;change()} // let go of the mouse: this round goes on, the next one leaves them out
  function vote(id,g){const p=get(id);if(!p||g!==H.g||H.ph!=='over'||p.vote)return;p.vote=true;settle();change()}
  function back(note){H.pl=H.pl.filter(p=>!p.going);fresh();for(const p of H.pl){p.old=null;p.alive=false;p.in=p.bot}phase('lobby',0);H.note=note||''}
  function lobby(note){const n=typeof note==='string'?note.slice(0,60):'';if(H.ph==='lobby'&&n===H.note)return;back(n);change()}

  /* score */
  const rank=()=>H.pl.slice().sort((a,b)=>b.k-a.k||a.d-b.d||a.id-b.id);
  function check(){
    if(ffa()){const[a,b]=rank();if(a.k>=rule().win||H.tm>=rule().time&&a.k>b.k)phase('over',0);return}
    const up=[0,1].map(s=>H.pl.some(p=>p.side===s&&p.alive));if(up[0]&&up[1])return;
    // Two players can finish each other in the same instant, and then the host's own death is always known first. Wait a moment: if both fell, nobody gets the point
    if(up[0]||up[1]){if(!due)due=H.tm+TRADE;if(H.tm<due)return;const w=up[0]?0:1;if(++H.sc[w]>=rule().win){phase('over',0);return}}phase('end',END)}
  // each life ends once. In rounds, a death reported just after the deciding one still counts for the player list
  function kill(id,by,l,r){const p=get(id);if(!p||r!==H.r||!Number.isInteger(l)||l<=p.dl||!(ffa()?H.ph==='live':p.alive))return;
    p.dl=l;p.alive=false;if(H.ph!=='count'){p.d++;const q=get(by);if(q&&q!==p&&(ffa()||q.side!==p.side))q.k++}settle();change()}
  function tick(dt){if(typeof dt!=='number'||!(dt>0&&dt<1e6))return;const t=H.tm; // one bad step would stop the clock for good
    if(H.ph==='live'){H.tm+=dt;if(ffa()?t<rule().time&&H.tm>=rule().time:due&&H.tm>=due){settle();change()}}
    else if(H.ph==='wait'){if(t>0&&(H.tm=Math.max(0,t-dt))===0){settle();change()}}
    else if(H.ph==='count'||H.ph==='end'){H.tm-=dt;if(H.tm<=0){if(H.ph==='count'){phase('live',0);settle()}else round();change()}}}

  const snap=y=>({t:'m',y,md:H.md,ph:H.ph,g:H.g,r:H.r,tm:Math.round(H.tm*100)/100,sc:H.sc.slice(),lv:H.lv,o:H.note,
    pl:H.pl.map(p=>[p.id,p.name,p.side,p.bot?1:0,p.k,p.d,(p.alive?1:0)|(p.in?2:0)|(p.vote?4:0)|(p.going?8:0),Math.max(0,Math.min(999,Math.round(p.ping)||0)),p.sp])});
  return Object.assign(H,{get,add,remove,rename,move,setMode,level,enough,start,enter,away,vote,lobby,kill,tick,rank,snap,rule})}
window.MODES=MODES;window.Match={create,tidy};
})();
