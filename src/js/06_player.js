/* ===================== SPIELER: Eingabe, Bewegung, Waffen, Aktionen ===================== */
const KEYS=new Set();let MOUSE={x:0,y:0,down:false,in:false};
const INPUT={mx:0,my:0,aim:null,fire:false,touch:false,act:false,kick:false,aimIdle:true};
const PR=.2; // Radius Person (0,4 m)
function typing(){const a=document.activeElement;return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT')}
addEventListener('keydown',e=>{if(typing()){if(e.key==='Escape')a_blur();return}const k=e.key.toLowerCase();if(k==='tab'){e.preventDefault()}
  if(!KEYS.has(k))onKeyPress(k,e);KEYS.add(k);if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault()});
addEventListener('keyup',e=>{KEYS.delete(e.key.toLowerCase())});
addEventListener('blur',()=>{KEYS.clear();MOUSE.down=false});
function a_blur(){document.activeElement&&document.activeElement.blur()}
function onKeyPress(k,e){if(!GAME_ON||UI.modal()){if(k==='escape')UI.closeAll();else if(k==='m'&&MAPVW.open)closeMap();return}
  if(k==='f')yell();else if(k==='q')kickDoor();else if(k==='g')throwFlash();else if(k==='r')reload();else if(k==='h')toggleSiren();
  else if(k>='1'&&k<='7'){const w=P.slots[+k-1];if(w)switchW(w)}else if(k==='t'||k==='enter'){e.preventDefault();UI.chatOpen()}else if(k==='m')UI.toggleMap();else if(k==='j')heliRequest();else if(k==='l')UI.cur==='leit'?UI.closeAll():UI.open('leit');
  else if(k==='c'){P.sneak=!P.sneak;toast(P.sneak?'Schleichen an (leise, genauer)':'Schleichen aus',1200)}
  else if(k==='+'||k==='='){CAM.zm=clamp(CAM.zm*1.15,.45,3)}else if(k==='-'){CAM.zm=clamp(CAM.zm/1.15,.45,3)}
  else if(k==='escape')UI.closeAll();else if(k==='tab')UI.toggleScore(true)}
addEventListener('keyup',e=>{if(e.key==='Tab')UI.toggleScore(false)});
function isDown(...ks){return ks.some(k=>KEYS.has(k))}

function switchW(w){if(P.w===w||P.relT>0)return;P.w=w;P.cool=.25;SND.ui()}
function reload(){const w=WEAP[P.w],a=P.ammo[P.w];if(!w.mag||!a||P.relT>0||a[0]>=w.mag||a[1]<=0)return;P.relT=w.rel;SND.reload()}
function finishReload(){const w=WEAP[P.w],a=P.ammo[P.w];const need=w.mag-a[0],take=Math.min(need,a[1]);a[0]+=take;a[1]-=take}
function aimWorld(){if(INPUT.aim!=null)return INPUT.aim;const w=screenToWorld(MOUSE.x,MOUSE.y);return Math.atan2(w.y-P.y,w.x-P.x)}

function updatePlayer(dt){
  P.cool=Math.max(0,P.cool-dt);P.yellT=Math.max(0,P.yellT-dt);P.kickT=Math.max(0,P.kickT-dt);P.flashT=Math.max(0,P.flashT-dt);P.hurtT=Math.max(0,P.hurtT-dt);
  if(P.relT>0){P.relT-=dt;if(P.relT<=0){P.relT=0;finishReload()}}
  if(P.st==='down'){P.downT+=dt;P.act=null;if(P.downT>45)respawn();return}
  const c=myCar();
  if(c){if(amDriver())drive(c,dt);P.x=c.x;P.y=c.y;P.a=c.a;handleAct(dt);return}
  // Hechtsprung (Tackle): Sprint + Fäuste
  if(P.tkl){tackleTick(dt);return}
  // Bewegung
  let mx=INPUT.mx,my=INPUT.my;if(!INPUT.touch){mx=(isDown('d','arrowright')?1:0)-(isDown('a','arrowleft')?1:0);my=(isDown('s','arrowdown')?1:0)-(isDown('w','arrowup')?1:0)}
  const l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
  // 1 Kachel ≈ 2 m. Gehen 1,4 m/s · Laufen 3,4 m/s · Sprint 6,4 m/s (Ausdauer)
  const wantSprint=INPUT.touch?(l>.95&&!INPUT.fire&&INPUT.aimIdle):isDown('shift');
  P.walk=!!P.sneak&&!wantSprint;P.sprint=wantSprint&&l>.1&&P.stam>.05&&!P.act&&!fireHeld;
  P.stam=clamp(P.stam+(P.sprint?-.11:(P.moving?.06:.12))*dt,0,1);
  const sp=(P.sprint?3.2:P.walk?.7:1.7)*P.spdMul*(P.act?.4:1);
  const tvx=mx*sp,tvy=my*sp;const acc=(l>.1?(P.sprint?5:7):9)*dt;
  const dvx=tvx-P.vx,dvy=tvy-P.vy,dl=Math.hypot(dvx,dvy);if(dl<=acc){P.vx=tvx;P.vy=tvy}else{P.vx+=dvx/dl*acc;P.vy+=dvy/dl*acc}
  const ox=P.x,oy=P.y;P.x+=P.vx*dt;P.y+=P.vy*dt;P.moving=Math.hypot(P.vx,P.vy)>.25;
  // gegen Personen und Autos
  for(const n of NPCS.values()){if(n.st==='gone'||Math.abs(n.x-P.x)>1||Math.abs(n.y-P.y)>1)continue;const d=dist(P.x,P.y,n.x,n.y);if(d<PR*2&&d>0.001){const o=(PR*2-d);P.x+=(P.x-n.x)/d*o*.5;P.y+=(P.y-n.y)/d*o*.5}}
  for(const car of CARS.values())if(car.k!=='heli'&&Math.abs(car.x-P.x)<2&&Math.abs(car.y-P.y)<2)pushOutOfCar(P,car,PR);
  collideCircle(P,PR);P.x=clamp(P.x,.5,MW-.5);P.y=clamp(P.y,.5,MH-.5);if(dt>0){P.vx=(P.x-ox)/dt;P.vy=(P.y-oy)/dt}
  P.a=aimWorld();
  // Schießen
  const W=WEAP[P.w];const fire=INPUT.touch?INPUT.fire:MOUSE.down;
  if(fire&&!fireHeld&&!UI.modal()&&P.w==='fist'&&Math.hypot(P.vx,P.vy)>2.3&&P.stam>.12&&(INPUT.touch||isDown('shift'))){startTackle();return}
  if(fire&&!fireHeld&&!UI.modal()&&W.tool==='talk'){const n=talkTarget();if(n)openTalk(n);else toast('Niemand in der Nähe zum Ansprechen',1200)}
  if(fire&&P.cool<=0&&!UI.modal()&&W.melee&&!P.sprint){P.cool=W.rof;meleeHit(P.w)}
  if(fire&&P.cool<=0&&P.relT<=0&&!UI.modal()&&!P.sprint&&W.mag){const a=P.ammo[P.w];
    if(a[0]<=0){if(!fireHeld||W.auto){SND.empty();P.cool=.3}if(a[1]>0)reload()}
    else if(W.auto||!fireHeld){a[0]--;P.cool=W.rof;shoot()}}
  fireHeld=fire;
  handleAct(dt);
}
let fireHeld=false;
function respawn(){const st=myStation();const s=freeSpot(st.spawn.x,st.spawn.y);P.x=s.x;P.y=s.y;P.car=null;equip();P.downT=0;MYSTATS.down++;pushPres();addRadio('Du bist zurück auf der Wache (neu ausgerüstet).','sys')}
function pushOutOfCar(o,car,r){const ca=Math.cos(car.a),sa=Math.sin(car.a);const dx=o.x-car.x,dy=o.y-car.y;const lx=dx*ca+dy*sa,ly=-dx*sa+dy*ca;const hl=1.1+r,hw=.53+r;
  if(Math.abs(lx)<hl&&Math.abs(ly)<hw){const px=hl-Math.abs(lx),py=hw-Math.abs(ly);let nlx=lx,nly=ly;if(px<py)nlx=Math.sign(lx||1)*hl;else nly=Math.sign(ly||1)*hw;o.x=car.x+nlx*ca-nly*sa;o.y=car.y+nlx*sa+nly*ca;return true}return false}

/* ---- Schuss (Hitscan) ---- */
function shoot(){const W=WEAP[P.w];MYSTATS.shots++;const L=[];
  const mx=P.x+Math.cos(P.a)*.45,my=P.y+Math.sin(P.a)*.45;
  for(let k=0;k<W.pel;k++){const spr=W.spr*(P.moving?1.4+Math.hypot(P.vx,P.vy)*.25:1)*(P.walk?.6:1);const a=P.a+(Math.random()-.5)*2*spr;const dx=Math.cos(a),dy=Math.sin(a);
    const wall=raycast(P.x,P.y,dx,dy,W.rng,1);let best=wall.d,hit=null;
    for(const n of NPCS.values()){if(n.st==='gone')continue;const t=rayCircle(P.x,P.y,dx,dy,n.x,n.y,.24);if(t!=null&&t<best){best=t;hit=['n',n.id]}}
    if(M&&M.cfg&&M.cfg.ff)for(const p of PEERS.values()){if(!p.seen||p.car||p.st==='down')continue;const t=rayCircle(P.x,P.y,dx,dy,p.dx,p.dy,.24);if(t!=null&&t<best){best=t;hit=['p',p.id]}}
    for(const c of CARS.values()){if(c.k==='heli'||P.car&&P.car.id===c.id)continue;const t=rayBox(P.x,P.y,dx,dy,c);if(t!=null&&t<best){best=t;hit=['c',c.id]}}
    const ex=P.x+dx*best,ey=P.y+dy*best;let dmg=W.dmg;if(P.w!=='taser'&&best>W.rng*.6)dmg*=.75;
    L.push([Math.round(ex*100),Math.round(ey*100),hit?hit[0]:'',hit?hit[1]:'',Math.round(dmg)])}
  ev({t:'sh',w:P.w,x:Math.round(mx*100),y:Math.round(my*100),L});CAM.shake=Math.max(CAM.shake,P.w==='shot'?.25:.1)}
function rayCircle(ox,oy,dx,dy,cx,cy,r){const fx=ox-cx,fy=oy-cy;const b=fx*dx+fy*dy,c=fx*fx+fy*fy-r*r;const h=b*b-c;if(h<0)return null;const t=-b-Math.sqrt(h);return t>0?t:null}
function rayBox(ox,oy,dx,dy,c){const ca=Math.cos(c.a),sa=Math.sin(c.a);const lx=(ox-c.x)*ca+(oy-c.y)*sa,ly=-(ox-c.x)*sa+(oy-c.y)*ca;const ldx=dx*ca+dy*sa,ldy=-dx*sa+dy*ca;
  let t0=-1e9,t1=1e9;for(const[o,d,h]of[[lx,ldx,1.1],[ly,ldy,.53]]){if(Math.abs(d)<1e-9){if(Math.abs(o)>h)return null;continue}let a=(-h-o)/d,b=(h-o)/d;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null}return t0>0?t0:null}
// Schaden am eigenen Polizisten
function hurtMe(dmg,from){if(P.st==='down')return;if(P.car)dmg*=.4;const ab=Math.min(P.arm,dmg*.6);P.arm-=ab;P.hp-=dmg-ab;P.hurtT=.4;CAM.shake=Math.max(CAM.shake,.3);
  if(P.hp<=0){P.hp=0;P.st='down';P.downT=0;P.car=null;addRadio('Du bist verwundet! Ein Kollege muss dich versorgen (E halten).','bad');ev({t:'dn'})}}

/* ---- Rufen, Türen, Blendgranate, Sirene ---- */
const YELLS=['Polizei! Hände hoch!','Polizei! Auf den Boden!','Waffe fallen lassen!','Hände hoch! Sofort!','Keine Bewegung! Polizei!'];
function yell(){if(P.st==='down'||P.yellT>0)return;P.yellT=1.4;const t=pick(YELLS);ev({t:'yl',x:Math.round(P.x*100),y:Math.round(P.y*100),a:Math.round(P.a*100),m:t});if(SET.yellTts)speak(t,1.35,.8)}
function doorInFront(){if(P.car)return null;let best=null,bd=1.6;doorsNear(P.x,P.y,1.6,d=>{const dd=dist(P.x,P.y,d.x,d.y);const fa=Math.abs(angDiff(P.a,Math.atan2(d.y-P.y,d.x-P.x)));const sc=dd+(fa>1.6?.6:0);if(dd<1.3&&sc<bd){bd=sc;best=d}});return best}
function doorBlocked(d){const cx=d.x,cy=d.y;if(dist(P.x,P.y,cx,cy)<.45)return true;for(const n of NPCS.values())if(dist(n.x,n.y,cx,cy)<.45)return true;for(const p of PEERS.values())if(!p.car&&dist(p.dx,p.dy,cx,cy)<.45)return true;return false}
function toggleDoor(d){if(d.broken)return;if(d.locked&&!d.open){toast('Verschlossen – mit Q eintreten');SND.door(d.x,d.y,false);return}
  if(d.open&&doorBlocked(d)){toast('Tür blockiert');return}d.open=!d.open;DOORLOCAL.set(d.i,now());pathDoorOpen();SND.door(d.x,d.y,false);toHost({t:'dr',i:d.i,op:d.open?'o':'c'})}
function kickDoor(){if(P.st==='down'||P.kickT>0)return;const d=doorInFront();if(!d||d.open||d.broken){return}P.kickT=.9;SND.door(d.x,d.y,true);CAM.shake=.2;toHost({t:'dr',i:d.i,op:'k'})}
function throwFlash(){if(P.st==='down'||P.car||P.flash<=0||P.cool>0)return;P.flash--;P.cool=.6;const w=aimWorld();const dx=Math.cos(w),dy=Math.sin(w);
  let target=6.5;if(MOUSE.in&&!INPUT.touch){const m=screenToWorld(MOUSE.x,MOUSE.y);target=clamp(dist(P.x,P.y,m.x,m.y),1.5,8)}
  const r=raycast(P.x,P.y,dx,dy,target,1);const d=Math.max(.5,r.d-.4);
  ev({t:'gr',x:Math.round(P.x*100),y:Math.round(P.y*100),x2:Math.round((P.x+dx*d)*100),y2:Math.round((P.y+dy*d)*100)})}
function toggleSiren(){const c=myCar();if(c&&amDriver()){c.sir=!c.sir;SND.ui()}}

/* ---- Interaktion (E) ---- */
function interactTarget(){
  if(P.st==='down')return null;
  const c=myCar();if(c&&c.k==='heli')return heliCanExit()?{k:'exit',label:HELI.st==='hover'?'Abseilen':'Aussteigen'}:{k:'none',label:'Im Flug – Ziel auf der Karte [M] wählen'};
  if(c)return{k:'exit',label:amDriver()?'Aussteigen   [H] Martinshorn':'Aussteigen'};
  for(const p of PEERS.values())if(p.st==='down'&&!p.car&&dist(P.x,P.y,p.dx,p.dy)<1.3)return{k:'revive',id:p.id,hold:2.5,label:`${p.name} versorgen (halten)`};
  let bn=null,bd=1.1;for(const n of NPCS.values()){if(Math.abs(n.x-P.x)>1.5||Math.abs(n.y-P.y)>1.5)continue;const d=dist(P.x,P.y,n.x,n.y);if(d>=bd)continue;const a=npcAction(n);if(a){bd=d;bn={k:'npc',id:n.id,hold:a.hold,label:a.label}}}if(bn)return bn;
  const d=doorInFront();if(d&&!d.broken)return{k:'door',d,label:d.open?'Tür schließen':d.locked?'Tür verschlossen – [Q] eintreten':'Tür öffnen'};
  for(const o of OBJS)if(dist(P.x,P.y,o.x,o.y)<o.r)return{k:'obj',o,label:o.label};
  {const n=talkTarget(1.4);if(n)return{k:'talk',n,label:'Ansprechen'}}
  {const h=heliCar();if(h&&(HELI.st==='ground'||HELI.st==='base')&&HELI.alt<.2&&dist(P.x,P.y,h.x,h.y)<3.4){const occ=carOccupants('th');const free=[1,2,3,4,5,6].find(s=>!occ[s]);return free==null?{k:'none',label:'Hubschrauber voll'}:{k:'enter',car:h,seat:free,label:'In den Hubschrauber einsteigen'}}}
  let bc=null,bcd=2.1;for(const car of CARS.values()){if(car.k!=='pol')continue;const dd=dist(P.x,P.y,car.x,car.y);if(dd<bcd){bcd=dd;bc=car}}
  if(bc){const occ=carOccupants(bc.id);const free=[0,1,2,3].find(s=>!occ[s]);if(free==null)return{k:'none',label:'Wagen voll'};return{k:'enter',car:bc,seat:free,label:free===0?'Einsteigen (Fahrer)':'Einsteigen (Beifahrer)'}}
  return null}
function npcAction(n){if(n.st==='cuffed'||n.st==='dead'||n.st==='gone'||n.k==='amb')return null;
  if(n.k==='sus'){if(n.st==='surr'||n.st==='stun'||n.st==='down')return{hold:1.1,label:'Festnehmen (Handschellen)'};return null}
  if(n.k==='hos')return n.st==='hostage'?{hold:1,label:'Geisel befreien'}:null;
  if(n.k==='civ'){if(n.st==='secured')return null;return{hold:.8,label:'Person sichern'}}return null}
let actHeldPrev=false;
function handleAct(dt){const held=isDown('e')||INPUT.act||(P.w==='cuffs'&&(INPUT.touch?INPUT.fire:MOUSE.down)&&!UI.modal());const tgt=interactTarget();P.prompt=tgt;
  if(held&&!actHeldPrev&&tgt&&!tgt.hold)doInteract(tgt);
  if(held&&tgt&&tgt.hold){if(!P.act||P.act.key!==tgt.k+tgt.id)P.act={key:tgt.k+tgt.id,t:0,need:tgt.hold,tgt};P.act.t+=dt;if(P.act.t>=P.act.need){doInteract(tgt);P.act=null}}
  else P.act=null;actHeldPrev=held}
function doInteract(t){
  if(t.k==='exit'&&inHeli()){heliExit(HELI.st==='hover');return}
  if(t.k==='exit'){const c=myCar();if(Math.abs(c.v)>1.5){toast('Erst anhalten');return}const side=[[0,-1.25],[0,1.25],[-1.9,0],[1.9,0]];const ca=Math.cos(c.a),sa=Math.sin(c.a);
    for(const[lx,ly]of side){const x=c.x+lx*ca-ly*sa,y=c.y+lx*sa+ly*ca;if(!circleHits(x,y,PR)){if(amDriver()){ev({t:'cp',id:c.id,x:Math.round(c.x*100),y:Math.round(c.y*100),a:Math.round(c.a*100),s:c.sir?1:0});c.v=0}P.car=null;P.x=x;P.y=y;P.vx=P.vy=0;return}}toast('Kein Platz zum Aussteigen');return}
  if(t.k==='enter'){P.car={id:t.car.id,seat:t.seat};if(t.seat===0){const c=t.car;c.tx=c.x;c.ty=c.y;c.ta=c.a;c.v=0;c.vx=c.vy=0;c.steer=0}SND.door(P.x,P.y,false);return}
  if(t.k==='door'){toggleDoor(t.d);return}
  if(t.k==='obj'){if(t.o.k==='armory')UI.open('armory');else UI.open('shift');return}
  if(t.k==='revive'){ev({t:'rv',p:t.id});return}
  if(t.k==='npc'){toHost({t:'cf',n:t.id});return}
  if(t.k==='talk'){openTalk(t.n);return}
}

/* ---- Fahren ---- */
const CARL=1.1,CARW=.53;
// Fahrphysik (Einspurmodell, 1 Kachel ≈ 2 m): Beschleunigung ~4 m/s², Bremsen ~8,5 m/s², Haftgrenze ~0,85 g
// Wendekreis ≈ 11 m (Radius ≈ 5,5 m bei 2,7 m Radstand → max. Lenkeinschlag ≈ 28°)
const CAR={eng:2.1,vmax:27,brk:4.3,roll:.08,drag:.0009,ebrk:.35,rev:1.1,vrev:2.6,grip:4.2,wb:1.35,maxSt:.49};
function drive(c,dt){
  let th=0,st=0;if(INPUT.touch){th=-INPUT.my;st=INPUT.mx;if(Math.abs(th)<.2)th=0;if(Math.abs(st)<.12)st=0}else{th=(isDown('w','arrowup')?1:0)-(isDown('s','arrowdown')?1:0);st=(isDown('d','arrowright')?1:0)-(isDown('a','arrowleft')?1:0)}
  const hb=isDown(' ');if(c.vx==null){c.vx=Math.cos(c.a)*c.v;c.vy=Math.sin(c.a)*c.v}
  const steps=Math.max(1,Math.ceil(Math.hypot(c.vx,c.vy)*dt/.2));const h=dt/steps;
  for(let s=0;s<steps;s++){
    const fx=Math.cos(c.a),fy=Math.sin(c.a);let vf=c.vx*fx+c.vy*fy,vl=-c.vx*fy+c.vy*fx;
    // Längs: Gas, Bremse, Rückwärts, Rollwiderstand, Luft, Motorbremse
    let a=0;const sg=Math.sign(vf);
    if(th>0){if(vf<-.3)a=CAR.brk*th;else a=CAR.eng*th*Math.max(0,1-vf/CAR.vmax)}
    else if(th<0){if(vf>.3)a=-CAR.brk*(-th);else if(vf>-CAR.vrev)a=-CAR.rev*(-th)}
    let res=CAR.roll+CAR.drag*vf*vf+(th===0?CAR.ebrk:0)+(hb?2.6:0);
    if(Math.abs(vf)>.01){const nv=vf-sg*res*h;vf=Math.sign(nv)!==sg?0:nv}vf+=a*h;
    // Lenkung: Lenkrad dreht mit endlicher Geschwindigkeit, bei Tempo weniger Einschlag
    const tgt=st*CAR.maxSt/(1+Math.abs(vf)/12);c.steer+=clamp(tgt-c.steer,-1.6*h,1.6*h);
    let w=vf*Math.tan(c.steer)/CAR.wb;const grip=CAR.grip*(hb?.45:1);
    if(Math.abs(vf*w)>grip)w=Math.sign(w)*grip/Math.max(.1,Math.abs(vf));   // Untersteuern an der Haftgrenze
    // Quer: Reifen bauen Seitenschlupf ab, mit Handbremse kaum (Drift)
    vl-=Math.sign(vl)*Math.min(Math.abs(vl),grip*h*(hb?.5:1.6));
    const na=c.a+w*h,nfx=Math.cos(na),nfy=Math.sin(na);
    const nvx=nfx*vf-nfy*vl,nvy=nfy*vf+nfx*vl;
    const nx=c.x+nvx*h,ny=c.y+nvy*h;
    if(carHitsWorld(nx,ny,na)){const spd=Math.hypot(nvx,nvy);
      if(!carHitsWorld(nx,c.y,c.a)){c.x=nx;c.vx=nvx;c.vy=-nvy*.2}else if(!carHitsWorld(c.x,ny,c.a)){c.y=ny;c.vy=nvy;c.vx=-nvx*.2}else{c.vx=-nvx*.2;c.vy=-nvy*.2}
      if(spd>2.5){SND.crash(c.x,c.y,spd*1.4);CAM.shake=Math.min(.6,spd*.05)}break}
    c.x=nx;c.y=ny;c.a=na;c.vx=nvx;c.vy=nvy}
  c.v=c.vx*Math.cos(c.a)+c.vy*Math.sin(c.a);c.tx=c.x;c.ty=c.y;c.ta=c.a;c.lastT=now();
  // andere Fahrzeuge
  for(const o of CARS.values()){if(o===c||o.k==='heli')continue;const d=dist(c.x,c.y,o.x,o.y);if(d>3)continue;
    const hit=carCarOverlap(c,o);if(hit){c.x+=hit.nx*hit.d;c.y+=hit.ny*hit.d;c.vx*=.6;c.vy*=.6;const rel=Math.abs(c.v-(o.v||0)*Math.cos(o.a-c.a));if(rel>3)SND.crash(c.x,c.y,rel);
      if(o.k==='civ'&&rel>4&&now()-(c.crT||0)>4000){c.crT=now();toHost({t:'crash',x:Math.round(c.x*100),y:Math.round(c.y*100),v:Math.round(rel)})}
      if(o.k==='sus'&&now()-(c.ramT||0)>500){c.ramT=now();toHost({t:'rm',c:o.id,d:Math.round(clamp(rel*3,4,40))})}c.v*=.55}}
  // Personen anfahren
  if(Math.abs(c.v)>1.5)for(const n of NPCS.values()){if(Math.abs(n.x-c.x)>3||Math.abs(n.y-c.y)>3)continue;if(n.st==='gone'||n.st==='dead')continue;if(!pointInCar(n.x,n.y,c,.3))continue;if(now()-(n.roT||0)<1200)continue;n.roT=now();toHost({t:'ro',n:n.id,v:Math.round(Math.abs(c.v))});c.v*=.7}
}
function pointInCar(x,y,c,m){const ca=Math.cos(c.a),sa=Math.sin(c.a);const dx=x-c.x,dy=y-c.y;const lx=dx*ca+dy*sa,ly=-dx*sa+dy*ca;return Math.abs(lx)<CARL+(m||0)&&Math.abs(ly)<CARW+(m||0)}
function carCarOverlap(c,o){const pc=[[c.x+Math.cos(c.a)*.55,c.y+Math.sin(c.a)*.55],[c.x-Math.cos(c.a)*.55,c.y-Math.sin(c.a)*.55]];const po=[[o.x+Math.cos(o.a)*.55,o.y+Math.sin(o.a)*.55],[o.x-Math.cos(o.a)*.55,o.y-Math.sin(o.a)*.55]];
  let best=null;for(const a of pc)for(const b of po){const d=dist(a[0],a[1],b[0],b[1]);if(d<1.1&&d>0.001){const pen=1.1-d;if(!best||pen>best.d)best={d:pen,nx:(a[0]-b[0])/d,ny:(a[1]-b[1])/d}}}return best}

/* ---- fliegender Tackle ---- */
function startTackle(){const sp=Math.hypot(P.vx,P.vy);const a=Math.atan2(P.vy,P.vx);P.tkl={a,t:0,v:Math.max(4.6,sp*1.45),hit:false,land:false};P.stam=Math.max(0,P.stam-.3);SND.punch(P.x,P.y);
  ev({t:'tkl',x:Math.round(P.x*100),y:Math.round(P.y*100),a:Math.round(a*100),n:''})}
function tackleTick(dt){const T=P.tkl;T.t+=dt;P.a=T.a;
  // Flugphase 0,35 s, dann Rutschen und Aufstehen
  if(T.t<.35){const ox=P.x,oy=P.y;P.x+=Math.cos(T.a)*T.v*dt;P.y+=Math.sin(T.a)*T.v*dt;
    if(!T.hit)for(const n of NPCS.values()){if(n.st==='dead'||n.st==='gone'||Math.abs(n.x-P.x)>1.2||Math.abs(n.y-P.y)>1.2)continue;if(dist(n.x,n.y,P.x,P.y)<.62){T.hit=true;T.v*=.25;CAM.shake=.35;SND.punch(P.x,P.y);
      ev({t:'tkl',x:Math.round(P.x*100),y:Math.round(P.y*100),a:Math.round(T.a*100),n:n.id});break}}
    for(const car of CARS.values())if(car.k!=='heli'&&Math.abs(car.x-P.x)<2&&Math.abs(car.y-P.y)<2)pushOutOfCar(P,car,PR);
    const bx=P.x,by=P.y;collideCircle(P,PR);if(Math.hypot(P.x-bx,P.y-by)>.01){T.v*=.2;if(!T.hit)CAM.shake=.25}
    P.vx=(P.x-ox)/dt;P.vy=(P.y-oy)/dt}
  else if(T.t<.35+.75){if(!T.land){T.land=true;addFx({k:'dust',x:P.x,y:P.y,dur:400})}const f=Math.max(0,1-(T.t-.35)*4);P.x+=Math.cos(T.a)*T.v*.35*f*dt;P.y+=Math.sin(T.a)*T.v*.35*f*dt;collideCircle(P,PR);P.vx=P.vy=0}
  else{P.tkl=null;P.cool=.4}
  P.x=clamp(P.x,.5,MW-.5);P.y=clamp(P.y,.5,MH-.5)}
