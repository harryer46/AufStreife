/* ===================== LEITSTELLE: Einsätze, Prioritäten, Disposition =====================
   Der Host führt die Einsatzliste. Spieler übernehmen Einsätze, freie Lagen bekommen NPC-Streifen,
   Verletzte einen Rettungswagen, Brände/schwere Unfälle die Feuerwehr, Schusswechsel ggf. SEK und Hubschrauber. */
const KCAR=['civ','sus','npol','rtw','fw','sek','heli','pol'];
const UNIT_NAME={npol:'Stuttgart 1/',rtw:'Rotkreuz Stuttgart 83/',fw:'Florian Stuttgart 1/',sek:'SEK ',heli:'Bussard '};
const UNIT_CAP={npol:5,rtw:3,fw:2,sek:1,heli:1};
const CALL_T={schuss:{t:'Schüsse gemeldet',p:1,need:{npol:2}},verletzt:{t:'Verletzte Person',p:2,need:{rtw:1}},unfall:{t:'Verkehrsunfall',p:2,need:{npol:1}},
  brand:{t:'Gebäudebrand',p:1,need:{fw:2,npol:1,rtw:1}},kollege:{t:'Kollege verletzt',p:1,need:{rtw:1,npol:2}},einsatz:{t:'Einsatz',p:1,need:{}},neben:{t:'Nebeneinsatz',p:3,need:{}},gewalt:{t:'Körperverletzung',p:2,need:{npol:1,rtw:1}}};
const CALLS=[];let CALLN=0,UNITN=0;const UNITS=new Map();const FIRES=new Map();let FIREN=0;
let CALLV=[],FIREV=[];   // Client-Kopien
function callsList(){return isHost()?CALLS:CALLV}
function callAdd(typ,x,y,o){const D=CALL_T[typ];if(!D)return null;
  for(const c of CALLS)if(c.typ===typ&&c.st!=='erledigt'&&dist(c.x,c.y,x,y)<35&&(!o||!o.ref||c.ref===o.ref))return c;
  const c=Object.assign({id:'c'+(++CALLN),typ,p:D.p,x,y,title:D.t,addr:streetName(x,y),t0:Date.now(),st:'offen',units:[],players:[],need:Object.assign({},D.need),onT:0},o||{});
  CALLS.push(c);if(CALLS.length>40)CALLS.splice(0,CALLS.length-40);
  if(typ!=='einsatz'&&typ!=='neben')hostRadio(`Leitstelle: Neuer Einsatz Prio ${c.p} – ${c.title}, ${c.addr}.`,'radio');WS_FORCE=true;return c}
function callDone(c,txt){if(c.st==='erledigt')return;c.st='erledigt';c.tEnd=Date.now();for(const u of UNITS.values())if(u.call===c.id)unitRelease(u);if(txt)hostRadio(txt,'good');WS_FORCE=true}
/* ---- Auslöser (Host) ---- */
function dispShot(x,y,byNpc){callAdd('schuss',x,y)}
function dispInjured(n){if(n.k==='cop'||n.k==='sek'){const c=callAdd('kollege',n.x,n.y,{ref:n.id,title:'Kollege (NPC) verletzt'});return}callAdd('verletzt',n.x,n.y,{ref:n.id})}
function dispCopDown(id){const c=copPos(id);if(c)callAdd('kollege',c.x,c.y,{ref:'p:'+id,title:'Kollege verletzt: '+nameOf(id)})}
function dispCrash(x,y,v,ped){const c=callAdd('unfall',x,y);if(c){if(v>9)c.need.fw=Math.max(c.need.fw||0,1);if(ped)c.need.rtw=Math.max(c.need.rtw||0,1)}}
/* ---- Wegesuche im Straßennetz (Einsatzfahrzeuge dürfen Einbahnstraßen ignorieren) ---- */
function nearestNode(x,y,carOnly){const ne=nearestEdge(x,y,carOnly?(e=>e.car):null,60);if(!ne)return-1;const e=ne.e;return dist(x,y,RN[e.a].x,RN[e.a].y)<dist(x,y,RN[e.b].x,RN[e.b].y)?e.a:e.b}
function routeNodes(a,b){if(a<0||b<0)return null;const g=new Map([[a,0]]),from=new Map([[a,-1]]);const open=[[0,a]];const H=n=>dist(RN[n].x,RN[n].y,RN[b].x,RN[b].y);let it=0;
  while(open.length&&it++<20000){open.sort((p,q)=>p[0]-q[0]);const[,u]=open.shift();if(u===b)break;for(const ei of RADJ[u]){const e=RE[ei];if(!e.car)continue;const v=e.a===u?e.b:e.a;const ng=g.get(u)+e.len;if(g.has(v)&&g.get(v)<=ng)continue;g.set(v,ng);from.set(v,{u,ei});open.push([ng+H(v),v])}}
  if(!from.has(b))return null;const out=[];let v=b;while(v!==a){const f=from.get(v);out.push({e:RE[f.ei],dir:RE[f.ei].a===f.u?1:-1});v=f.u}return out.reverse()}
