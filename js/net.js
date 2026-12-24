/* Connections. One player hosts. Everyone else holds a single direct connection to that player, who passes messages on.
   The free PeerJS service only introduces them to each other. */
(function(){
'use strict';
const PRE='slipshot2-',AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789',SILENT=9000,FULL=16000,LIMIT=15000,now=()=>performance.now();
const NOLIB='The connection library did not load. Check your internet and reload.',NONE='No match with that code. Ask your friend for a new link.',SLOW='The matchmaking service does not answer. Try again in a moment.',
  FAR='Could not connect to that match. One of your networks may be blocking direct connections.';
let peer=null,on=null,up=null,watch=0,timer=0,wait=0,beaten=0;const links=new Set();
const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>AB[v%AB.length]).join('');
const good=d=>!!d&&typeof d==='object'&&typeof d.t==='string';
const put=(k,m)=>{if(k&&k.open)try{k.c.send(m)}catch(e){}};
const backlog=k=>k&&k.c.dataChannel?k.c.dataChannel.bufferedAmount:0;
const shut=c=>{try{c.close()}catch(e){}};
const why=e=>e.type==='peer-unavailable'?NONE
  :e.type==='browser-incompatible'?'This browser does not allow direct connections (WebRTC is off).':'Could not reach the matchmaking service ('+e.type+').';
function close(){clearInterval(watch);clearTimeout(timer);const p=peer,ls=[...links],u=up;peer=on=up=null;links.clear();wait=0;for(const k of ls){k.open=false;shut(k.c)}if(u){u.open=false;shut(u.c)}if(p)try{p.destroy()}catch(e){}}
function fail(w){const h=on;close();if(h)h.fail(w)}
// always with a name of our own: asked for one, the library opens its socket later, even if it was told to stop in the meantime
function make(name){if(!window.Peer){timer=setTimeout(()=>fail(NOLIB),0);return null}
  return new Peer(PRE+name,{config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}],sdpSemantics:'unified-plan'}})}

/* the player who made the match */
function host(h){close();on=h;const code=random(5),p=make(code);if(!p)return;peer=p;let given=false;
  timer=setTimeout(()=>{if(peer===p)fail(SLOW)},LIMIT);
  p.on('open',()=>{if(peer!==p)return;clearTimeout(timer);wait=0;if(!given){given=true;h.code(code)}});
  p.on('error',e=>{if(peer!==p||given)return;if(e.type==='unavailable-id')host(h);else fail(why(e))});
  p.on('disconnected',()=>{if(peer===p&&given)retry(p)}); // only new players need the service; the ones already here are not affected
  p.on('connection',c=>{if(peer!==p){shut(c);return}const k={c,id:-1,open:false,last:now(),ping:0,done:false};
    const start=()=>{if(k.open||k.done)return;if(peer!==p){shut(c);return}k.open=true;k.last=now();links.add(k)};
    c.on('open',start);c.on('data',d=>{start();if(!links.has(k))return;k.last=now();if(good(d))h.msg(d,k)});c.on('close',()=>gone(k));
    setTimeout(()=>{if(!k.open)shut(c)},LIMIT)}); // a guest who gives up halfway would leave his half behind for good
  watch=setInterval(()=>{for(const k of[...links])if(now()-k.last>SILENT)gone(k)},1000)}
function gone(k){k.done=true;if(!links.delete(k))return;k.open=false;shut(k.c);on.left(k)}
function retry(p){clearTimeout(timer);wait=Math.min(15000,wait*2||1000);timer=setTimeout(()=>again(p),wait)}
// an attempt can hang for minutes without an answer, so each one gets 10 seconds
function again(p){if(peer!==p||p.destroyed)return;try{p.reconnect()}catch(e){}timer=setTimeout(()=>{if(peer===p&&!p.open)p.disconnect()},10000)}
// say why, then let go: closing at once would lose the message
function refuse(k,w){put(k,{t:'no',w});k.done=true;links.delete(k);setTimeout(()=>{k.open=false;shut(k.c)},3000)}

/* everyone else */
function join(code,h,tries=0){close();on=h;const p=make('g-'+random(20));if(!p)return;peer=p;let k=null;
  timer=setTimeout(()=>{if(peer===p)fail(tries?NONE:k?FAR:SLOW)},tries?6000:LIMIT); // asked again about the same code, the service often stays silent
  p.on('open',()=>{if(peer!==p||k)return;const c=p.connect(PRE+code,{reliable:false,serialization:'json'});const q=k={c,open:false,last:now()};
    c.on('open',()=>{if(peer!==p)return;clearTimeout(timer);q.open=true;q.last=now();up=q;h.open()});
    c.on('data',d=>{if(peer!==p)return;q.last=now();if(good(d))h.msg(d)});
    c.on('close',()=>{if(peer===p)fail('The host left, or the connection dropped.')});c.on('error',()=>{if(peer===p&&!up)fail(FAR)})});
  // one bad network address among several is reported as a webrtc error, and the others can still work
  p.on('error',e=>{if(peer!==p||up||e.type==='webrtc')return;if(e.type!=='peer-unavailable'||tries>2){fail(why(e));return}
    clearTimeout(timer);timer=setTimeout(()=>{if(peer===p)join(code,h,tries+1)},900)}); // the host may be on the way back to the service after a hiccup: try a few more times
  watch=setInterval(()=>{if(peer===p&&up&&now()-up.last>SILENT)fail('The connection dropped.')},1000)}

window.Net={host,join,close,refuse,links,
  up(m){if(m.t!=='s'||backlog(up)<FULL)put(up,m)},                                             // guest to host
  to(id,m){for(const k of links)if(k.id===id)put(k,m)},                                        // host to one guest
  all(m,except){for(const k of links)if(k.id>=0&&k.id!==except&&(m.t!=='s'||backlog(k)<FULL))put(k,m)}, // host to every other guest
  get backlog(){let b=backlog(up);for(const k of links)b=Math.max(b,backlog(k));return b},
  // a hidden tab gets slow timers, and the service forgets hosts that go quiet: called as often as you like from a timer that is not slowed
  beat(){if(peer&&now()-beaten>4000){beaten=now();try{peer.socket.send({type:'HEARTBEAT'})}catch(e){}}}};
// leaving the page lets go of everybody. Back or Forward can bring the page back just as it was: the game then has to hear that it is offline
let asleep=null;
addEventListener('pagehide',()=>{const h=on;close();asleep=h});
addEventListener('pageshow',()=>{const h=asleep;asleep=null;if(h)h.fail('You left the page, so the connection was closed.')});
})();
