/* Everything on the page that is not the 3D picture: menu, lobby, heads-up display, pause, results, settings, keys.
   Reads the state from window.game (game.js) and calls its actions. Names are typed by other people, so they only ever go in as plain text. */
(function(){
'use strict';
const G=window.game,V=window.View,M=window.Move,MODES=window.MODES,rad=Math.PI/180,D={};
for(const e of document.querySelectorAll('[id]'))D[e.id]=e;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mk=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s)e.textContent=s;return e};
// these touch the page only when the value is new, so they can be called every frame
const text=(e,v)=>{if(e._t!==v){e._t=v;e.textContent=v}},hide=(e,v)=>{if(e.hidden!==v)e.hidden=v},off=(e,v)=>{if(e.disabled!==v)e.disabled=v};
const sty=(e,k,v)=>{const q='_'+k;if(e[q]!==v){e[q]=v;e.style.setProperty(k,v)}},cls=(e,c,v)=>{const q='.'+c;if(e[q]!==v){e[q]=v;e.classList.toggle(c,v)}},att=(e,k,v)=>{const q='@'+k;if(e[q]!==v){e[q]=v;e.setAttribute(k,v)}};
const press=(seg,v)=>{for(const b of seg.children)att(b,'aria-pressed',String(b.dataset.v===v))};
const all=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1],names=ps=>all(ps.map(p=>p.name)),people=()=>G.match.pl.filter(p=>!p.bot);
const nth=n=>['','1st','2nd','3rd'][n]||n+'th',mmss=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

/* ---------- words for each mode, with the numbers from match.js ---------- */
const LINE={duel:r=>`One on one. First to ${r.win} rounds.`,duo:r=>`Two against two. First to ${r.win} rounds.`,ffa:r=>`Up to ${r.max} players, everyone for themselves. First to ${r.win} kills.`};
const HOW={duel:r=>`Win a round by taking the other player down. After ${r.reveal} seconds you can both see each other through walls. First to ${r.win} rounds wins.`,
  duo:r=>`Two against two. A round ends when everyone on one team is down. If you go down first, you watch your teammate. You cannot hurt your teammate. After ${r.reveal} seconds both teams can see each other through walls. First to ${r.win} rounds wins.`,
  ffa:r=>`Up to ${r.max} players, everyone for themselves. You come back ${r.back} seconds after you go down, and nobody can hurt you for a moment, unless you fire. First to ${r.win} kills wins, or whoever has the most after ${r.time/60} minutes. If that is a tie, the next kill decides.`};

/* ---------- which screen ---------- */
let up=false,was='';
function screens(){if(!up)return;const m=G.match,my=G.my(),act=G.active(),menu=G.mode==='menu',lob=menu&&!!G.role&&!!my,over=G.mode==='play'&&m.ph==='over',now=G.mode+lob;
  if(now!==was){was=now;show('');if(bind)key('Escape');D.menu.scrollTop=0;byHand='';text(D.pauseNote,'')}
  slowNote(act&&!menu);hide(D.menu,!menu);hide(D.main,lob);hide(D.lobby,!lob);cls(D.menu,'lob',lob);hide(D.hud,menu||over);hide(D.over,!over);hide(D.pause,menu||act||over);
  if(act&&!menu){text(D.pauseNote,'');show('')}
  if(lob)lobby(m,my);else if(menu)front();else if(over)results(m,my,act);else if(!act)pause(m);
  if(!D.hud.hidden)top();
  const t=G.mode==='play'&&!G.ready?'Click to play! Slipshot':title;if(document.title!==t)document.title=t} // someone waiting in another tab sees that it starts
const title=document.title;
/* Slow is mostly not the game or the computer, but a browser that does not use the graphics card. Say so, with what to do about it */
const EDGE=/Edg\//.test(navigator.userAgent),FOX=/Firefox\//.test(navigator.userAgent),NAME=EDGE?'Edge':FOX?'Firefox':'Chrome';
function slowNote(act){const g=G.gfx,on=!act&&(g.soft||G.poor&&V.level>2);hide(D.slow,!on);if(!on)return;
  text(D.slowT,g.soft?NAME+' is not using your graphics card':'This runs slowly here');
  text(D.slowS,g.soft?(FOX?'Open Firefox settings, search for performance, and turn on hardware acceleration.':'Open '+NAME+' settings, choose '+(EDGE?'System and performance':'System')+', and turn on "Use graphics acceleration when available".')+' Then restart '+NAME+'.'
    :'The game is drawn by: '+(g.card||'unknown')+'. If your computer has a faster graphics card, open Windows Settings, System, Display, Graphics, add '+NAME+' and pick High performance. Then restart '+NAME+'.')}