function setRoute(c,x,y){c.greedy=0;c.routeEnd=false;const st=c.e!=null?edgeEnd(RE[c.e],c.dir):nearestNode(c.x,c.y,true);const ne=nearestEdge(x,y,e=>e.car,80);c.goal={x,y};c.nx=null;c.arrived=false;
  if(!ne){c.route=[];return}let bp=null,bd=1e9;for(let k=1;k<ne.e.pts.length;k++){const a=ne.e.pts[k-1],b=ne.e.pts[k];const dx=b[0]-a[0],dy=b[1]-a[1];const l2=dx*dx+dy*dy;let t=l2?((x-a[0])*dx+(y-a[1])*dy)/l2:0;t=clamp(t,0,1);const px=a[0]+dx*t,py=a[1]+dy*t;const d=Math.hypot(px-x,py-y);if(d<bd){bd=d;bp={x:px,y:py}}}
  c.goalPt=bp;const r1=routeNodes(st,ne.e.a),r2=routeNodes(st,ne.e.b);const L=r=>r?r.reduce((s,q)=>s+q.e.len,0):1e9;
  if(L(r1)<=L(r2)&&r1)c.route=[...r1,{e:ne.e,dir:1}];else if(r2)c.route=[...r2,{e:ne.e,dir:-1}];else c.route=[];if(c.e===ne.e.i){const w=c.wps[Math.min(c.pi,c.wps.length-1)];const fx=w[0]-c.x,fy=w[1]-c.y;const ahead=(bp.x-c.x)*fx+(bp.y-c.y)*fy>0;c.route=ahead?[]:[{e:ne.e,dir:-c.dir}]}}
/* ---- Einheiten erzeugen ---- */
function spawnUnit(kind,call){const n=[...UNITS.values()].filter(u=>u.kind===kind).length;if(n>=UNIT_CAP[kind])return null;const id='u'+(++UNITN);
  const name=UNIT_NAME[kind]+(kind==='npol'?(20+((UNITN*7)%60)):kind==='heli'?'1':kind==='sek'?'Stuttgart':(UNITN%9+1)+'-'+(UNITN%3+1));
  if(kind==='heli'){const a=Math.random()*6.28;const c=mkCar(id,'heli',clamp(call.x+Math.cos(a)*90,0,MW),clamp(call.y+Math.sin(a)*90,0,MH),0,'#1d4fa8');c.sir=true;const u={id,kind,name,call:call.id,st:'anfahrt',crew:[]};UNITS.set(id,u);call.units.push(id);return u}
  let car=null;for(let k=0;k<12&&!car;k++){const e=spawnPoint(60,110,true);if(!e)continue;const dir=e.ow===1?1:e.ow===-1?-1:(Math.random()<.5?1:-1);const wps=edgeWps(e,dir,laneOff(e));const q=Math.floor(wps.length/2);
    car=mkCar(id,kind,wps[q][0],wps[q][1],Math.atan2(wps[Math.min(q+1,wps.length-1)][1]-wps[Math.max(0,q-1)][1],wps[Math.min(q+1,wps.length-1)][0]-wps[Math.max(0,q-1)][0]),kind==='fw'?'#c0221b':kind==='rtw'?'#f2f2f2':kind==='sek'?'#1d2026':'#e9ecef');carEnter(car,e,dir);car.pi=Math.max(1,q)}
  if(!car)return null;car.sir=true;car.v=4;setRoute(car,call.x,call.y);const u={id,kind,name,call:call.id,st:'anfahrt',crew:[]};UNITS.set(id,u);call.units.push(id);
  hostRadio(`Leitstelle: ${name}, fahren Sie ${call.title}, ${call.addr}. Sonderrechte frei.`,'radio');return u}
