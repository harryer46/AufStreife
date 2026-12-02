/* ===================== SCHICHT & EINSÄTZE (Host) ===================== */
const MTYPES={
  tanke:{t:'Bewaffneter Raubüberfall',kinds:['gas','kiosk'],sus:[2,2,3],wp:['pistol','rifle','pistol'],civ:3,hos:0,det:'Zwei bewaffnete Täter im Verkaufsraum, Angestellte vor Ort'},
  bank:{t:'Banküberfall mit Geiseln',kinds:['bank'],sus:[3,3,4],wp:['rifle','pistol','rifle','pistol'],civ:4,hos:2,det:'Mehrere bewaffnete Täter, Geiseln im Gebäude. Vorsicht, Türen teils verschlossen'},
  geisel:{t:'Geiselnahme in Wohnung',kinds:['apart','house'],sus:[2,2,3],wp:['pistol','knife','pistol'],civ:0,hos:1,det:'Täter hält Person fest, mindestens eine Schusswaffe'},
  bar:{t:'Schlägerei',kinds:['bar'],sus:[3,3,4],wp:['none','none','knife','none'],melee:true,civ:6,hos:0,mor:.4,det:'Mehrere aggressive Personen, möglicherweise ein Messer. Möglichst ohne Schusswaffe lösen'},
  dieb:{t:'Ladendiebstahl, Täter flüchtig',kinds:['kiosk','shop','store'],sus:[1,1,1],wp:['none'],civ:3,hos:0,mor:.5,flee:true,det:'Täter flüchtet bei Sichtkontakt'},
  haeusl:{t:'Häusliche Gewalt',kinds:['house','apart'],sus:[1,1,1],wp:['knife'],melee:true,civ:1,hos:0,mor:.55,det:'Lautstarker Streit, Nachbarn hören Schreie. Täter eventuell bewaffnet'},
  flucht:{t:'Fahrzeugflucht',car:true,det:'Gestohlener schwarzer Kombi. Fahrzeug stoppen, Insassen festnehmen'},
  // ---- SEK-Lagen (extreme Lagen, eigene Eintragung als SEK) ----
  amok:{sek:true,t:'Amoklauf',kinds:['school','shop','office','hotel','store'],sus:[1,2,2],wp:['rifle','pistol'],civ:14,hos:0,mor:1,amok:true,nosurr:true,det:'Schüsse im Gebäude, mehrere Verletzte. Täter schießt gezielt auf Menschen. Sofort eingreifen – jede Sekunde zählt'},
  barri:{sek:true,t:'Bewaffneter Täter verbarrikadiert',kinds:['apart','house'],sus:[1,1,2],wp:['rifle','pistol'],civ:0,hos:0,mor:.95,lock:1,det:'Mann mit Langwaffe hat sich verbarrikadiert und droht zu schießen. Türen verschlossen. Absperren, SEK führt den Zugriff'},
  geisels:{sek:true,t:'Geiselnahme (SEK-Lage)',kinds:['bank','office','cafe','store'],sus:[3,3,4],wp:['rifle','pistol','rifle','pistol'],civ:0,hos:3,mor:.9,lock:.7,det:'Mehrere schwer bewaffnete Täter halten Geiseln fest. Täter drohen bei Sturm mit Erschießung. Zugriff nur durch das SEK'},
  zugriff:{sek:true,t:'Hochrisiko-Festnahme',kinds:['apart','house'],sus:[4,5,6],wp:['pistol','knife','rifle','none','pistol','shot'],civ:1,hos:0,mor:.75,lock:1,sleep:.5,det:'Haftbefehl gegen bewaffnete Bande, Durchsuchungsbeschluss liegt vor. Täter teils schlafend. Wohnung verschlossen – Zugriff durch das SEK'}
};
const SEK_KEYS=Object.keys(MTYPES).filter(k=>MTYPES[k].sek);
const MTYPE_KEYS=Object.keys(MTYPES).filter(k=>!MTYPES[k].sek);
function newShift(){const types={};MTYPE_KEYS.forEach(k=>types[k]=1);return{id:uid(),st:'lobby',cfg:{n:3,diff:1,ff:0,types,rev:0,sek:1,stypes:Object.fromEntries(SEK_KEYS.map(k=>[k,1]))},n:0,mis:null,res:[],sc:{},names:{},t:Date.now()}}
function isMis(n){return M&&M.n&&n.id.startsWith('m'+M.n+'_')}
function setM(patch){const old=JSON.parse(JSON.stringify(M));Object.assign(M,patch);M.t=Date.now();WS_FORCE=true;onMChange(old)}
function hostCmd(d){if(!isHost())return;
  if(d.k==='cfg'&&M.st==='lobby'){const c=d.c||{};const oldRev=M.cfg.rev;M.cfg={n:clamp(+c.n||3,1,8),diff:clamp(+c.diff|0,0,2),ff:c.ff?1:0,types:c.types||M.cfg.types,rev:clamp(+c.rev|0,0,STATIONS.length-1),sek:clamp(+c.sek|0,0,3),stypes:c.stypes||M.cfg.stypes||{}};if(M.cfg.rev!==oldRev)onMChange({st:M.st,cfg:{rev:oldRev}});WS_FORCE=true;UI.dirty=true}
  else if(d.k==='start'&&M.st==='lobby'){for(const k in HS)delete HS[k];setM({n:0,res:[],sc:{}});nextMission()}
  else if(d.k==='skip'&&(M.st==='active'||M.st==='brief')){M.res.push({type:M.mis.type,sek:M.mis.sek?1:0,title:M.mis.title,fail:1,arr:0,neut:0,cas:0,time:0});cleanupMission();setM({st:'clear'});hostRadio('Leitstelle: Einsatz abgebrochen.','bad');nextOrReturn()}
  else if(d.k==='abort'){cleanupMission();setM({st:'lobby',mis:null,n:0});hostRadio('Leitstelle: Schicht beendet. Alle Einheiten frei.','radio')}
  else if(d.k==='debrief'&&M.st==='return')setM({st:'debrief',mis:null})
  else if(d.k==='lobby'&&M.st==='debrief')setM({st:'lobby',mis:null,n:0})}