function front(){const md=G.S.md;cls(D.main,'joining',!!G.joining);hide(D.joinBox,!G.joining);text(D.joinT,'Joining '+G.joining+'…');press(D.mode,md);press(D.level,G.S.level);text(D.modeLine,LINE[md](MODES[md]))}
function show(id){for(const k of['settings','how'])hide(D[k],k!==id);if(id==='settings')fill();if(id)D[id].scrollTop=0}
function status(t,bad){text(D.status,t||'');cls(D.status,'bad',!!bad);if(bad)recall()}
function recall(){try{if(!D.joinCode.value)D.joinCode.value=sessionStorage.getItem('slipshot-code')||''}catch(e){}} // someone who came by a link can try the same code again

/* ---------- lobby ---------- */
const slots=[];let hold=false,copied=0,byHand='',nameT=0;
function makeSlots(){for(const[g,ul]of[[0,D.listL],[1,D.listR]])for(let i=0;i<(g?MODES.duo.per:MODES.ffa.max);i++){
  const s={g,i,side:0,p:null,li:mk('li'),n:mk('span','nm'),t:mk('span','tg')},b=(k,label,f)=>{const e=s[k]=mk('button',k==='cut'?'mini x':'mini',label);e.onclick=f;return e};
  s.li.append(s.n,s.t,b('move','Move here',()=>G.moveTo(s.side,s.p?s.p.id:undefined)),b('swap','Swap',()=>G.moveTo(s.side,s.p.id)),b('add','Add bot',()=>G.addBot(s.side)),b('cut','×',()=>G.removeBot(s.p.id)));ul.append(s.li);slots.push(s)}}
function lobby(m,my){const host=G.role==='host',r=MODES[m.md],duo=m.md==='duo',ffa=m.md==='ffa',ps=m.pl.filter(p=>!p.going),on=s=>ps.filter(p=>p.side===s),men=people().length,boss=G.player(0);
  text(D.code,G.code||'·····');off(D.copy,!G.code);text(D.copy,copied?'Copied':G.link?'Copy link':'Copy code');
  text(D.lobHint,byHand||(!G.code?'Getting a code…':G.link?'Send your friends the link. They can join at any time.':'Your friends open their copy of the game and type this code.'));
  if(document.activeElement!==D.myName&&D.myName.value!==G.S.name)D.myName.value=G.S.name;att(D.myName,'placeholder',my.name);
  if(hold)return;                                       // a button must not turn into another one while it is held down
  hide(D.lobMode,!host);hide(D.modeName,host);text(D.modeName,r.name);press(D.lobMode,m.md);for(const b of D.lobMode.children)off(b,men>MODES[b.dataset.v].max);
  cls(D.places,'duo',duo);hide(D.boxR,!duo);for(const[h,s]of[[D.headL,0],[D.headR,1]]){hide(h,!duo);text(h,my.side===s?'Your team':'Other team');cls(h,'us',my.side===s)}
  for(const s of slots){const open=duo?true:!s.g;hide(s.li,!open||s.i>=(duo?r.per:r.max));if(s.li.hidden)continue;
    s.side=duo?s.g:ffa?0:s.i;const p=s.p=(ffa?ps[s.i]:on(s.side)[duo?s.i:0])||null,mine=!!p&&p.id===my.id,across=duo&&s.side!==my.side,bot=!!p&&p.bot;
    text(s.n,p?p.name:'Empty');text(s.t,!p?'':mine?'you':bot?'bot':ping(p));cls(s.li,'me',mine);cls(s.li,'none',!p);
    hide(s.move,!across||!!p&&!bot);hide(s.swap,!(across&&host&&p&&!bot&&on(s.side).length>=r.per));hide(s.add,!host||!!p);hide(s.cut,!host||!bot);if(bot)att(s.cut,'aria-label','Remove '+p.name)} // with a free place there, a swap would only be a move
  hide(D.botLevel,!host||!ps.some(p=>p.bot));press(D.lobLevel,m.lv);
  const ok=ffa?ps.length>1:!!on(0).length&&!!on(1).length;hide(D.start,!host);off(D.start,!ok);hide(D.waitHost,host);text(D.waitHost,'Waiting for '+(boss?boss.name:'the host')+' to start');
  text(D.lobNote,m.note);text(D.lobWhy,!host||ok?'':duo?'The other team needs a player.':'You need one more player.')}