function unitRelease(u){if(u.st==='rückfahrt')return;u.st='rückfahrt';u.call=null;const car=CARS.get(u.id);if(!car)return;if(u.kind==='heli'){car.tx2=car.x+(Math.random()-.5)*400;car.ty2=car.y-300;return}
  for(const id of u.crew){const n=NPCS.get(id);if(n){n.task='back'}}}
/* ---- Disposition (alle 2 s) ---- */
let DISP_T=0,FIRE_T=200,NEBEN_SEEN=new Set();
function dispTick(dt){DISP_T-=dt;FIRE_T-=dt;if(FIRE_T<=0){FIRE_T=240+Math.random()*180;startFire()}
  if(DISP_T>0)return;DISP_T=2;
  // Nebeneinsätze & Schicht-Einsatz in die Liste übernehmen
  for(const[id,inc]of INCS)if(!NEBEN_SEEN.has(id)){NEBEN_SEEN.add(id);callAdd('neben',inc.x,inc.y,{ref:id,title:inc.t,p:3})}
  if(M&&M.mis&&(M.st==='active'||M.st==='brief')&&!CALLS.some(c=>c.ref===M.mis.id)){const D=MTYPES[M.mis.type]||{};const pr=['bank','geisel','tanke','flucht'].includes(M.mis.type)?1:M.mis.type==='dieb'?3:2;
    const c=callAdd('einsatz',M.mis.x,M.mis.y,{ref:M.mis.id,title:M.mis.title,p:pr,players:copList().map(c=>c.id)});c.addr=M.mis.addr;if(M.mis.type==='flucht')c.need.heli=1;if((M.mis.type==='bank'||M.mis.type==='geisel')&&M.cfg.diff===2)c.need.sek=1;if(M.mis.sek){c.p=1;c.need.npol=2;c.need.rtw=1;if(!sekPlayers())c.need.sek=1;if(M.mis.type==='amok')c.need.heli=1}}
  for(const c of CALLS){if(c.st==='erledigt')continue;
    // Abschluss prüfen
    if(c.typ==='neben'&&!INCS.has(c.ref))callDone(c);
    else if(c.typ==='einsatz'&&(!M||!M.mis||M.mis.id!==c.ref||M.st==='clear'))callDone(c);
    else if(c.typ==='verletzt'){const n=NPCS.get(c.ref);if(!n)callDone(c,`Leitstelle: Patient wird ins Krankenhaus gebracht.`)}
    else if(c.typ==='kollege'){if(c.ref.startsWith('p:')){const id=c.ref.slice(2);const p=id===MYID?P:PEERS.get(id);if(!p||p.st!=='down')callDone(c)}else if(!NPCS.get(c.ref))callDone(c)}
    else if(c.typ==='brand'){const f=FIRES.get(c.ref);if(!f)callDone(c,'Leitstelle: Brand gelöscht. Danke an alle Kräfte.')}
    else if(c.typ==='schuss'||c.typ==='unfall'||c.typ==='gewalt'){const onScene=c.units.some(id=>{const u=UNITS.get(id);return u&&u.st==='vor Ort'})||copList().some(p=>dist(p.x,p.y,c.x,c.y)<12);
      const fighting=[...NPCS.values()].some(n=>n.k==='sus'&&(n.st==='fight'||n.st==='alert')&&dist(n.x,n.y,c.x,c.y)<30);if(onScene&&!fighting)c.onT+=2;if(c.onT>(c.typ==='unfall'?30:40))callDone(c,`Leitstelle: ${c.title} ${c.addr} abgeschlossen.`)}
    if(c.st==='erledigt')continue;
    if(c.st==='offen'&&(c.units.length||c.players.length))c.st='disponiert';
    // Spieler, die einen Einsatz übernommen haben, ersetzen NPC-Streifen
    const age=(Date.now()-c.t0)/1000;const need=Object.assign({},c.need);if(c.typ==='neben'&&!c.players.length&&age>60)need.npol=1;if(c.players.length&&need.npol)need.npol=Math.max(0,need.npol-c.players.length);
    // SEK bei Schusswechsel mit mehreren Bewaffneten oder verletztem Kollegen
    if(c.p===1&&(c.typ==='schuss'||c.typ==='kollege'||c.typ==='einsatz')){const armed=[...NPCS.values()].filter(n=>n.k==='sus'&&n.wp!=='none'&&n.wp!=='knife'&&n.st==='fight'&&dist(n.x,n.y,c.x,c.y)<35).length;if(armed>=2||(c.typ==='kollege'&&armed>=1)){need.sek=1;need.heli=1}}
    for(const k in need){const have=c.units.filter(id=>{const u=UNITS.get(id);return u&&u.kind===k&&u.st!=='rückfahrt'}).length;if(have<need[k]&&age>(k==='npol'&&c.typ==='einsatz'?20:3))spawnUnit(k,c)}}
  // Einheiten ohne Einsatz entfernen, wenn weit weg
  for(const u of[...UNITS.values()]){const car=CARS.get(u.id);if(!car){UNITS.delete(u.id);continue}if(u.st==='rückfahrt'&&!u.crew.some(id=>NPCS.has(id))&&nearestCop(car.x,car.y)>110){removeCar(u.id);UNITS.delete(u.id)}
    if(u.call&&!CALLS.some(c=>c.id===u.call&&c.st!=='erledigt'))unitRelease(u)}}