function cleanupMission(){unlockMission();for(const n of[...NPCS.values()])if(n.id[0]==='m')removeNpc(n.id);for(const c of[...CARS.values()])if(c.k==='sus')removeCar(c.id)}
function nextOrReturn(){if(M.n<M.cfg.n)setTimeout(()=>{if(isHost()&&M.st==='clear')nextMission()},500);else{setM({st:'return',mis:{id:'ret',type:'ret',title:'Zurück zur Wache',addr:'Polizeirevier',x:curStation().entry.x,y:curStation().entry.y}});hostRadio('Leitstelle: Alle Einsätze erledigt. Kommt zurück zur Wache zum Einsatzbericht.','radio')}}
function nextMission(){cleanupMission();
  // SEK-Lagen gleichmäßig über die Schicht verteilen
  const sekDone=(M.res||[]).filter(r=>r.sek).length+(M.sekSkip||0);const remSlots=M.cfg.n-M.n;const sekLeft=Math.min(remSlots,(M.cfg.sek|0)-sekDone);const sekOn=SEK_KEYS.filter(k=>(M.cfg.stypes||{})[k]);
  const wantSek=sekOn.length&&sekLeft>0&&Math.random()<sekLeft/remSlots;
  const enabled=wantSek?sekOn:MTYPE_KEYS.filter(k=>M.cfg.types[k]);const last=M.mis&&M.mis.type;let opts=enabled.filter(k=>k!==last);if(!opts.length)opts=enabled.length?enabled:['tanke'];
  const type=pick(opts);const D=MTYPES[type];const n=M.n+1;const diff=M.cfg.diff;let mis;
  const ST=curStation();
  if(D.car){let c=null;for(let k=0;k<30&&!c;k++)c=spawnCar('s'+n,'sus',110,260);if(!c){for(let k=0;k<30&&!c;k++)c=spawnCar('s'+n,'sus',40,400)}
    if(!c){M.n=n;nextMission();return}
    c.hp=[70,100,140][diff];c.crew=diff===2?2:diff===0?1:2;mis={id:uid(),type,title:D.t,addr:streetName(c.x,c.y),car:c.id,x:c.x,y:c.y,det:D.det}}
  else{const ok=b=>b&&b.entry&&!b.hof&&D.kinds.includes(b.kind)&&b.kind!=='station';let bs=BLDS.filter(b=>ok(b)&&dist(b.entry.x,b.entry.y,ST.entry.x,ST.entry.y)>50&&dist(b.entry.x,b.entry.y,ST.entry.x,ST.entry.y)<400);
    if(!bs.length)bs=BLDS.filter(ok);const b=pick(bs);const rnd=Math.random;const ns=D.sus[diff];
    // Türen zurücksetzen (geschlossen), verschlossene bleiben verschlossen
    if(!b.doorList)b.doorList=DOORS.filter(d=>d.b===b.id).map(d=>d.i);for(const i of b.doorList){const d=DOORS[i];if(d.open||d.broken){d.open=false;d.broken=false;doorChanged(d)}}
    let first=null;
    for(let k=0;k<ns;k++){const p=freeFloor(b,rnd);if(k===0)first=p;const s=mkNpc(`m${n}_s${k}`,'sus',p.x,p.y,{wp:D.wp[k%D.wp.length],b:b.id});s.morale=(D.mor||.62)+[-.15,0,.15][diff]+(rnd()-.5)*.15;if(D.amok){s.amok=1;s.nosurr=1;s.morale=1}if(D.sek&&!D.amok)s.hard=1;if(D.sleep&&rnd()<D.sleep)s.sleep=1;s.melee=!!D.melee;s.fakeP=diff===2&&s.wp!=='none'?.25:diff===1&&s.wp!=='none'?.08:0;if(D.flee)s.morale=.3}
    if(D.lock)lockMission(b,D.lock);
    for(let k=0;k<(D.hos||0)+(diff===2&&D.hos?1:0);k++){const p=freeFloor(b,rnd,first);mkNpc(`m${n}_h${k}`,'hos',p.x,p.y,{b:b.id})}
    for(let k=0;k<(D.civ||0);k++){const p=freeFloor(b,rnd);mkNpc(`m${n}_c${k}`,'civ',p.x,p.y,{b:b.id})}
    // Schaulustige vor dem Gebäude
    const ng=3+Math.floor(rnd()*4)+(type==='bank'?3:0);for(let k=0;k<ng;k++){for(let q=0;q<20;q++){const a=rnd()*6.28,r=4+rnd()*4;const x=b.entry.x+Math.cos(a)*r,y=b.entry.y+Math.sin(a)*r;if(!inMap(x,y)||buildingAt(x,y)||circleHits(x,y,.25))continue;const g=mkNpc(`m${n}_g${k}`,'amb',x,y,{r:'gaff',st:'walk'});g.home={x,y};g.look={x:b.entry.x,y:b.entry.y};break}}
    const nm=b.name&&b.name!==KIND_NAME[b.kind]?b.name+', ':'';mis={id:uid(),type,title:D.t,addr:nm+addrOf(b),b:b.id,x:b.entry.x,y:b.entry.y,det:D.det};if(D.sek){mis.sek=1;mis.stg=stagingPoint(b)}}
  setM({st:'brief',n,mis});
  if(D.sek){hostRadio(`🚨 SEK-ALARM! ${mis.title}, ${mis.addr}. ${D.det}.`,'bad');hostRadio(sekPlayers()?'Leitstelle: SEK-Kräfte zum Bereitstellungsraum. Streifen: Absperrung, Evakuierung, Schaulustige fernhalten.':'Leitstelle: SEK Stuttgart wird alarmiert. Streifen: Absperrung, erste Maßnahmen.','radio')}
  else hostRadio(`Leitstelle an alle Streifen: ${mis.title}, ${mis.addr}. ${D.det}. Kommen.`,'radio');
  setTimeout(()=>{if(isHost()&&M.st==='brief'&&M.mis&&M.mis.id===mis.id)setM({st:'active'})},3500)}