const ping=p=>p.bot?'bot':p.id===0?'host':p.ping?p.ping+' ms':'–';
function sendName(){clearTimeout(nameT);const v=D.myName.value;if(Match.tidy(v)!==G.S.name)G.setName(v)}
async function copy(){const t=G.link||G.code;try{await navigator.clipboard.writeText(t);clearTimeout(copied);copied=setTimeout(()=>{copied=0;screens()},2000)}catch(e){tell(t)}screens()}
function tell(t){byHand=t;if(!D.lobby.hidden)screens();text(D.pauseNote,t)}

/* ---------- pause and results ---------- */
function pause(m){const first=!G.ready,free=G.mode==='free',net=!!G.role;let r='';
  text(D.pauseT,!first?'Paused':free?'Free run':MODES[m.md].name);
  text(D.pauseS,first?free?'No opponent. Reset with your own grenade.':LINE[m.md](MODES[m.md]):!net?'Click to carry on.':m.md==='ffa'?'The match keeps going while you are here.':m.ph==='wait'?'The others may be waiting for you.':m.md==='duel'?'This round keeps going. The next one waits for you.':'The match keeps going. You sit out new rounds until you click to play.');
  if(first&&net&&!free){const o=people().filter(p=>p.id!==G.me.id),a=o.filter(p=>p.in),b=o.length>a.length;
    r=m.ph!=='wait'?m.md==='ffa'?'The match is on. Click to join in.':'The match is on. You are in from the next round.':(a.length?names(a)+(a.length>1?' are':' is')+' ready. ':'')+(b?'The match starts when everyone has clicked in'+(m.tm>0&&m.md!=='duel'?', or in '+Math.ceil(m.tm)+' seconds.':'.'):a.length?'Click to start.':'')}
  text(D.pauseR,r);hide(D.pauseR,!r);hide(D.pauseLobby,G.role!=='host');hide(D.pauseCopy,G.role!=='host'||!G.code);text(D.pauseCopy,copied?'Copied':G.link?'Copy link':'Copy code');text(D.quit,G.role==='host'?'End match':'Leave')}
function results(m,my,act){const s=my?my.side:0,a=m.sc[s],b=m.sc[1-s],duo=m.md==='duo',ffa=m.md==='ffa',list=G.rank().filter(p=>!p.going),i=list.findIndex(p=>p.id===G.me.id),won=ffa?i===0:a>b;
  text(D.overT,ffa&&!won?list[0].name+' wins':(duo?'Your team ':'You ')+(won?duo?'wins':'win':duo?'loses':'lose'));cls(D.over,'good',won);cls(D.over,'bad',!won);
  text(D.overS,!ffa?a+' – '+b:won?list[0].k+(list[0].k===1?' kill':' kills'):'You came '+nth(i+1)+' of '+list.length);table(D.overB);
  const o=people().filter(p=>p.id!==G.me.id),yes=o.filter(p=>p.vote),no=o.filter(p=>!p.vote),mine=!!my&&my.vote;
  text(D.overN,mine?no.length?'Waiting for '+names(no)+' to agree to a rematch.'+(act&&G.role==='host'?' Esc to go back to the lobby.':''):'':yes.length?names(yes)+(yes.length>1?' want':' wants')+' a rematch.'+(act?' Press R.':''):act?'Press R for a rematch, or Esc for the menu.':'');
  cls(D.overActs,'gone',act);off(D.bRe,mine);hide(D.overLobby,G.role!=='host')}