/* ---- Fahrzeuge der Einsatzkräfte (Host) ---- */
function simUnitCar(car,dt){const u=UNITS.get(car.id);if(!u){return}
  if(u.kind==='heli')return simHeli(car,u,dt);
  if(u.st==='rückfahrt'){if(u.crew.length){car.v=0;return}if(!car.route||!car.route.length&&car.arrived){car.sir=false;const a=Math.random()*6.28;setRoute(car,clamp(car.x+Math.cos(a)*150,5,MW-5),clamp(car.y+Math.sin(a)*150,5,MH-5));car.arrived=false}return simTraffic(car,dt)}
  const call=CALLS.find(c=>c.id===u.call);if(!call){unitRelease(u);return}
  if(!car.arrived){const tgt=call.typ==='einsatz'&&M&&M.mis&&M.mis.car?objPos()||call:call;if(car.goal&&dist(car.goal.x,car.goal.y,tgt.x,tgt.y)>25)setRoute(car,tgt.x,tgt.y);
    simTraffic(car,dt);if(dist(car.x,car.y,tgt.x,tgt.y)<9||(car.goalPt&&dist(car.x,car.y,car.goalPt.x,car.goalPt.y)<4)||(car.route&&!car.route.length&&car.routeEnd)){car.routeEnd=false;car.arrived=true;car.sir=u.kind!=='npol'||call.p===1;car.v=0;u.st='vor Ort';unitArrive(u,car,call)}return}
  car.v=0}
