/* ===================== SEK-DIENSTSTELLE & TRANSPORTHUBSCHRAUBER =====================
   Das SEK ist eine eigene Dienststelle mit Waffenkammer, Fahrzeugen und Hubschrauber-Landeplatz.
   Der Hubschrauber („Edelweiß 1“) fliegt Spieler zu einem frei gewählten Absetzpunkt (Karte) und
   holt auf Anforderung [J] Spieler überall in der Stadt ab. Der Host simuliert ihn. */
let SEKST=null,REV_N=0;
const HELI={st:'base',alt:0,v:0,ord:null,wait:0,dropT:null,pad:null};
const HST=['base','fly','land','ground','hover'];
function seededRnd(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function padFree(x,y,r){if(!inMap(x,y)||buildingAt(x,y)||circleHits(x,y,r))return false;const ne=nearestEdge(x,y,e=>e.car,r+3);return!ne||ne.d>r+1}
// SEK-Wache deterministisch wählen (alle Clients gleich): Bürogebäude mit Platz für einen Landeplatz
function initSekBase(){REV_N=STATIONS.length;const ref=STATIONS[0].entry;let best=null;
  for(const b of BLDS){if(!b||!b.entry||b.hof||!['office','hotel'].includes(b.kind))continue;const A=b.w*b.h;if(A<140||A>900)continue;
    const d=dist(b.entry.x,b.entry.y,ref.x,ref.y);if(d<110||d>260)continue;const sc=Math.abs(d-170);if(best&&sc>=best.sc)continue;
    let pad=null;for(let r=6;r<=16&&!pad;r+=2)for(let k=0;k<12&&!pad;k++){const a=k/12*6.2832;const x=b.entry.x+Math.cos(a)*r,y=b.entry.y+Math.sin(a)*r;if(padFree(x,y,2.6))pad={x,y}}
    if(pad)best={b,pad,sc}}
  if(!best){plog('[sek] keine SEK-Wache gefunden');return}
  const b=best.b;b.kind='station';b.name='SEK Stuttgart';b.sek=1;for(const D of DOORS)if(D.b===b.id){D.locked=false;D.lk0=false}
  const rnd=seededRnd(4711);const spawn=freeFloor(b,rnd),board=freeFloor(b,rnd),armory=freeFloor(b,rnd);
  const cars=[];for(let r=3;r<=14&&cars.length<3;r+=1)for(let k=0;k<16&&cars.length<3;k++){const a=k/16*6.2832;const x=b.entry.x+Math.cos(a)*r,y=b.entry.y+Math.sin(a)*r;
    if(!inMap(x,y)||buildingAt(x,y)||circleHits(x,y,1.35)||dist(x,y,best.pad.x,best.pad.y)<4.5||cars.some(c=>dist(c.x,c.y,x,y)<3))continue;cars.push({x,y,a:0})}
  const st={name:'SEK Stuttgart (Spezialeinsatzkommando)',short:'SEK',sek:1,b,spawn,entry:{x:b.entry.x,y:b.entry.y},cars,idx:STATIONS.length,pad:best.pad};
  STATIONS.push(st);SEKST=st;HELI.pad=best.pad;
  OBJS.push({k:'armory',x:armory.x,y:armory.y,r:1.2,label:'SEK-Waffenkammer: Ausrüstung wählen',st:st.idx});
  OBJS.push({k:'board',x:board.x,y:board.y,r:1.2,label:'Dienstplan: Schicht & Lobby',st:st.idx});
  const h=mkCar('th','heli',best.pad.x,best.pad.y,0,'#2a2f38');h.tr=1;
  plog('[sek]',addrOf(b),'Landeplatz',Math.round(best.pad.x),Math.round(best.pad.y))}
function myStation(){return isSek()&&SEKST?SEKST:curStation()}
function stationOf(id){return unitOf(id)==='sek'&&SEKST?SEKST:curStation()}
// Dienststelle wechseln (Revier ↔ SEK)
function switchUnit(u){if(!ME||ME.load.unit===u)return;ME.load.unit=u;equip();save();pushPres();if(P.car&&P.car.id==='th')return;
  P.car=null;const st=myStation();const q=freeSpot(st.spawn.x,st.spawn.y);P.x=q.x;P.y=q.y;P.vx=P.vy=0;CAM.x=P.x;CAM.y=P.y;
  addRadio(u==='sek'?'Du bist jetzt beim SEK Stuttgart – Ausrüstung in der SEK-Waffenkammer, Hubschrauber am Landeplatz.':`Zurück im Streifendienst: ${curStation().name}.`,'sys')}
/* ---- Hubschrauber: Host ---- */
function heliCar(){return CARS.get('th')}
function heliOcc(){return carOccupants('th').filter(Boolean).length}
function findLZ(x,y,r0){for(let r=r0||0;r<=12;r+=1.5)for(let k=0;k<(r?12:1);k++){const a=k/12*6.2832;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(padFree(px,py,2.2))return{x:px,y:py}}return null}
function heliGo(k,x,y,by){x=clamp(x,2,MW-2);y=clamp(y,2,MH-2);HELI.ord={k,x,y,by,lz:k==='base'?{x:HELI.pad.x,y:HELI.pad.y}:findLZ(x,y,k==='pick'?3.5:0)};HELI.st='fly';HELI.dropT=null;WS_FORCE=true}
function hostHeli(d,from){const c=heliCar();if(!c||!HELI.pad)return;const x=+d.x,y=+d.y;
  if(d.op==='go'){if(!Number.isFinite(x)||!Number.isFinite(y))return;heliGo('drop',x,y,from);hostRadio(`Edelweiß 1: Verstanden, Flug nach ${streetName(x,y)}${HELI.ord.lz?' – Landung':' – Abseilen'}.`,'radio')}
  else if(d.op==='pick'){if(!Number.isFinite(x)||!Number.isFinite(y))return;if(HELI.ord&&HELI.ord.k==='drop'&&heliOcc()){sendTo(from,'Edelweiß 1: Wir sind belegt, kommen danach.');return}
    heliGo('pick',x,y,from);hostRadio(`Edelweiß 1: Abholung ${streetName(x,y)}, Ankunft in ca. ${Math.max(10,Math.round(dist(c.x,c.y,x,y)/22+12))} s.`,'radio')}
  else if(d.op==='base'){heliGo('base',HELI.pad.x,HELI.pad.y,from);hostRadio('Edelweiß 1: Rückflug zum Landeplatz.','radio')}}
function sendTo(id,txt){if(id===MYID)addRadio(txt,'radio');else hostRadio(txt,'radio')}
function heliTick(dt){const c=heliCar();if(!c||!HELI.pad)return;const H=HELI;
  if(H.st==='fly'){const o=H.ord;const t=o.lz||o;H.alt=Math.min(1,H.alt+dt*.45);
    if(H.alt>.6){const dx=t.x-c.x,dy=t.y-c.y,d=Math.hypot(dx,dy);const acc=5,vmax=28;const want=Math.min(vmax,Math.sqrt(2*acc*Math.max(0,d-.3)));H.v+=clamp(want-H.v,-acc*1.6*dt,acc*dt);
      if(d>2)c.a+=angDiff(c.a,Math.atan2(dy,dx))*Math.min(1,dt*1.2);const step=Math.min(d,Math.max(0,H.v)*dt);if(d>0){c.x+=dx/d*step;c.y+=dy/d*step}c.v=H.v;
      if(d<.5&&H.v<1.5){H.v=0;c.v=0;if(o.lz){H.st='land'}else{H.st='hover';H.dropT=o.k==='drop'?2:null}H.wait=o.k==='pick'?90:o.k==='drop'?25:0}}}
  else if(H.st==='land'){H.alt=Math.max(0,H.alt-dt*.4);if(H.alt<=0){if(H.ord&&H.ord.k==='base'){H.st='base';H.ord=null}else{H.st='ground';if(H.ord&&H.ord.k==='drop')H.dropT=1.5;if(H.ord&&H.ord.k==='pick')hostRadio('Edelweiß 1: Gelandet, bereit zur Aufnahme. Ziel nach dem Einsteigen auf der Karte [M] wählen.','radio')}}}
  else if(H.st==='ground'||H.st==='hover'){if(H.dropT!=null){H.dropT-=dt;if(H.dropT<=0){H.dropT=null;heliDropAll(c);hostRadio(H.st==='hover'?'Edelweiß 1: Kräfte abgeseilt.':'Edelweiß 1: Kräfte abgesetzt.','radio')}}
    H.wait-=dt;if(H.wait<=0&&!heliOcc()&&H.dropT==null){heliGo('base',H.pad.x,H.pad.y);}}
  c.tx=c.x;c.ty=c.y;c.ta=c.a}
function heliDropAll(c){const m={t:'hx',x:Math.round(c.x*100),y:Math.round(c.y*100),r:HELI.st==='hover'?1:0};m.by='host';if(ROOM)ROOM.ev(m);onEvent(MYID,m,true)}
function heliRow(){const c=heliCar();if(!c)return null;const o=HELI.ord;return[HST.indexOf(HELI.st),Math.round(HELI.alt*100),Math.round(c.x*10),Math.round(c.y*10),Math.round(c.a*100),Math.round(c.v*10),o?Math.round(o.x*10):-1,o?Math.round(o.y*10):-1,o?['drop','pick','base'].indexOf(o.k):-1]}
function onHeliRow(r){const c=heliCar();if(!c||!Array.isArray(r))return;HELI.st=HST[r[0]]||'base';HELI.alt=r[1]/100;c.tx=r[2]/10;c.ty=r[3]/10;c.ta=r[4]/100;c.v=r[5]/10;c.lastT=now();
  HELI.ord=r[6]>=0?{x:r[6]/10,y:r[7]/10,k:['drop','pick','base'][r[8]]}:null}
/* ---- Hubschrauber: Client ---- */
function inHeli(){return!!(P.car&&P.car.id==='th')}
function heliCanExit(){return(HELI.st==='ground'||HELI.st==='base')&&HELI.alt<.2||HELI.st==='hover'}
function heliExit(rope){const c=heliCar();if(!c)return;const seat=P.car?P.car.seat:1;const a=c.a+Math.PI/2+seat*1.05;const r=rope?1.2+seat*.25:2.4;
  const q=freeSpot(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r,.3);P.car=null;P.x=q.x;P.y=q.y;P.vx=P.vy=0;P.a=c.a;if(rope)addFx({k:'dust',x:P.x,y:P.y,dur:500});SND.door(P.x,P.y,false)}
function heliTarget(x,y){if(!inHeli())return false;toHost({t:'hc',op:'go',x:Math.round(x*10)/10,y:Math.round(y*10)/10});toast('🚁 Ziel an den Piloten übermittelt');return true}
function heliRequest(){if(inHeli()){toast('Du sitzt schon im Hubschrauber – Ziel auf der Karte [M] wählen');return}if(!heliCar()){toast('Kein Hubschrauber verfügbar');return}
  toHost({t:'hc',op:'pick',x:Math.round(P.x*10)/10,y:Math.round(P.y*10)/10});toast('🚁 Hubschrauber zur Abholung angefordert')}
function heliStatus(){const H=HELI;const o=H.ord;return H.st==='base'?'am Landeplatz':H.st==='fly'?(o&&o.k==='base'?'Rückflug':o&&o.k==='pick'?'unterwegs zur Abholung':'im Flug zum Ziel'):H.st==='land'?'landet':H.st==='hover'?'schwebt (abseilen)':'gelandet'}
// Zeichnen (nach dem Nebel, der Hubschrauber ist immer sichtbar)
function drawTransportHeli(){const c=heliCar();if(!c)return;const alt=HELI.alt,t=now(),s=1+alt*.35;
  ctx.fillStyle=`rgba(0,0,0,${.32-alt*.12})`;ctx.beginPath();ctx.ellipse(c.x+alt*3.2,c.y+alt*3.6,2.1,.9,c.a,0,7);ctx.fill();
  if(HELI.st==='hover'){ctx.strokeStyle='rgba(30,30,30,.6)';ctx.lineWidth=.05;ctx.beginPath();ctx.moveTo(c.x-.4,c.y);ctx.lineTo(c.x-.4+alt*.2,c.y+.3);ctx.moveTo(c.x+.4,c.y);ctx.lineTo(c.x+.4,c.y+.3);ctx.stroke()}
  ctx.save();ctx.translate(c.x,c.y);ctx.scale(s,s);ctx.rotate(c.a);
  ctx.fillStyle='#2a2f38';ctx.beginPath();ctx.ellipse(.15,0,1.5,.72,0,0,7);ctx.fill();ctx.fillRect(-3,-.13,1.8,.26);ctx.fillRect(-3.1,-.5,.35,1);
  ctx.fillStyle='#e8c03a';ctx.fillRect(-.6,-.73,.9,.12);ctx.fillRect(-.6,.61,.9,.12);ctx.fillStyle='#16324a';ctx.beginPath();ctx.ellipse(1.05,0,.45,.5,0,0,7);ctx.fill();
  ctx.fillStyle='#eee';ctx.font='bold .38px sans-serif';ctx.textAlign='center';ctx.save();ctx.rotate(Math.PI/2);ctx.fillText('POLIZEI',0,.3);ctx.restore();
  const spin=HELI.st==='base'&&!HELI.ord?0:t/35;ctx.rotate(spin);ctx.strokeStyle=spin?'rgba(25,25,25,.45)':'rgba(25,25,25,.85)';ctx.lineWidth=.14;ctx.beginPath();for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*2.7,Math.sin(a)*2.7)}ctx.stroke();
  if(spin){ctx.strokeStyle='rgba(40,40,40,.12)';ctx.lineWidth=.8;ctx.beginPath();ctx.arc(0,0,2.4,0,7);ctx.stroke()}ctx.restore();
  // Landeplatz-Markierung
  const p=HELI.pad;if(p){ctx.strokeStyle='rgba(240,240,240,.5)';ctx.lineWidth=.12;ctx.beginPath();ctx.arc(p.x,p.y,2.4,0,7);ctx.stroke();ctx.fillStyle='rgba(240,240,240,.5)';ctx.font='bold 1.6px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';if(dist(c.x,c.y,p.x,p.y)>2.5)ctx.fillText('H',p.x,p.y);ctx.textBaseline='alphabetic'}
  // Ziel
  const o=HELI.ord;if(o&&inHeli()){ctx.strokeStyle='#3cc8ff';ctx.lineWidth=.12;ctx.setLineDash([.5,.4]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(o.x,o.y);ctx.stroke();ctx.setLineDash([])}}