/* the scoreboard, also used on the results screen */
function table(t){const m=G.match,s=(G.my()||{side:0}).side,duo=m.md==='duo',ffa=m.md==='ffa',net=!!G.role,list=G.rank().filter(p=>!p.going),out=[];
  for(const[h,ps]of duo?[['Your team',list.filter(p=>p.side===s)],['Other team',list.filter(p=>p.side!==s)]]:[['',list]]){if(h)out.push([h]);ps.forEach((p,i)=>out.push([ffa?i+1:'',p.name,p.k,p.d,net?ping(p):'',p.id===G.me.id]))}
  const k=JSON.stringify([net,out]);if(t._k===k)return;t._k=k;t.textContent='';
  const row=(c,cells)=>{const tr=mk('tr',c);tr.append(...cells);t.append(tr)},th=(x,c,n)=>{const e=mk('th',c,x);if(n)e.colSpan=n;return e},td=(x,c)=>mk('td',c,String(x));
  row('',[th('','n'),th('Kills'),th('Deaths'),...net?[th('Ping')]:[]]);
  for(const q of out){if(q.length<2){row(q[0]==='Your team'?'team us':'team',[th(q[0],'',4)]);continue}const n=td('','n');if(q[0])n.append(mk('i','',String(q[0])));n.append(q[1]);row(q[5]?'me':'',[n,td(q[2]),td(q[3]),...net?[td(q[4])]:[]])}}

/* ---------- heads-up display ---------- */
let sayT=0,hitT=0,slowT=0,netT=0,vw=innerWidth,vh=innerHeight;const dirs=[],feed=[],tags=[],marks=[];
addEventListener('resize',()=>{vw=innerWidth;vh=innerHeight});
function say(a,b,t,c){D.msgA.textContent=a;D.msgB.textContent=b||'';D.msg.className='on '+(c||'');sayT=t}
function hitMark(k){hitT=k==='kill'?.32:k==='head'?.2:.14;D.hit.className='on '+k}
function damage(d,h){const e=mk('b',h?'head':'',String(d));e.style.setProperty('--x',(Math.random()*50+18)+'px');e.style.setProperty('--y',(-Math.random()*26-8)+'px');D.nums.append(e);setTimeout(()=>e.remove(),620)}
function from(x,z){const e=mk('i');D.dirs.append(e);dirs.push({e,x,z,t:1.1});if(dirs.length>5)dirs.shift().e.remove()}
function addFeed(by,id,w){if(G.mode!=='play'||G.match.md==='duel')return;const a=by===id?null:G.player(by),b=G.player(id),e=mk('p'),n=p=>mk('b',p.id===G.me.id?'me':'',p.name);if(!b)return;
  if(a)e.append(n(a),' ');e.append(mk('span','',WEAPONS[w]?WEAPONS[w].name:by===id?'Own grenade':'Grenade'),' ',n(b));D.feed.append(e);feed.push({e,t:5});if(feed.length>5)feed.shift().e.remove()}
function news(t){const e=mk('p','',t);D.feed.append(e);feed.push({e,t:5});if(feed.length>5)feed.shift().e.remove()} // someone came or went
function reset(){sayT=hitT=0;D.msg.className=D.hit.className='';for(const d of dirs)d.e.remove();dirs.length=0;D.nums.textContent=D.feed.textContent='';feed.length=0}

function pips(box,n,win){while(box.children.length<win)box.append(mk('i'));for(let i=0;i<win;i++)cls(box.children[i],'on',i<n)}
function heads(box,ps,per,wait){const a=ps.slice();while(a.length>per){let i=a.length-1;while(i>0&&a[i].alive)i--;a.splice(i,1)} // someone waiting to take over from a bot is not in this round
  while(box.children.length<a.length)box.append(mk('i'));for(let i=0;i<box.children.length;i++){const e=box.children[i];hide(e,i>=a.length);if(i<a.length)cls(e,'out',!wait&&!a[i].alive)}}
function top(){const m=G.match,my=G.my(),md=G.mode==='free'||!my?'free':m.md,r=MODES[md];att(D.hud,'data-md',md);if(md==='free')return;
  if(md==='ffa'){const b=G.rank().find(p=>p.id!==my.id);text(D.nA,'You');text(D.kA,my.k);text(D.nB,b?b.name:'');text(D.kB,b?b.k:'');return}
  const s=my.side,them=m.pl.filter(p=>p.side!==s),duo=md==='duo',o=them.find(p=>p.going)||them[0];text(D.nA,duo?'Us':'You');text(D.nB,duo?'Them':o?o.name:'');pips(D.pA,m.sc[s],r.win);pips(D.pB,m.sc[1-s],r.win);
  if(duo){heads(D.uA,m.pl.filter(p=>p.side===s),r.per,m.ph==='wait');heads(D.uB,them,r.per,m.ph==='wait')}}