function unitArrive(u,car,call){hostRadio(`${u.name}: Vor Ort, ${call.addr}.`,'radio');const kind=u.kind==='npol'?'cop':u.kind==='rtw'?'med':u.kind==='fw'?'ff':'sek';const n0=u.kind==='sek'?4:2;
  for(let k=0;k<n0;k++){const ca=Math.cos(car.a),sa=Math.sin(car.a);const s=k%2?1:-1;const p=freeSpot(car.x-sa*1.1*s-ca*(k>>1)*.8,car.y+ca*1.1*s-sa*(k>>1)*.8,.22);
    const n=mkNpc(u.id+'_'+k,kind,p.x,p.y,{st:'idle',wp:kind==='cop'?'pistol':kind==='sek'?'rifle':'none',unit:u.id,task:'go'});n.morale=1;u.crew.push(n.id)}}
function simHeli(car,u,dt){let tx,ty;if(u.st==='rückfahrt'){tx=car.tx2;ty=car.ty2;if(dist(car.x,car.y,tx,ty)<5||nearestCop(car.x,car.y)>140){removeCar(u.id);UNITS.delete(u.id);return}}
  else{const call=CALLS.find(c=>c.id===u.call);if(!call){unitRelease(u);return}const runner=[...NPCS.values()].find(n=>n.k==='sus'&&n.st==='flee'&&dist(n.x,n.y,call.x,call.y)<120);const sc=[...CARS.values()].find(c=>c.k==='sus'&&c.flee&&!c.bailed);
    const t=sc||runner||call;const ang=now()/4000;tx=t.x+Math.cos(ang)*6;ty=t.y+Math.sin(ang)*6;if(dist(car.x,car.y,t.x,t.y)<15&&u.st!=='vor Ort'){u.st='vor Ort';hostRadio(`${u.name}: Über dem Einsatzort, Wärmebildkamera aktiv.`,'radio')}}
  const d=dist(car.x,car.y,tx,ty);const sp=Math.min(22,d*1.2);const a=Math.atan2(ty-car.y,tx-car.x);car.a+=angDiff(car.a,a)*Math.min(1,dt*2);car.x+=Math.cos(a)*sp*dt;car.y+=Math.sin(a)*sp*dt;car.v=sp}
/* ---- Einsatzkräfte zu Fuß (Host) ---- */
function crewCall(n){const u=UNITS.get(n.unit);return u&&CALLS.find(c=>c.id===u.call)}
function simCrew(n,dt){const u=UNITS.get(n.unit);const car=u&&CARS.get(u.id);if(!u||!car){removeNpc(n.id);return}
  if(n.st==='dead'||n.st==='stun'){if(n.st==='stun'){n.stunT-=dt;if(n.stunT<=0)n.st='idle'}return}
  if(n.task==='back'||u.st==='rückfahrt'){n.st='idle';if(dist(n.x,n.y,car.x,car.y)<1.6){removeNpc(n.id);u.crew=u.crew.filter(i=>i!==n.id);return}followPath(n,car.x,car.y,1.8,dt);return}
  const call=crewCall(n);if(!call){n.task='back';return}
  if(n.k==='cop'||n.k==='sek')return simOfficer(n,call,dt);
  if(n.k==='med'){let vic=null,vd=45;for(const o of NPCS.values()){if(o===n||o.k==='med')continue;if(!(o.st==='dead'||o.st==='down'||(o.st==='stun'&&o.hp<40)||(o.hp<35&&o.st!=='flee'&&o.st!=='fight')))continue;if(o.k==='sus'&&o.st!=='dead'&&o.st!=='cuffed'&&o.st!=='stun')continue;const d=dist(o.x,o.y,call.x,call.y);if(d<vd&&o.treatBy!=null&&o.treatBy!==n.unit)continue;if(d<vd){vd=d;vic=o}}
    let pv=null;for(const c of[{id:MYID,x:P.x,y:P.y,down:P.st==='down'},...[...PEERS.values()].map(p=>({id:p.id,x:p.dx,y:p.dy,down:p.st==='down'}))])if(c.down&&dist(c.x,c.y,call.x,call.y)<45)pv=c;
    const t=pv||vic;if(!t){n.st='idle';n.idleT=(n.idleT||0)+dt;if(n.idleT>20){n.task='back'}return}n.idleT=0;
    if(dist(n.x,n.y,t.x,t.y)>.9){n.st='walk';followPath(n,t.x,t.y,2.2,dt);return}
    n.st='treat';n.a=Math.atan2(t.y-n.y,t.x-n.x);n.workT=(n.workT||0)+dt;if(vic&&!pv)vic.treatBy=n.unit;
    if(n.workT>6){n.workT=0;if(pv){const m={t:'rv',p:pv.id};m.by=MYID;if(ROOM)ROOM.ev(m);onEvent(MYID,m,true);hostRadio(`${u.name}: Kollege versorgt.`,'good')}else{removeNpc(vic.id);hostRadio(`${u.name}: Patient versorgt, Transport ins Krankenhaus.`,'radio')}}return}
  if(n.k==='ff'){let f=null,fd=60;for(const o of FIRES.values()){const d=dist(o.x,o.y,n.x,n.y);if(d<fd){fd=d;f=o}}
    if(!f){n.st='idle';n.idleT=(n.idleT||0)+dt;if(n.idleT>15)n.task='back';return}if(fd>2.6){n.st='walk';followPath(n,f.x,f.y,2,dt);return}
    n.st='spray';n.a=Math.atan2(f.y-n.y,f.x-n.x);f.hp-=dt*4;if(f.hp<=0){FIRES.delete(f.id);WS_FORCE=true}return}}
