/* ===================== TON (alles synthetisch, keine Dateien) ===================== */
let AC=null,MASTER=null,NOISE=null;
function audioInit(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();MASTER=AC.createGain();MASTER.gain.value=SET.vol;MASTER.connect(AC.destination);
  const len=AC.sampleRate*1;NOISE=AC.createBuffer(1,len,AC.sampleRate);const d=NOISE.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1}catch(e){AC=null}}
addEventListener('pointerdown',()=>{audioInit();if(AC&&AC.state==='suspended')AC.resume()},{capture:true});
addEventListener('keydown',()=>{audioInit();if(AC&&AC.state==='suspended')AC.resume()},{capture:true});
function volAt(x,y,range){if(!ME)return 1;const d=dist(x,y,CAM.x,CAM.y);return clamp(1-d/(range||40),0,1)}
function noiseBurst(vol,dur,freq,q){if(!AC||vol<=0.01)return;const s=AC.createBufferSource();s.buffer=NOISE;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=freq||1200;f.Q.value=q||.8;
  const g=AC.createGain();const t=AC.currentTime;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);s.connect(f);f.connect(g);g.connect(MASTER);s.start(t,Math.random()*.5);s.stop(t+dur+.05)}
function tone(freq,dur,vol,type,slide){if(!AC||vol<=0.01)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type||'square';const t=AC.currentTime;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(MASTER);o.start(t);o.stop(t+dur+.02)}
const SND={
  shot(w,x,y){const v=volAt(x,y,55);if(w==='shot'){noiseBurst(.9*v,.35,700,.6);noiseBurst(.5*v,.15,2500)}else if(w==='taser'){tone(2200,.25,.15*v,'sawtooth',1800);noiseBurst(.2*v,.25,5000,3)}else{noiseBurst((w==='mp5'?.55:.7)*v,w==='mp5'?.12:.2,1100,.7);tone(160,.08,.25*v,'square',60)}},
  npcShot(x,y){const v=volAt(x,y,55);noiseBurst(.6*v,.18,900,.7)},
  hit(x,y){noiseBurst(.25*volAt(x,y,20),.06,3000,2)},
  bang(x,y){const v=volAt(x,y,60);noiseBurst(1*v,.9,400,.4);tone(90,.6,.6*v,'sine',40)},
  door(x,y,kick){const v=volAt(x,y,25);if(kick){noiseBurst(.8*v,.25,250,.5);tone(70,.2,.5*v,'square',40)}else noiseBurst(.25*v,.12,600,1)},
  reload(){tone(900,.05,.08,'square');setTimeout(()=>tone(600,.06,.08,'square'),180)},
  empty(){tone(1400,.03,.06,'square')},
  radio(){noiseBurst(.18,.25,1800,1.5);setTimeout(()=>{tone(1200,.08,.08,'sine');setTimeout(()=>tone(1600,.1,.08,'sine'),110)},200)},
  cuff(x,y){const v=volAt(x,y,20);tone(1800,.04,.12*v,'square');setTimeout(()=>tone(1500,.04,.12*v,'square'),70);setTimeout(()=>tone(2000,.05,.12*v,'square'),140)},
  yell(x,y){},
  ui(){tone(700,.05,.06,'square')},
  crash(x,y,s){const v=volAt(x,y,40)*clamp(s/10,0.2,1);noiseBurst(.7*v,.3,300,.5)},
  punch(x,y){noiseBurst(.4*volAt(x,y,20),.08,500,1)}
};
// Martinshorn (Tatü-Tata, 2 Töne) pro Fahrzeug
const SIRENS=new Map();
function sirenUpdate(id,on,x,y){if(!AC)return;let s=SIRENS.get(id);
  if(!on){if(s){try{s.o.stop()}catch(e){}SIRENS.delete(id)}return}
  if(!s){const o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();o.type='sawtooth';f.type='lowpass';f.frequency.value=1800;o.connect(f);f.connect(g);g.connect(MASTER);g.gain.value=0;o.start();s={o,g,ph:Math.random()};SIRENS.set(id,s)}
  const t=(now()/1000+s.ph)%1.3;s.o.frequency.setTargetAtTime(t<.65?440:585,AC.currentTime,.01);s.g.gain.setTargetAtTime(.07*volAt(x,y,70),AC.currentTime,.05)}
function sirenSweep(alive){for(const id of[...SIRENS.keys()])if(!alive.has(id))sirenUpdate(id,false)}
// Sprachausgabe (Funk)
function speak(txt,rate,pitch){if(!SET.tts||!window.speechSynthesis)return;try{const u=new SpeechSynthesisUtterance(txt);u.lang='de-DE';u.rate=rate||1.1;u.pitch=pitch||1;u.volume=clamp(SET.vol*1.4,0,1);
  const v=speechSynthesis.getVoices().find(v=>/^de/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