function frame(dt,spd){const me=G.me,m=G.match,p=me.p,w=WEAPONS[me.w],free=G.mode==='free',ph=free?'free':m.ph,r=MODES[m.md],ffa=!free&&m.md==='ffa',low=me.hp<50&&!me.dead,slow=(slowT-=dt)<=0;if(slow)slowT=.1;
  text(D.hp,Math.ceil(me.hp));sty(D.hpBar,'--v',(me.hp/G.HP).toFixed(3));cls(D.hpBox,'low',low);sty(D.hurtV,'opacity',(clamp(1-(G.T-me.hurt)/.7,0,1)*.65+(low?.28:0)).toFixed(2));
  text(D.ammo,me.ammo[me.w]);text(D.mag,w.mag);text(D.gunName,w.name);text(D.gunKind,w.kind);cls(D.ammoBox,'low',me.ammo[me.w]<=w.mag*.25);cls(D.ammoBox,'rel',me.rel>=0);sty(D.relBar,'--v',(me.rel>=0?me.rel:0).toFixed(2));
  cls(D.g0,'on',me.w===0);cls(D.g1,'on',me.w===1);cls(D.g2,'on',me.w===2);cls(D.g3,'on',me.w===3);
  text(D.speed,spd.toFixed(1));sty(D.speedBar,'--v',clamp(spd/18,0,1).toFixed(2));cls(D.speedBox,'fast',spd>10.5);
  sty(D.dash0,'--v',(p.dash>=1?1:1-p.dashCd/M.C.dashCd).toFixed(2));sty(D.dash1,'--v',(p.dash>=2?1:p.dash===1?1-p.dashCd/M.C.dashCd:0).toFixed(2));cls(D.abDash,'ok',p.dash>0);
  sty(D.hookV,'--v',(p.hook?0:1-p.hookCd/M.C.hookCd).toFixed(2));cls(D.abHook,'ok',p.hookCd<=0||!!p.hook);sty(D.nadeV,'--v',(1-me.nadeCd/8).toFixed(2));cls(D.abNade,'ok',me.nadeCd<=0);
  sty(D.cross,'--g',(3+Math.min(90,Math.tan(G.spread()*rad)/Math.tan(V.camera.fov*rad/2)*vh/2)).toFixed(1)+'px');cls(D.cross,'ads',G.aiming());cls(D.cross,'hide',me.dead);
  if(hitT>0&&(hitT-=dt)<=0)D.hit.className='';if(sayT>0&&(sayT-=dt)<=0)D.msg.className='';
  for(let i=dirs.length-1;i>=0;i--){const d=dirs[i];d.t-=dt;if(d.t<=0){d.e.remove();dirs.splice(i,1);continue}const a=Math.atan2(-(d.x-p.x),-(d.z-p.z))-me.yaw;d.e.style.transform=`rotate(${(-a/rad).toFixed(1)}deg)`;d.e.style.opacity=Math.min(1,d.t*1.6)}
  while(feed.length&&feed[0].t<=dt)feed.shift().e.remove();for(const f of feed)f.t-=dt;
  // clock
  const n=ph==='count'?String(Math.max(1,Math.ceil(m.tm-.2))):'';if(D.count._t!==n){text(D.count,n);D.count.style.animation='none';void D.count.offsetWidth;D.count.style.animation=''}
  const left=ffa?r.time-m.tm:r.reveal-m.tm,live=ph==='live',hot=live&&left<=0;cls(D.timer,'hot',hot);
  text(D.timer,free?'FREE':ph==='wait'?'–':ffa?hot?'NEXT KILL':mmss(live?left:r.time):live?hot?'REVEAL':mmss(Math.ceil(left)):'R'+(m.sc[0]+m.sc[1]+(ph==='end'||ph==='over'?0:1)));
  // a line for those who are down, late or protected
  const seen=G.watch!==null?G.player(G.watch):null,back=ffa&&live&&me.dead?r.back-me.deadT:0,safe=ffa&&!me.dead&&me.safe>0,late=!free&&!ffa&&me.dead&&!!me.out&&G.ready&&(live||ph==='end');
  cls(D.hud,'off',me.dead&&(!!seen||late));cls(D.sub,'safe',safe);text(D.subA,late?'You are in from the next round':back>0?'Back in '+Math.ceil(back):safe?'Protected':seen?'Watching '+seen.name:'');text(D.subB,late&&seen?'Watching '+seen.name:'');
  over3d(me,m,r,ph,seen);
  const list=!free&&ph!=='over'&&G.active()&&G.has('score');if(D.board.hidden===list){hide(D.board,!list);if(list)table(D.boardT)}
  if(!slow)return;top();if(list)table(D.boardT);
  const out=ph==='wait'&&G.ready&&G.active()?people().filter(p=>!p.in):[];hide(D.waitNote,!out.length);if(out.length){const s=Math.ceil(m.tm);text(D.waitWho,'Waiting for '+names(out)+' to click in');text(D.waitT,s>0&&m.md!=='duel'?s+(s===1?' second left':' seconds left'):'')}
  if((netT-=.1)<=0){netT=.5;const o=G.role==='guest'?G.my():G.role==='host'&&people().length===2?people().find(p=>p.id!==me.id):null;text(D.net,Math.round(G.fps)+' fps'+(o&&o.ping?'  ·  '+o.ping+' ms':''))}}