function simOfficer(n,call,dt){const sek=n.k==='sek';n.yT=(n.yT||0)-dt;n.fireT=(n.fireT||0)-dt;
  // Gegner: kämpfende Täter in Sicht
  let foe=null,fd=sek?26:20,cuff=null,cd=30,run=null,rd=22;
  for(const o of NPCS.values()){if(o.k!=='sus'||o.st==='dead'||o.st==='cuffed'||o.st==='gone')continue;if(Math.abs(o.x-n.x)>30||Math.abs(o.y-n.y)>30)continue;const d=dist(o.x,o.y,n.x,n.y);
    if((o.st==='fight'||(o.st==='alert'&&o.wp!=='none'))&&d<fd&&los(n.x,n.y,o.x,o.y)){fd=d;foe=o}else if((o.st==='surr'||o.st==='stun')&&d<cd){cd=d;cuff=o}else if(o.st==='flee'&&d<rd&&los(n.x,n.y,o.x,o.y)){rd=d;run=o}}
  if(foe){n.st='fight';const al=turnTo(n,Math.atan2(foe.y-n.y,foe.x-n.x),6,dt);if(n.yT<=0){n.yT=3;npcYell(n.x,n.y,'npc');const m={t:'say',n:n.id,m:sek?'SEK! Waffe weg!':'Polizei! Waffe fallen lassen!'};m.by='npc';if(ROOM)ROOM.ev(m);onEvent('npc',m,true)}
    if(al<.12&&n.fireT<=0){n.fireT=sek?.35:.8;crewShoot(n,foe,sek?.75:.35)}if(fd>12)followPath(n,foe.x,foe.y,1.4,dt);return}
  if(cuff){n.st='walk';if(cd>.8){followPath(n,cuff.x,cuff.y,2,dt);return}n.workT=(n.workT||0)+dt;if(n.workT>1.4){n.workT=0;cuff.st='cuffed';cuff.wp='none';SND.cuff(cuff.x,cuff.y);hostRadio(`${UNITS.get(n.unit).name}: Person festgenommen.`,'good');WS_FORCE=true}return}
  if(run){n.st='walk';followPath(n,run.x,run.y,2.9,dt);if(rd<2.2&&n.yT<=0){n.yT=2;npcYell(n.x,n.y,'npc')}return}
  // Lage sichern: zum Einsatzort, dort Umgebung beobachten
  const d=dist(n.x,n.y,call.x,call.y);if(d>3.5){n.st='walk';followPath(n,call.x+(n.id.endsWith('1')?1.5:-1.5),call.y,1.8,dt);return}
  n.st='idle';n.lt=(n.lt||0)-dt;if(n.lt<=0){n.lt=2+Math.random()*3;n.la=Math.random()*6.28}n.a+=angDiff(n.a,n.la)*Math.min(1,dt*2)}