let MT=0;
function missionTick(dt){if(!M)return;for(const p of PEERS.values())if(p.name)M.names[p.id]=p.name;M.names[MYID]=ME.name;
  MT+=dt;if(MT<.5)return;MT=0;
  if(M.st==='active'&&M.mis){const mine=[...NPCS.values()].filter(isMis);const sc=M.mis.car?CARS.get(M.mis.car):null;
    if(sc){M.mis.x=sc.x;M.mis.y=sc.y}
    const doneCar=!sc||sc.bailed;
    const open=mine.filter(n=>(n.k==='sus'&&!['cuffed','dead','gone'].includes(n.st))||(n.k==='hos'&&!['free','dead'].includes(n.st))||(n.k==='civ'&&!['secured','dead'].includes(n.st)));
    // flüchtige Fußtäter: Marker folgt
    const runner=mine.find(n=>n.k==='sus'&&n.st==='flee');if(runner&&(M.mis.car||MTYPES[M.mis.type].flee)){M.mis.x=runner.x;M.mis.y=runner.y}
    if(doneCar&&!open.length&&(mine.length||!M.mis.car)){const r={type:M.mis.type,sek:M.mis.sek?1:0,title:M.mis.title,arr:mine.filter(n=>n.k==='sus'&&n.st==='cuffed').length,neut:mine.filter(n=>n.k==='sus'&&n.st==='dead').length,cas:mine.filter(n=>n.k!=='sus'&&n.st==='dead').length,sus:mine.filter(n=>n.k==='sus').length,time:Math.round((Date.now()-M.t)/1000)};
      M.res.push(r);setM({st:'clear'});hostRadio(`Leitstelle: Lage bereinigt. ${r.arr} festgenommen${r.neut?`, ${r.neut} neutralisiert`:''}${r.cas?`, ${r.cas} Unbeteiligte tot`:''}. Gute Arbeit.`,'good');
      setTimeout(()=>{if(isHost()&&M.st==='clear')nextOrReturn()},7000)}}
  if(M.st==='return'){const cops=copList();const ST=curStation();const home=cops.length&&cops.every(c=>{const S=stationOf(c.id);return dist(c.x,c.y,S.entry.x,S.entry.y)<16||buildingAt(c.x,c.y)===S.b});if(home||Date.now()-M.t>120000)setM({st:'debrief',mis:null})}
  // abgeführte Täter verschwinden nach einer Weile
  if(M.st!=='active')for(const n of NPCS.values())if(n.id[0]==='m'&&(n.st==='cuffed'||n.st==='dead')){n.goneT=(n.goneT||0)+.5;if(n.goneT>25)removeNpc(n.id)}
}
function onMChange(old){UI.dirty=true;if(!M)return;
  // Dienststelle gewechselt / erster Stand empfangen → auf das richtige Revier setzen
  const ST=curStation();if(GAME_ON&&ST&&!isSek()&&((old&&old.cfg&&old.cfg.rev!==M.cfg.rev&&M.st==='lobby')||(!old&&dist(P.x,P.y,ST.spawn.x,ST.spawn.y)>30&&P.spawnedAt&&now()-P.spawnedAt<20000))){
    P.car=null;const sp=freeSpot(ST.spawn.x+(Math.random()-.5)*2,ST.spawn.y+(Math.random()-.5)*2);P.x=sp.x;P.y=sp.y;P.vx=P.vy=0;CAM.x=P.x;CAM.y=P.y;addRadio(`Dienststelle: ${ST.name}.`,'sys')}
  if(old&&old.st==='lobby'&&M.st==='brief'){equip();addRadio('Schicht beginnt – Ausrüstung aufgefüllt.','sys')}
  if(M.mis&&M.mis.sek&&M.st==='brief'&&(!old||!old.mis||old.mis.id!==M.mis.id))sekAlarm(M.mis);
  if(M.st==='debrief'&&(!old||old.st!=='debrief'))UI.open('debrief');
  if(M.st==='lobby'&&old&&old.st==='debrief')UI.closeAll()}