/* names over teammates, and marks on enemies once the time to hide is up */
function over3d(me,m,r,ph,seen){let a=0,b=0;
  if(ph!=='over'&&ph!=='free'){const c=V.camera,e=c.matrixWorldInverse.elements,P=c.projectionMatrix.elements,rev=ph==='live'&&!!r.reveal&&m.tm>=r.reveal&&(!me.dead||!!seen),eye=seen&&G.ents.get(seen.id),o=me.dead&&eye&&eye.s||me.p;
    for(const q of G.ents.values()){if(!q.on||q.dead||!q.s||q.id===me.id||seen&&q.id===seen.id)continue;const ours=G.mate(q.id);if(!ours&&!rev)continue;
      const x=q.s.x,y=q.s.y+(ours?q.s.h+.3:2.15),z=q.s.z,X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=-(e[2]*x+e[6]*y+e[10]*z+e[14]); // Z: metres in front
      if(ours){const u=G.player(q.id);if(!u)continue;const t=tag(a++),d=Math.max(Math.abs(Z),Math.abs(X)*P[0],.2),nx=Z>0&&Z>=Math.abs(X)*P[0]?X*P[0]/Z:X<0?-1:1;if(t.n._t!==u.name){text(t.n,u.name);t.w=t.e.offsetWidth/2+12} // off screen it waits at the edge nearest to them
        place(t.e,clamp((nx+1)/2*vw,t.w,vw-t.w)-t.w+12,clamp((1-Y*P[5]/d)/2*vh,104,vh-190)-30);sty(t.b,'--v',clamp(q.hp/G.HP,0,1).toFixed(2))}
      else if(Z>.1){const nx=X*P[0]/Z,ny=Y*P[5]/Z;if(Math.abs(nx)>1.05||Math.abs(ny)>1.05)continue;const k=mark(b++);place(k.e,(nx+1)/2*vw,(1-ny)/2*vh);text(k.n,Math.round(Math.hypot(x-o.x,z-o.z))+' m')}}}
  for(let i=0;i<tags.length;i++)cls(tags[i].e,'on',i<a);for(let i=0;i<marks.length;i++)cls(marks[i].e,'on',i<b)}