function crewShoot(n,o,acc){const d=dist(n.x,n.y,o.x,o.y);const hit=Math.random()<acc*clamp(1.2-d/25,.2,1);const a=Math.atan2(o.y-n.y,o.x-n.x)+(hit?0:(Math.random()-.5)*.3);const dx=Math.cos(a),dy=Math.sin(a);const wall=raycast(n.x,n.y,dx,dy,30,1);
  const L=hit&&wall.d>d-.3?[Math.round(o.x*100),Math.round(o.y*100),'n',o.id,n.k==='sek'?30:24]:[Math.round((n.x+dx*wall.d)*100),Math.round((n.y+dy*wall.d)*100),'','',0];
  const msg={t:'sh',w:n.k==='sek'?'mp5':'pistol',x:Math.round(n.x*100),y:Math.round(n.y*100),L:[L]};msg.by='n:'+n.id;if(ROOM)ROOM.ev(msg);onEvent('n:'+n.id,msg,true)}
/* ---- Brände ---- */
function startFire(){const cops=copList();if(!cops.length)return;const c=pick(cops);let b=null;for(let k=0;k<40&&!b;k++){const x=c.x+(Math.random()-.5)*300,y=c.y+(Math.random()-.5)*300;const bb=buildingAt(x,y);if(bb&&bb.entry&&bb.kind!=='station'&&bb.kind!=='solid'&&dist(bb.entry.x,bb.entry.y,c.x,c.y)>50)b=bb}
  if(!b)return;const id='f'+(++FIREN);const p=freeFloor(b,Math.random);FIRES.set(id,{id,x:p.x,y:p.y,hp:100,b:b.id});callAdd('brand',b.entry.x,b.entry.y,{ref:id,title:'Gebäudebrand, '+(b.name&&b.name!==KIND_NAME[b.kind]?b.name:'Wohnhaus')})}
function fireTick(dt){for(const f of FIRES.values()){if(f.hp<100)f.hp=Math.min(100,f.hp+dt*.3);
  for(const n of NPCS.values()){if(Math.abs(n.x-f.x)>1.4||Math.abs(n.y-f.y)>1.4)continue;if(n.k==='ff')continue;n.hp-=dt*6;if(n.hp<=0&&n.st!=='dead'){n.hp=0;n.st='dead';dispInjured(n)}}}}
/* ---- Client: Darstellung & Bedienung ---- */
function drawFires(inView){const t=now();for(const f of(isHost()?FIRES.values():FIREV)){if(!inView(f.x,f.y,4))continue;const s=.5+f.hp/100;
  for(let k=0;k<7;k++){const ph=t/180+k*1.7;ctx.fillStyle=k%2?'rgba(255,140,30,.75)':'rgba(255,220,60,.7)';ctx.beginPath();ctx.arc(f.x+Math.sin(ph)*.4*s,f.y+Math.cos(ph*1.3)*.4*s-.2,(.25+.15*Math.sin(ph*2))*s,0,7);ctx.fill()}
  ctx.fillStyle='rgba(60,60,60,.35)';for(let k=0;k<4;k++){const ph=(t/900+k/4)%1;ctx.beginPath();ctx.arc(f.x+ph*2,f.y-ph*3,.5+ph*1.2,0,7);ctx.fill()}}}