function objPos(){if(!M||!M.mis){const c=myCall();return c?{x:c.x,y:c.y}:NAV?{x:NAV.x,y:NAV.y}:null}if(M.mis.car){const c=CARS.get(M.mis.car);if(c&&!c.bailed&&c.k==='sus')return{x:c.x,y:c.y}}return{x:M.mis.x,y:M.mis.y}}
function misCounts(){const r={sus:0,susDone:0,hos:0,hosDone:0,civ:0,civDone:0};for(const n of NPCS.values()){if(!isMis(n))continue;
  if(n.k==='sus'){r.sus++;if(['cuffed','dead'].includes(n.st))r.susDone++}else if(n.k==='hos'){r.hos++;if(['free','dead'].includes(n.st))r.hosDone++}else if(n.k==='civ'){r.civ++;if(['secured','dead'].includes(n.st))r.civDone++}}return r}
function scoreOf(s){s=s||{};return(s.arr||0)*100+(s.neut||0)*25+(s.res||0)*50-(s.unauth||0)*150-(s.civ||0)*200-(s.down||0)*40}
function gradeOf(sc,n){const v=sc/Math.max(1,n);return v>=180?'S':v>=120?'A':v>=70?'B':v>=30?'C':v>=0?'D':'F'}

/* ---- SEK ---- */
// Türen eines Lage-Gebäudes verschließen (Host) und nach der Lage wieder freigeben
let LOCKED=[];
function lockMission(b,p){for(const i of b.doorList){const D=DOORS[i];if(D.lk0==null)D.lk0=D.locked;if(!D.locked&&(D.ext||Math.random()<p)){D.locked=true;D.open=false;D.broken=false;LOCKED.push(i);doorChanged(D)}}}
function unlockMission(){for(const i of LOCKED){const D=DOORS[i];D.locked=D.lk0;doorChanged(D)}LOCKED=[]}
// Bereitstellungsraum: freie Stelle draußen, außer Sicht, 18–28 Einheiten vom Eingang
function stagingPoint(b){const e=b.entry;let best=null;for(let k=0;k<60;k++){const a=Math.random()*6.28,r=18+Math.random()*10;const x=e.x+Math.cos(a)*r,y=e.y+Math.sin(a)*r;
  if(!inMap(x,y)||buildingAt(x,y)||circleHits(x,y,.6))continue;const sc=(los(x,y,e.x,e.y)?5:0)+Math.abs(r-22)*.2;if(!best||sc<best.sc)best={x,y,sc}}return best?{x:best.x,y:best.y}:{x:e.x,y:e.y+12}}
// Client: SEK-Alarm – SEK-Kräfte fliegen mit dem Hubschrauber oder fahren mit den SEK-Fahrzeugen
function sekAlarm(mis){if(!isSek()){toast('🚨 SEK-Lage – Absperrung und Evakuierung, Zugriff durch das SEK'+(mis.type==='amok'?' (bei Amok: sofort eingreifen!)':''),5000);return}
  const atBase=SEKST&&dist(P.x,P.y,SEKST.entry.x,SEKST.entry.y)<40;
  toast(atBase?'🚨 SEK-ALARM – zum Hubschrauber (H-Landeplatz) oder in ein SEK-Fahrzeug':'🚨 SEK-ALARM – [J] Hubschrauber zur Abholung anfordern',6000);
  if(mis.stg)setNav(mis.stg.x,mis.stg.y,'Bereitstellungsraum')}
function sekRole(){if(!M||!M.mis||!M.mis.sek)return'';if(M.mis.type==='amok')return'Amok: Sofort eingreifen, Täter stoppen, Verletzte retten!';
  return isSek()?'SEK: Aufklären, Türen öffnen (Q bricht jede Tür), Zugriff mit Blendgranaten':'Streife: Absperren, Schaulustige fernhalten, auf das SEK warten'}
