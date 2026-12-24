/* All sound is made in code: no files to load. */
(function(){
'use strict';
let ac=null,out,nb,vol=.6,slideN=null,windN=null;
function start(){if(ac){if(ac.state==='suspended')ac.resume();return}
  try{ac=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})}catch(e){return}
  const c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;out=ac.createGain();out.gain.value=vol;out.connect(c);c.connect(ac.destination);
  nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  slideN=loop('bandpass',650,.9);windN=loop('bandpass',420,.5)}
function loop(t,f,q){const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;s.loop=true;fl.type=t;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(out);s.start();return{g:g.gain,f:fl.frequency}}
const ear={x:0,y:0,z:0,yaw:0};
function dest(at){if(!at)return out;const dx=at.x-ear.x,dy=at.y-ear.y,dz=at.z-ear.z,d=Math.hypot(dx,dy,dz),g=ac.createGain(),p=ac.createStereoPanner(),l=ac.createBiquadFilter();
  const r=d>.5?(dx*Math.cos(ear.yaw)-dz*Math.sin(ear.yaw))/d:0;p.pan.value=Math.max(-1,Math.min(1,r*.85));g.gain.value=1/(1+d*.09);l.type='lowpass';l.frequency.value=Math.max(1200,16000-d*330);l.connect(p);p.connect(g);g.connect(out);return l}
function noise(o,type,f0,f1,q,dur,gain,delay){const t=ac.currentTime+(delay||0),s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=nb;f.type=type;f.Q.value=q;
  f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(o);s.start(t,Math.random()*1.5,dur+.02)}
function tone(o,type,f0,f1,dur,gain,delay){const t=ac.currentTime+(delay||0),s=ac.createOscillator(),g=ac.createGain();s.type=type;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(g);g.connect(o);s.start(t);s.stop(t+dur+.02)}
const S={
  rifle(o){noise(o,'lowpass',5200,500,.6,.13,.55);tone(o,'triangle',210,55,.11,.55);noise(o,'highpass',3000,5000,.5,.035,.35)},
  smg(o){noise(o,'lowpass',6500,900,.6,.08,.42);tone(o,'triangle',290,90,.07,.4);noise(o,'highpass',4200,6000,.5,.025,.3)},
  shotgun(o){noise(o,'lowpass',3600,160,.6,.3,.95);tone(o,'triangle',150,34,.24,.9);noise(o,'bandpass',1800,2600,3,.05,.35,.3);noise(o,'bandpass',2400,1600,3,.05,.35,.42)},
  cannon(o){noise(o,'lowpass',4600,220,.7,.24,.8);tone(o,'sawtooth',180,40,.16,.42);tone(o,'triangle',110,36,.22,.6)},
  hit(o){tone(o,'square',1650,1250,.035,.13)},head(o){tone(o,'square',2300,1900,.05,.17);tone(o,'sine',3200,3000,.09,.13,.01)},
  kill(o){tone(o,'triangle',660,660,.09,.32);tone(o,'triangle',990,990,.09,.32,.08);tone(o,'triangle',1320,1320,.22,.34,.16)},
  hurt(o){noise(o,'lowpass',900,140,1,.13,.6);tone(o,'sine',140,60,.13,.5)},dead(o){tone(o,'sawtooth',300,60,.5,.3);noise(o,'lowpass',1200,100,1,.4,.5)},
  step(o){noise(o,'lowpass',620,160,1,.06,.26)},land(o){noise(o,'lowpass',420,90,1,.12,.5);tone(o,'sine',95,45,.1,.4)},jump(o){noise(o,'bandpass',500,1100,1,.09,.2)},
  slide(o){noise(o,'bandpass',1400,500,.8,.22,.35)},mantle(o){noise(o,'bandpass',700,300,1,.13,.35);noise(o,'lowpass',500,200,1,.08,.3,.1)},
  dash(o){noise(o,'bandpass',500,3200,1.2,.2,.6);tone(o,'sine',180,520,.16,.2)},pad(o){tone(o,'sine',160,900,.32,.4);noise(o,'bandpass',400,2600,1,.3,.35)},
  hook(o){noise(o,'bandpass',3000,1200,3,.12,.5);tone(o,'square',900,300,.07,.12)},hookmiss(o){tone(o,'square',220,160,.08,.12)},unhook(o){tone(o,'square',500,800,.05,.08)},
  boom(o){noise(o,'lowpass',2200,50,.6,.75,1.3);tone(o,'sine',120,28,.55,1.1);noise(o,'highpass',2000,900,.5,.12,.4)},throw(o){noise(o,'bandpass',500,1500,1,.12,.3)},
  smash(o){noise(o,'lowpass',2600,300,.8,.28,.7);for(let i=0;i<5;i++)noise(o,'bandpass',900+Math.random()*2200,500,4,.07,.4,.04+Math.random()*.25)},tick(o){noise(o,'bandpass',2600,900,2,.04,.25)},
  dry(o){tone(o,'square',900,600,.03,.1)},reload(o){noise(o,'bandpass',1800,900,3,.05,.4);noise(o,'bandpass',2600,1500,3,.05,.4,.16)},reloaded(o){noise(o,'bandpass',1500,2600,3,.05,.45);noise(o,'lowpass',900,300,1,.05,.3)},swap(o){noise(o,'bandpass',1200,2000,2,.07,.25)},
  beep(o){tone(o,'triangle',520,520,.12,.35)},go(o){tone(o,'triangle',1040,1040,.35,.4)},win(o){[523,659,784,1047].forEach((f,i)=>tone(o,'triangle',f,f,.28,.32,i*.11))},lose(o){[392,349,294].forEach((f,i)=>tone(o,'triangle',f,f*.98,.34,.3,i*.17))},ready(o){tone(o,'sine',700,900,.08,.15)}};
window.Sfx={start,ear,play(n,at){if(ac&&S[n]&&vol>0)try{S[n](dest(at))}catch(e){}},
  volume(v){vol=v;if(out)out.gain.value=v},
  motion(sl,sp){if(!ac)return;const t=ac.currentTime;slideN.g.setTargetAtTime(sl?.2:0,t,.04);slideN.f.setTargetAtTime(400+sp*45,t,.05);windN.g.setTargetAtTime(Math.max(0,sp-9)*.012,t,.08);windN.f.setTargetAtTime(250+sp*32,t,.08)}};
})();