function myCall(){const L=callsList();return L.find(c=>c.st!=='erledigt'&&c.players&&c.players.includes(MYID)&&c.typ!=='einsatz')}
function leitHtml(){const L=callsList().filter(c=>c.st!=='erledigt').sort((a,b)=>a.p-b.p||a.t0-b.t0);const done=callsList().filter(c=>c.st==='erledigt').slice(-5).reverse();
  const unit=id=>{const u=isHost()?UNITS.get(id):UNITV.find(v=>v.id===id);return u?u.name:''};
  const row=c=>`<div class="prow"><b class="pr${c.p}">P${c.p}</b><b>${esc(c.title)}</b><span class="small">${esc(c.addr)} · ${Math.round(dist(P.x,P.y,c.x,c.y)*2)} m · ${esc(c.st)}</span><span class="tsp"></span>
    <span class="small">${[...(c.players||[]).map(id=>'👮 '+esc(nameOf(id))),...(c.units||[]).map(id=>'🚓 '+esc(unit(id)))].filter(s=>s.length>3).join(', ')}</span>
    ${c.st!=='erledigt'&&!(c.players||[]).includes(MYID)&&c.typ!=='einsatz'?`<button class="btn" data-take="${c.id}">ÜBERNEHMEN</button>`:''}
    ${c.p===1&&c.st!=='erledigt'?`<button class="btn ghost" data-req="${c.id}" data-u="sek">SEK</button><button class="btn ghost" data-req="${c.id}" data-u="heli">Hubschrauber</button>`:''}
    ${c.st!=='erledigt'?`<button class="btn ghost" data-req="${c.id}" data-u="rtw">RTW</button><button class="btn ghost" data-req="${c.id}" data-u="npol">Verstärkung</button>`:''}</div>`;
  return`<h2>📟 LEITSTELLE</h2><div class="small">Offene Einsätze nach Priorität (P1 = höchste). Übernimm einen Einsatz – der rote Pfeil führt dich hin. NPC-Streifen, Rettungsdienst und Feuerwehr werden automatisch alarmiert.</div>
  <div class="lrow" style="margin:6px 0"><button class="btn" id="lheli">🚁 HUBSCHRAUBER ZU MIR [J]</button><span class="small">Edelweiß 1: ${esc(heliStatus())}</span></div>
  <div class="sec">OFFEN (${L.length})</div>${L.map(row).join('')||'<div class="small">Keine offenen Einsätze.</div>'}
  <div class="sec">ZULETZT ERLEDIGT</div>${done.map(c=>`<div class="prow small">✓ ${esc(c.title)} · ${esc(c.addr)}</div>`).join('')||'<div class="small">–</div>'}`}
function bindLeit(){{const b=$('#lheli');if(b)b.onclick=()=>{heliRequest();UI.closeAll()}}document.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{toHost({t:'take',c:b.dataset.take});toast('Einsatz übernommen – folge dem Pfeil.');setTimeout(()=>UI.renderPanel(),400)});
  document.querySelectorAll('[data-req]').forEach(b=>b.onclick=()=>{toHost({t:'req',c:b.dataset.req,u:b.dataset.u});toast('Angefordert.')})}
function hostTake(d){const c=CALLS.find(c=>c.id===d.c);if(!c||c.st==='erledigt')return;for(const o of CALLS)if(o.players)o.players=o.players.filter(id=>id!==d.by||o.typ==='einsatz');if(!c.players.includes(d.by))c.players.push(d.by);if(c.st==='offen')c.st='disponiert';hostRadio(`Leitstelle: Verstanden, ${nameOf(d.by)} übernimmt ${c.title}, ${c.addr}.`,'radio');WS_FORCE=true}
function hostReq(d){const c=CALLS.find(c=>c.id===d.c);if(!c||!UNIT_CAP[d.u])return;c.need[d.u]=(c.need[d.u]||0)+1;hostRadio(`Leitstelle: ${d.u==='sek'?'SEK':d.u==='heli'?'Polizeihubschrauber':d.u==='rtw'?'Rettungswagen':'Verstärkung'} für ${c.addr} angefordert.`,'radio');DISP_T=0;WS_FORCE=true}
let UNITV=[];