const place=(e,x,y)=>sty(e,'transform',`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
function tag(i){if(!tags[i]){const e=mk('div'),n=mk('b'),b=mk('div','bar');e.append(n,b);D.tags.append(e);tags[i]={e,n,b,w:0}}return tags[i]}
function mark(i){if(!marks[i]){const e=mk('div'),n=mk('span');e.append(mk('i'),n);D.marks.append(e);marks[i]={e,n}}return marks[i]}

/* ---------- settings and keys ---------- */
const SL=[['sens',v=>v.toFixed(2)],['adsSens',v=>v.toFixed(2)],['fov',v=>v+'°'],['vol',v=>v+'%']],rows=[];let bind=null,noMenu=false;
const keyName=c=>!c?'none':({Space:'Space',ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',AltLeft:'Alt',Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',Mouse3:'Mouse 4',Mouse4:'Mouse 5',WheelUp:'Wheel up',WheelDown:'Wheel down',CapsLock:'Caps',Tab:'Tab'})[c]||c.replace(/^Key|^Digit/,'').replace('Arrow','');
function key(c,el){const b=bind;if(!b)return;bind=null;noMenu=c==='Mouse2'; // game.js passes on the next key, button or wheel turn
  if(c!=='Escape'&&!(c==='Mouse0'&&el&&el!==b.e)){const K=G.S.keys;for(const k in K)if(K[k]===c&&k!==b.k)K[k]=K[b.k];K[b.k]=c;G.save()}keys()} // a left click elsewhere means never mind
function keys(){const K=G.S.keys;for(const r of rows){const w=bind===r,n=keyName(K[r.k]);text(r.e,w?'Press a key':n);cls(r.e,'wait',w);att(r.e,'aria-label',r.n+': '+(w?'press a key':n+'. Change'))}
  hide(D.ctrlNote,!Object.values(K).some(c=>/^Control/.test(c)));for(const e of document.querySelectorAll('[data-key]'))text(e,keyName(K[e.dataset.key]))}
function fill(){const S=G.S;for(const[k,f]of SL){D['s_'+k].value=S[k];text(D['o_'+k],f(S[k]))}D.s_low.checked=S.low;text(D.cardN,G.gfx.soft?'Drawn by the processor, without a graphics card':G.gfx.card?'Drawn by: '+G.gfx.card:'');D.s_full.checked=S.full;D.s_keep.checked=!!S.keep;keys()}

function start(){if(up)return;up=true;makeSlots();recall();
  for(const[k,n]of G.ACTIONS){const e=mk('button','key'),r={k,n,e};e.onclick=()=>{if(!bind){bind=r;keys()}};D.keys.append(mk('span','',n),e);rows.push(r)}
  for(const k in MODES)D.howModes.append(mk('h3','',MODES[k].name),mk('p','',HOW[k](MODES[k])));D.howModes.append(mk('h3','','Bots'),mk('p','','Bots can fill any empty place, in every mode.'));
  D.bHost.onclick=()=>G.hostGame();D.bBot.onclick=()=>G.playBots();D.bFree.onclick=()=>G.freeRun();D.fJoin.onsubmit=e=>{e.preventDefault();if(G.joinGame(D.joinCode.value)===false)D.joinCode.focus()};
  for(const s of[D.mode,D.lobMode])for(const b of s.children)b.onclick=()=>{G.setMode(b.dataset.v);screens()};for(const s of[D.level,D.lobLevel])for(const b of s.children)b.onclick=()=>{G.setLevel(b.dataset.v);screens()};
  for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>show(b.dataset.show);for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>{show('');G.save()};
  D.copy.onclick=D.pauseCopy.onclick=copy;D.joinX.onclick=()=>G.leave();D.start.onclick=()=>G.startMatch();D.resume.onclick=()=>G.lock();D.bRe.onclick=()=>{G.rematch();if(!G.active())G.lock()};for(const b of[D.lobLeave,D.quit,D.bQuit])b.onclick=()=>G.leave();for(const b of[D.pauseLobby,D.overLobby])b.onclick=()=>G.toLobby();
  D.myName.oninput=()=>{clearTimeout(nameT);nameT=setTimeout(sendName,600)};D.myName.onchange=sendName;
  D.lobby.addEventListener('pointerdown',()=>{hold=true});for(const t of['pointerup','pointercancel','blur'])addEventListener(t,()=>{if(hold){hold=false;setTimeout(screens,0)}},true);
  addEventListener('contextmenu',e=>{if(noMenu){noMenu=false;e.preventDefault()}},true);
  for(const[k,f]of SL)D['s_'+k].oninput=e=>{G.S[k]=+e.target.value;text(D['o_'+k],f(G.S[k]));if(k==='vol')Sfx.volume(G.S.vol/100);G.save()};
  D.s_low.onchange=e=>{G.picture(e.target.checked)};D.s_full.onchange=e=>G.fullscreen(e.target.checked);D.s_keep.onchange=e=>{G.S.keep=e.target.checked;G.save()};D.reset.onclick=()=>{G.S.keys={...G.DEF.keys};G.save();fill()};
  fill();screens()}
const lockFailed=()=>text(D.pauseNote,'The browser needs a second before it can take the mouse again. Click once more.');
window.UI={start,screens,frame,say,hitMark,damage,from,feed:addFeed,status,news,tell,reset,lockFailed,key,get binding(){return!!bind}};
})();
