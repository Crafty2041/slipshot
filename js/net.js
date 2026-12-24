/* Two browsers talk directly to each other. The free PeerJS service only introduces them. */
(function(){
'use strict';
const PRE='slipshot-1v1-',AB='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let peer=null,conn=null,onMsg=null,onState=null,open=false,last=0,watch=0;
const code=()=>{const a=crypto.getRandomValues(new Uint8Array(5));return Array.from(a,v=>AB[v%AB.length]).join('')};
function close(){clearInterval(watch);open=false;const p=peer,c=conn;peer=conn=null;try{c&&c.close()}catch(e){}try{p&&p.destroy()}catch(e){}}
function wire(c){conn=c;
  c.on('open',()=>{if(conn!==c)return;open=true;last=performance.now();onState('open');watch=setInterval(()=>{if(performance.now()-last>9000)lost('The connection dropped.')},1000)});
  c.on('data',d=>{if(conn!==c)return;last=performance.now();if(d&&typeof d==='object'&&typeof d.t==='string')onMsg(d)});
  c.on('close',()=>{if(conn===c)lost('The other player left.')});c.on('error',()=>{if(conn===c)lost('The connection failed.')})}
function lost(why){close();onState('lost',why)}
function make(id){if(!window.Peer){onState('lost','The connection library did not load. Check your internet and reload.');return null}
  const o={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}],sdpSemantics:'unified-plan'}},p=id?new Peer(id,o):new Peer(o);p.on('error',e=>{if(peer!==p)return;
    if(e.type==='peer-unavailable')lost('No match found with that code.');else if(e.type==='unavailable-id')onState('retry');
    else if(open)return;else lost('Could not reach the matchmaking service ('+e.type+').')});
  p.on('disconnected',()=>{if(peer===p&&!p.destroyed&&!open)try{p.reconnect()}catch(e){}});return p}
window.Net={
  host(h){close();onMsg=h.msg;onState=(s,w)=>{if(s==='retry'){Net.host(h);return}h.state(s,w)};const c=code();peer=make(PRE+c);if(!peer)return null;
    peer.on('open',()=>onState('waiting',c));peer.on('connection',k=>{if(conn){k.on('open',()=>k.close());return}wire(k)});return c},
  join(c,h){close();onMsg=h.msg;onState=h.state;peer=make();if(!peer)return;const p=peer;
    peer.on('open',()=>{if(peer===p&&!conn)wire(p.connect(PRE+c.toUpperCase().trim(),{reliable:false,serialization:'json'}))});
    setTimeout(()=>{if(peer===p&&!open)lost('Could not connect to that match. One of your networks may be blocking direct connections.')},15000)},
  send(m){if(open&&conn)try{conn.send(m)}catch(e){}},
  get backlog(){return conn&&conn.dataChannel?conn.dataChannel.bufferedAmount:0},
  get open(){return open},close};
addEventListener('pagehide',close);
})();
