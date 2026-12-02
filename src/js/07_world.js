/* ===================== WELT: Ereignisse, Host-Simulation, Abgleich ===================== */
const NK=['sus','civ','hos','amb','cop','med','ff','sek'],NS=['idle','alert','fight','flee','surr','stun','down','dead','cuffed','cower','secured','hostage','free','walk','panic','gone','treat','spray','dodge'],NW=['none','pistol','rifle','knife'];
const ROLES=['pas','jog','loit','drunk','thief','dealer','gaff'];
const ROLE_LABEL={drunk:'Störer',thief:'Taschendieb',dealer:'Dealer'};
const SKINS=['#f1c9a5','#d9a47a','#a86b45','#6b4429','#f5d7bd'],CLOTH=['#5b6b8c','#7a3b3b','#3b6b4a','#6b5b3b','#444','#8c7a5b','#2d4a6b','#6b3b6b','#999','#b5653a'];
const HS={}; // Host: Statistik pro Spieler
function stat(id){return HS[id]||(HS[id]={arr:0,neut:0,unauth:0,civ:0,res:0,down:0})}
function mkNpc(id,k,x,y,o){const n=Object.assign({id,k,x,y,r:'pas',a:Math.random()*6.28,st:k==='amb'?'walk':k==='hos'?'hostage':'idle',hp:100,wp:'none',sk:(Math.random()*SKINS.length)|0,cl:(Math.random()*CLOTH.length)|0,tx:x,ty:y,ta:0},o||{});NPCS.set(id,n);return n}
let COPC=null,COPF=-1,FRAME=0;
function copList(){if(COPF===FRAME&&COPC)return COPC;COPF=FRAME;const L=[];COPC=L;if(P.st!=='down')L.push({id:MYID,x:P.x,y:P.y,a:P.a,car:!!P.car,mov:P.moving});for(const p of PEERS.values())if(p.seen&&validPeer(p)&&p.st!=='down'&&now()-p.lastMv<8000)L.push({id:p.id,x:p.dx,y:p.dy,a:p.da,car:!!p.car,mov:true});return L}
function nearestCop(x,y){let d=1e9;for(const c of copList()){const e=Math.abs(c.x-x)+Math.abs(c.y-y);if(e<d)d=e}return d}
function addBlood(x,y,s){DECALS.push({k:'b',x,y,r:(s||1)*(.15+Math.random()*.2),a:Math.random()*6});if(DECALS.length>250)DECALS.shift()}
function addFx(o){o.t0=now();FX.push(o);if(FX.length>200)FX.shift()}

/* ---------- Ereignisse (alle) ---------- */
function onEvent(from,d,local){
  const t=d.t;
  if(t==='sh'){const x=d.x/100,y=d.y/100;SND.shot(d.w,x,y);addFx({k:'muz',x,y,dur:60});
    if(Array.isArray(d.L))for(const L of d.L){const ex=L[0]/100,ey=L[1]/100;addFx({k:d.w==='taser'?'taser':'tr',x,y,x2:ex,y2:ey,dur:d.w==='taser'?250:90});
      if(L[2]==='p'&&L[3]===MYID){hurtMe(+L[4]||0,from);if(+L[4]>0)addBlood(P.x,P.y)}
      else if(L[2]==='n'){const n=NPCS.get(L[3]);if(n&&d.w!=='taser'){addBlood(n.x,n.y);SND.hit(n.x,n.y)}if(n&&isHost())npcDamage(n,+L[4]||0,d.w,d.by)}
      else if(L[2]==='c'){addFx({k:'spark',x:ex,y:ey,dur:150});if(isHost())carDamage(L[3],(+L[4]||0)*.4)}
      else if(!L[2])addFx({k:'spark',x:ex,y:ey,dur:120})}
    if(isHost()){hearNoise(x,y,d.w==='taser'?4:20,d.w!=='taser');if(d.w!=='taser'&&!String(d.by||'').startsWith('n:u'))dispShot(x,y)}return}
  if(t==='mh'){if(d.p===MYID)hurtMe(+d.d||10);SND.punch(d.x/100,d.y/100);return}
  if(t==='yl'){const x=d.x/100,y=d.y/100;const src=from===MYID?P:PEERS.get(from);if(src)src.bubble={t:String(d.m||'Polizei!').slice(0,40),until:now()+1800};if(isHost())npcYell(x,y,from);return}
  if(t==='gr'){const g={k:'gren',x:d.x/100,y:d.y/100,x2:d.x2/100,y2:d.y2/100,dur:900};addFx(g);setTimeout(()=>flashBang(g.x2,g.y2,from),900);return}
  if(t==='dr'){if(isHost())hostDoor(d);return}
  if(t==='hc'){if(isHost())hostHeli(d,from);return}
  if(t==='hx'){if(inHeli())heliExit(d.r===1);return}
  if(t==='rv'){if(d.p===MYID&&P.st==='down'){P.st='ok';P.hp=45;P.downT=0;addRadio('Du wurdest versorgt. Weiter geht’s!','good')}return}
  if(t==='dn'){const p=from===MYID?null:PEERS.get(from);addRadio(`${p?p.name:'Du'}: Kollege verwundet!`,'bad');if(isHost()){stat(from).down++;dispCopDown(from)}return}
  if(t==='cp'){const c=CARS.get(d.id);if(c&&!(P.car&&P.car.id===d.id&&amDriver())){c.x=c.tx=d.x/100;c.y=c.ty=d.y/100;c.a=c.ta=d.a/100;c.v=0;c.sir=d.s===1;c.drvBy=null}return}
  if(t==='chat'){const p=from===MYID?{name:ME.name,color:ME.color}:PEERS.get(from);if(p)addRadio(`${p.name}: ${String(d.m||'').slice(0,140)}`,'chat',p.color);return}
  if(t==='radio'){if(!local||from===MYID)radioIn(d.m,d.k);return}
  if(t==='cf'){if(isHost())hostCuff(d);return}
  if(t==='cfx'){SND.cuff(d.x/100,d.y/100);return}
  if(t==='ro'){if(isHost())hostRunOver(d);return}
  if(t==='rm'){if(isHost())carDamage(d.c,+d.d||5);return}
  if(t==='cmd'){if(isHost())hostCmd(d,from);return}
  if(t==='tk'){if(isHost())hostTalk(d);return}
  if(t==='take'){if(isHost())hostTake(d);return}
  if(t==='req'){if(isHost())hostReq(d);return}
  if(t==='crash'){if(isHost())dispCrash(d.x/100,d.y/100,+d.v||5,false);return}
  if(t==='say'){onSay(d);return}
  if(t==='tkl'){const src=from===MYID?P:PEERS.get(from);if(src&&from!==MYID){src.tklT=now();if(d.n)SND.punch(d.x/100,d.y/100)}if(d.n)addFx({k:'dust',x:d.x/100,y:d.y/100,dur:400});if(isHost()&&d.n)hostTackle(d);return}
  if(t==='ml'){if(d.by!==MYID)SND.punch(d.x/100,d.y/100);if(d.by!==MYID)addFx({k:'swing',x:d.x/100,y:d.y/100,a:(d.a||0)/100,r:.8,dur:150});if(isHost()&&d.n)hostMelee(d);return}
}
function radioIn(m,k){addRadio(m,k||'radio');SND.radio();speak(String(m).replace(/^Leitstelle:\s*/,''),1.12,.95)}
function hostRadio(m,k){ev({t:'radio',m,k})}
function flashBang(x,y,from){SND.bang(x,y);addFx({k:'flash',x,y,dur:600});
  if(P.st!=='down'){const d=dist(P.x,P.y,x,y);if(d<7.5&&los(P.x,P.y,x,y)){const face=Math.abs(angDiff(P.a,Math.atan2(y-P.y,x-P.x)))<1.2;P.flashT=Math.max(P.flashT,(1-d/7.5)*(face?3.6:1.6))}}
  if(isHost())for(const n of NPCS.values()){if(n.st==='dead'||n.st==='gone'||n.st==='cuffed')continue;const d=dist(n.x,n.y,x,y);if(d<6.5&&los(n.x,n.y,x,y)){
    if(n.k==='sus'){if(['idle','alert','fight','flee','surr'].includes(n.st)){n.st='stun';n.stunT=4+Math.random()*1.5}n.morale=(n.morale||.6)-.25}
    else if(n.k==='civ'||n.k==='amb'){if(n.st!=='secured')n.st=n.k==='amb'?'panic':'cower';n.panicT=6}}}
  hearNoise(x,y,20)}

/* ---------- Host: Türen, Festnahmen, Schaden ---------- */
const DOORLOCAL=new Map();
function hostDoor(d){const D=DOORS[d.i];if(!D)return;if(d.op==='o'&&!D.locked)D.open=true;else if(d.op==='c'&&!D.broken)D.open=false;
  else if(d.op==='k'){const sek=d.by&&unitOf(d.by)==='sek';if(sek&&!D.broken){D.broken=true;D.open=true;SND.door&&0}else if(D.locked&&!D.broken){if(Math.random()<.45){D.broken=true;D.open=true}}else if(!D.broken){D.open=true;if(Math.random()<.3)D.broken=true}
    pathDoorOpen();hearNoise(D.x,D.y,10);for(const n of NPCS.values())if(n.k==='sus'&&dist(n.x,n.y,D.x,D.y)<5&&n.st==='idle'){n.st='alert';n.react=.4+Math.random()*.5}}
  doorChanged(D);sendWorld(false)}
function copPos(id){if(id===MYID)return{x:P.x,y:P.y};const p=PEERS.get(id);return p?{x:p.dx,y:p.dy}:null}
function hostCuff(d){const n=NPCS.get(d.n);const c=copPos(d.by);if(!n||!c||dist(n.x,n.y,c.x,c.y)>2.2)return;const a=npcAction(n);if(!a)return;
  if(n.k==='sus'){n.st='cuffed';n.wp='none';stat(d.by).arr++;hostRadio(`${nameOf(d.by)}: Täter festgenommen.`,'good')}
  else if(n.k==='hos'){n.st='free';stat(d.by).res++}
  else if(n.k==='civ'){n.st='secured';stat(d.by).res++}
  ev({t:'cfx',x:Math.round(n.x*100),y:Math.round(n.y*100)});WS_FORCE=true}
function nameOf(id){if(id===MYID)return ME.name;const p=PEERS.get(id);return p?p.name:(M&&M.names&&M.names[id])||'Kollege'}
function threat(n){return n.k==='sus'&&(n.st==='fight'||(n.st==='alert'&&n.wp!=='none'))&&(n.wp!=='none'||n.melee)}
function npcDamage(n,dmg,w,by){if(n.st==='dead'||n.st==='gone')return;const pid=String(by||'');const isCop=pid&&!pid.startsWith('n:');
  if(isCop){const innocent=n.k!=='sus';const unauth=n.k==='sus'&&!threat(n)&&(w!=='taser'||['surr','cuffed','down'].includes(n.st));
    if(innocent&&!n.flagged&&(w!=='taser'||n.k!=='amb')){n.flagged=1;stat(pid).civ++;hostRadio(`Leitstelle: Achtung, Unbeteiligter verletzt! Waffengebrauch prüfen.`,'bad')}
    else if(unauth&&!n.flagged){n.flagged=1;stat(pid).unauth++;hostRadio(`Leitstelle: Unverhältnismäßige Gewalt gemeldet (${nameOf(pid)}).`,'bad')}}
  if(w==='taser'){if(n.st!=='cuffed'){n.st='stun';n.stunT=5;n.morale=(n.morale||.6)-.35}WS_FORCE=true;return}
  n.hp-=dmg;n.morale=(n.morale||.6)-.25;if(n.hp<45&&!n.injCall){n.injCall=1;dispInjured(n);if(isCop&&n.k!=='sus')callAdd('gewalt',n.x,n.y,{title:'Schüsse auf Unbeteiligte'})}
  if(n.hp<=0){n.hp=0;const was=n.st;n.st='dead';if(isCop&&n.k==='sus'&&!n.flagged)stat(pid).neut++;WS_FORCE=true;return}
  if(n.k==='sus'&&(n.st==='idle'||n.st==='surr'&&!n.fake)){n.st='alert';n.react=.2}
  if(n.k==='sus'&&!n.nosurr&&n.hp<45&&Math.random()<.5&&n.st!=='cuffed'){n.st='surr';n.wp='none';n.fake=false}
  if(n.k==='civ'&&n.st!=='secured')n.st='cower';if(n.k==='amb'){n.st='panic';n.panicT=8;n.px=n.x+(Math.random()-.5);n.py=n.y}
  if(n.hp<45&&(n.k==='amb'||n.k==='civ'||n.k==='hos')){n.st='down';delete n.ord}
  WS_FORCE=true}
function hostRunOver(d){const n=NPCS.get(d.n);if(!n||n.st==='dead'||n.st==='gone')return;const v=+d.v||5;
  if(n.k==='sus'){n.hp-=v*3;if(n.hp<=0){n.hp=1}n.st='stun';n.stunT=3;WS_FORCE=true;return}
  n.hp-=v*10;dispCrash(n.x,n.y,v,true);if(!n.injCall){n.injCall=1;dispInjured(n)}if(!n.flagged){n.flagged=1;stat(d.by).civ++;hostRadio('Leitstelle: Fußgänger angefahren! Rettungsdienst ist alarmiert.','bad')}if(n.hp<=0){n.hp=0;n.st='dead'}else n.st=n.hp<45?'down':n.k==='amb'?'panic':'cower';WS_FORCE=true}
function carDamage(id,dmg){const c=CARS.get(id);if(!c||c.k!=='sus'||c.bailed)return;c.hp-=dmg;if(c.hp<=0)bailOut(c)}
function hearNoise(x,y,r,shot){for(const n of NPCS.values()){const d=dist(n.x,n.y,x,y);if(d>r)continue;
  if(n.k==='sus'&&n.st==='idle'){n.st='alert';n.react=.5+Math.random()*.7}
  else if(n.k==='civ'&&n.st==='idle')n.st=Math.random()<.4?'panic':'cower';
  else if(n.k==='amb')ambScare(n,x,y,d,r,shot!==false)}}
// Passant erschrickt: wegrennen oder Deckung suchen und abwarten
function ambScare(n,x,y,d,r,shot){if(['dead','down','stun','gone'].includes(n.st)||n.ord)return;n.thr={x,y};
  if(n.st==='panic'||n.st==='cower'){n.panicT=Math.max(n.panicT||0,shot?7:4);return}
  if(d>r*.85&&Math.random()<.5)return;
  n.rt=.2+Math.random()*.45;// Schrecksekunde
  const cov=shot&&d<r*.9&&Math.random()<(n.r==='jog'?.3:.6)?findCover(n,x,y):null;
  if(cov){n.st='cower';n.cov=cov;n.panicT=7+Math.random()*7}else{n.st='panic';n.cov=null;n.px=x;n.py=y;n.panicT=6+Math.random()*5;n.fat=0}
  n.pe=null;if(Math.random()<.45)npcSay(n,R_(shot?['Hilfe!','Die schießen!','Runter!','Weg hier!','Oh Gott!','Polizei!']:['Was war das?!','Hilfe!','Weg hier!']))}
// Deckung: nahe Stelle, die vom Schützen aus nicht einsehbar ist
function findCover(n,x,y){let best=null,bs=1e9;const a0=Math.atan2(n.y-y,n.x-x);
  for(let i=0;i<14;i++){const a=a0+(Math.random()-.5)*3.2,rr=1.2+Math.random()*5.5;const cx=n.x+Math.cos(a)*rr,cy=n.y+Math.sin(a)*rr;
    if(!walkable(cx,cy)||insideBuilding(cx,cy)!==insideBuilding(n.x,n.y))continue;if(los(x,y,cx,cy))continue;if(!clearLine(n.x,n.y,cx,cy))continue;
    const sc=rr-dist(cx,cy,x,y)*.15;if(sc<bs){bs=sc;best={x:cx,y:cy}}}
  // hinter geparkten/haltenden Autos
  if(!best)for(const c of CARS.values()){if(c.k==='heli'||Math.abs(c.x-n.x)>7||Math.abs(c.y-n.y)>7||Math.abs(c.v||0)>.5)continue;const a=Math.atan2(c.y-y,c.x-x);const cx=c.x+Math.cos(a)*1.3,cy=c.y+Math.sin(a)*1.3;if(walkable(cx,cy)){best={x:cx,y:cy};break}}
  return best}
function npcYell(x,y,from){const cops=copList();
  for(const n of NPCS.values()){if(n.st==='dead'||n.st==='gone')continue;const d=dist(n.x,n.y,x,y);if(d>12)continue;const see=los(n.x,n.y,x,y);if(!see&&d>5)continue;
    if(n.k==='sus'){if(!['idle','alert','fight','flee','stun'].includes(n.st))continue;
      const vis=cops.filter(c=>dist(c.x,c.y,n.x,n.y)<14&&los(c.x,c.y,n.x,n.y)).length;
      const aimed=cops.some(c=>dist(c.x,c.y,n.x,n.y)<10&&Math.abs(angDiff(c.a,Math.atan2(n.y-c.y,n.x-c.x)))<.25);
      const mor=n.morale==null?.6:n.morale;
      let p=(1-mor)*(.45+.18*Math.max(0,vis-1))+(aimed?.15:0)+(n.hp<60?.25:0)+(n.st==='stun'?.6:0);if(!see)p*=.5;
      if(Math.random()<p){n.st='surr';n.dropWp=n.wp;n.wp='none';n.fake=n.fakeP&&Math.random()<n.fakeP;n.surrT=0;if(n.dropWp!=='none')DECALS.push({k:'gun',x:n.x+.3,y:n.y+.2,a:Math.random()*6})}
      else{n.morale=mor-.13;if(n.st==='idle'){n.st='alert';n.react=.3+Math.random()*.4}}}
    else if(n.k==='civ'){if(n.st!=='secured')n.st='cower'}
    else if(n.k==='amb'){if(d<8){n.st='panic';n.panicT=3;n.px=x;n.py=y}}}
  WS_FORCE=true}

/* ---------- Host: Simulation ---------- */
function visibleCops(n,range,fov){const L=[];for(const c of copList()){const d=dist(n.x,n.y,c.x,c.y);if(d>range)continue;if(fov){const fa=Math.abs(angDiff(n.a,Math.atan2(c.y-n.y,c.x-n.x)));if(fa>fov&&d>2.5)continue}if(los(n.x,n.y,c.x,c.y))L.push({c,d})}L.sort((a,b)=>a.d-b.d);return L}
function turnTo(n,a,rate,dt){const d=angDiff(n.a,a);n.a+=clamp(d,-rate*dt,rate*dt);return Math.abs(d)}
function moveNpc(n,tx,ty,sp,dt){const dx=tx-n.x,dy=ty-n.y,d=Math.hypot(dx,dy);if(d<.05){n.cs=0;return true}
  // Trägheit: Menschen beschleunigen mit ~3 m/s², bremsen schneller; jeder hat sein eigenes Tempo
  if(n.sv==null)n.sv=.85+Math.random()*.3;sp*=n.sv;n.cs=n.cs||0;n.cs+=clamp(sp-n.cs,-4*dt,1.6*dt);const s=Math.min(d,n.cs*dt);n.x+=dx/d*s;n.y+=dy/d*s;
  // Tür auf dem Weg öffnen
  {const D=nearDoor(n.x+dx/d*.45,n.y+dy/d*.45,.45);if(D&&!D.open&&!D.locked&&!D.broken){D.open=true;doorChanged(D);pathDoorOpen()}}
  collideCircle(n,.2);for(const car of CARS.values())if(Math.abs(car.x-n.x)<2&&Math.abs(car.y-n.y)<2)pushOutOfCar(n,car,.2);return d<.15}
function followPath(n,gx,gy,sp,dt){if(!n.path||n.pathT<=0||n.pg!==Math.floor(gx)+','+Math.floor(gy)){n.path=findPath(n.x,n.y,gx,gy,5000);n.pathT=1.2;n.pg=Math.floor(gx)+','+Math.floor(gy);n.pi=1}
  n.pathT-=dt;if(!n.path){return moveNpc(n,gx,gy,sp,dt)}const w=n.path[Math.min(n.pi,n.path.length-1)];if(!w)return true;n.a=Math.atan2(w.y-n.y,w.x-n.x);if(moveNpc(n,w.x,w.y,sp,dt)){n.pi++;if(n.pi>=n.path.length)return true}return false}
function npcShoot(n,c){const W=n.wp==='rifle'?{rof:.14,burst:3,pause:1.1,dmg:18}:{rof:.6,burst:1,pause:.25,dmg:20};
  const dd=dist(n.x,n.y,c.x,c.y);const diff=M&&M.cfg?M.cfg.diff:1;let hp=[.28,.4,.55][diff]*clamp(1.15-dd/22,.2,1)*(c.mov?.75:1)*(c.car?.6:1);
  const hit=Math.random()<hp;const a=Math.atan2(c.y-n.y,c.x-n.x)+(hit?0:(Math.random()-.5)*.35);const dx=Math.cos(a),dy=Math.sin(a);const wall=raycast(n.x,n.y,dx,dy,26,1);
  let L;if(hit&&wall.d>dd-.3)L=[Math.round(c.x*100),Math.round(c.y*100),c.npc?'n':'p',c.id,W.dmg];else{let best=wall.d,hn=null;for(const o of NPCS.values()){if(o===n||o.st==='gone'||o.st==='dead')continue;const t=rayCircle(n.x,n.y,dx,dy,o.x,o.y,.24);if(t!=null&&t<best){best=t;hn=o}}
    L=[Math.round((n.x+dx*best)*100),Math.round((n.y+dy*best)*100),hn?'n':'',hn?hn.id:'',hn?W.dmg:0]}
  const msg={t:'sh',w:n.wp==='rifle'?'mp5':'pistol',x:Math.round((n.x+Math.cos(n.a)*.4)*100),y:Math.round((n.y+Math.sin(n.a)*.4)*100),L:[L]};msg.by='n:'+n.id;if(ROOM)ROOM.ev(msg);onEvent('n:'+n.id,msg,true);
  n.burst=(n.burst||0)+1;if(n.burst>=W.burst){n.burst=0;n.fireT=W.pause+Math.random()*.5}else n.fireT=W.rof}
function simNpc(n,dt){
  if(n.unit)return simCrew(n,dt);
  if(n.ord&&ordTick(n,dt))return;
  if(n.st==='dead'||n.st==='gone'||n.st==='cuffed'||n.st==='free'||n.st==='secured'||n.st==='hostage')return;
  if(n.morale==null)n.morale=n.k==='sus'?.6:.3;
  if(n.st==='stun'){n.stunT-=dt;if(n.stunT<=0){n.st=(n.k==='sus'&&!n.nosurr&&(n.morale<.55||n.wp==='none'))?'surr':n.k==='sus'?'alert':'cower';if(n.st==='surr'){n.dropWp=n.wp;n.wp='none'}n.react=.4}return}
  if(n.k==='amb')return simAmb(n,dt);
  if(n.k==='civ'){if(n.st==='panic'){n.panicT=(n.panicT||4)-dt;const ex=n.exit||(n.exit=n.b!=null&&BLDS[n.b].entry?BLDS[n.b].entry:{x:n.x,y:n.y});if(followPath(n,ex.x,ex.y,2.3,dt)||n.panicT<-6)n.st='cower'}return}
  // Verdächtige
  const diff=M&&M.cfg?M.cfg.diff:1;
  if(n.st==='surr'){n.surrT=(n.surrT||0)+dt;if(n.fake&&n.surrT>3){const near=copList().filter(c=>dist(c.x,c.y,n.x,n.y)<7);const watched=near.some(c=>Math.abs(angDiff(c.a,Math.atan2(n.y-c.y,n.x-c.x)))<.5);if(!watched&&Math.random()<dt*.4){n.st='fight';n.wp=n.dropWp||'pistol';n.fake=false;n.fireT=.4}}return}
  const vis=visibleCops(n,18,n.st==='idle'?1.2:Math.PI);let tgt=vis[0];
  if(!tgt&&UNITS.size&&n.st!=='idle'){let bo=null,bd=18;for(const o of NPCS.values()){if(!o.unit||o.st==='dead'||(o.k!=='cop'&&o.k!=='sek'))continue;const d=dist(o.x,o.y,n.x,n.y);if(d<bd&&los(n.x,n.y,o.x,o.y)){bd=d;bo=o}}if(bo)tgt={c:{id:bo.id,x:bo.x,y:bo.y,mov:true,npc:1},d:bd}}
  if(n.amok&&amokTick(n,tgt,dt))return;
  if(n.sleep&&n.st==='idle'){if(tgt&&tgt.d<4&&Math.random()<dt*.6){n.sleep=0;n.st='alert';n.react=1.2}return}
  if(n.st==='idle'){if(n.wander==null||n.wander<0){n.wander=2+Math.random()*4;n.wa=Math.random()*6.28}n.wander-=dt;n.a=lerp(n.a,n.a+angDiff(n.a,n.wa),dt*2);
    if(tgt){n.st='alert';n.react=([1.1,.8,.55][diff])*(.7+Math.random()*.6)}return}
  if(n.st==='alert'){if(tgt){turnTo(n,Math.atan2(tgt.c.y-n.y,tgt.c.x-n.x),5,dt);n.lastX=tgt.c.x;n.lastY=tgt.c.y;n.lost=0;n.react-=dt;
      if(n.react<=0){if(n.wp==='none'&&!n.melee)n.st='flee';else if(n.wp==='none'||n.wp==='knife')n.st=n.morale<.35?'flee':'fight';else n.st='fight';n.fireT=.2}}
    else{n.lost=(n.lost||0)+dt;if(n.lost>8)n.st='idle'}return}
  if(n.st==='fight'){if(!n.nosurr&&n.morale<.15&&Math.random()<dt*.5){n.st='flee';return}
    const ranged=n.wp==='pistol'||n.wp==='rifle';
    if(tgt){n.lastX=tgt.c.x;n.lastY=tgt.c.y;n.lost=0;const al=turnTo(n,Math.atan2(tgt.c.y-n.y,tgt.c.x-n.x),ranged?4:6,dt);
      if(ranged){n.fireT=(n.fireT||0)-dt;if(al<.15&&n.fireT<=0)npcShoot(n,tgt.c);if(tgt.d>14)followPath(n,tgt.c.x,tgt.c.y,1.2,dt)}
      else{if(tgt.d>.85)moveNpc(n,tgt.c.x,tgt.c.y,2.6,dt);else{n.fireT=(n.fireT||0)-dt;if(n.fireT<=0){n.fireT=.9;const d={t:'mh',p:tgt.c.id,d:n.wp==='knife'?22:11,x:Math.round(n.x*100),y:Math.round(n.y*100)};d.by='n:'+n.id;if(ROOM)ROOM.ev(d);onEvent('n:'+n.id,d,true)}}}}
    else{n.lost=(n.lost||0)+dt;if(n.lastX!=null&&n.lost<6)followPath(n,n.lastX,n.lastY,ranged?1.1:1.9,dt);else if(n.lost>10)n.st='alert'}return}
  if(n.st==='flee'){if(!n.fleeTo){for(let k=0;k<30;k++){const x=3+Math.random()*(MW-6),y=3+Math.random()*(MH-6);if(!insideBuilding(x,y)&&dist(x,y,n.x,n.y)>22&&walkable(x,y)){n.fleeTo={x,y};break}}if(!n.fleeTo)n.fleeTo={x:n.x,y:n.y}}
    const done=followPath(n,n.fleeTo.x,n.fleeTo.y,2.8*(n.hp<60?.75:1),dt);
    if(done){const near=copList().some(c=>dist(c.x,c.y,n.x,n.y)<12);if(near){n.st='surr';n.dropWp=n.wp;n.wp='none'}else n.fleeTo=null}
    if(tgt&&tgt.d<2.2&&Math.random()<dt*.8&&n.wp==='none'){n.st='surr'}return}
}
// Passanten laufen um ihren Block
/* ---- Passanten: laufen auf Gehwegen und Fußwegen des echten Wegenetzes ---- */
function pedOff(e,side){return e.car||e.cls===5?side*(e.hw+.5):e.cls===9?side*(.4+Math.random()*1.6):side*.15}
function pedEnter(n,e,dir){n.pe=e.i;n.pd=dir;if(!n.side)n.side=Math.random()<.5?1:-1;n.pw=edgeWps(e,dir,pedOff(e,n.side));n.pi=1}
function pedNext(n){const e=RE[n.pe];const node=edgeEnd(e,n.pd);const c=RADJ[node].map(i=>RE[i]).filter(x=>x.i!==e.i&&x.cls!==6);
  const x=c.length?pick(c):e;pedEnter(n,x,x===e?-n.pd:(x.a===node?1:-1));if(x===e)n.side=-n.side}
function simAmb(n,dt){if(n.st==='dead'||n.st==='down')return;
  if(n.rt>0){n.rt-=dt;if(n.thr)turnTo(n,Math.atan2(n.thr.y-n.y,n.thr.x-n.x),8,dt);return}
  if(n.st==='dodge'){const D=n.dodge;if(!D){n.st='walk';return}D.t-=dt;n.a=Math.atan2(D.y-n.y,D.x-n.x);const ox=n.x,oy=n.y;const done=moveNpc(n,D.x,D.y,3.3,dt);
    if(done||D.t<=0||Math.hypot(n.x-ox,n.y-oy)<dt*.2){n.dodge=null;n.st='walk';n.cs=1;if(D.car&&Math.random()<.55)npcSay(n,R_(['Ey! Pass doch auf!','Spinnst du?!','Idiot!','Hey!','Wahnsinn…','Geht’s noch?!']))}return}
  if(n.st==='panic'){n.panicT-=dt;n.fat=(n.fat||0)+dt;const T=n.thr||{x:n.px||n.x,y:n.py||n.y};
    if(n.fa==null||n.faT<=0){n.fa=Math.atan2(n.y-T.y,n.x-T.x)+(Math.random()-.5)*.8;n.faT=1+Math.random()*1.5}n.faT-=dt;
    const tx=n.x+Math.cos(n.fa)*2,ty=n.y+Math.sin(n.fa)*2;n.a=n.fa;const ox=n.x,oy=n.y;
    const sp=(n.r==='jog'?3.2:n.r==='drunk'?1.6:2.9)*clamp(1.15-n.fat*.05,.55,1);moveNpc(n,tx,ty,sp,dt);
    if(Math.hypot(n.x-ox,n.y-oy)<sp*dt*.25){n.fa+=(Math.random()<.5?1:-1)*(1+Math.random());n.faT=.8}
    if(n.panicT<=0&&dist(n.x,n.y,T.x,T.y)>16){n.st='walk';n.pe=null;n.thr=null;n.fa=null}else if(n.panicT<-12){n.st='walk';n.pe=null;n.thr=null}return}
  if(n.st==='cower'){if(n.cov){const C=n.cov;n.a=Math.atan2(C.y-n.y,C.x-n.x);const ox=n.x,oy=n.y;if(moveNpc(n,C.x,C.y,3,dt)||(Math.hypot(n.x-ox,n.y-oy)<dt*.2&&n.cs>.5)){n.cov=null;n.covd=1}return}
    n.panicT=(n.panicT||3)-dt;if(n.thr){n.lkT=(n.lkT||0)-dt;if(n.lkT<=0){n.lkT=1.5+Math.random()*2.5;n.la=Math.atan2(n.thr.y-n.y,n.thr.x-n.x)+(Math.random()<.5?0:Math.PI)}n.a+=angDiff(n.a,n.la||n.a)*Math.min(1,dt*3)}
    if(n.panicT<=0){n.st='walk';n.pe=null;n.thr=null;n.covd=0;if(Math.random()<.25)npcSay(n,R_(['Ist es vorbei?','Puh…','Ich muss hier weg.']))}return}
  if(n.r==='gaff'||n.r==='loit'||n.r==='dealer'){const h=n.home||(n.home={x:n.x,y:n.y});if(dist(n.x,n.y,h.x,h.y)>.6){n.a=Math.atan2(h.y-n.y,h.x-n.x);moveNpc(n,h.x,h.y,.65,dt);return}
    if(n.r==='gaff'&&n.look){n.a+=angDiff(n.a,Math.atan2(n.look.y-n.y,n.look.x-n.x))*Math.min(1,dt*2)}else{n.lt=(n.lt||0)-dt;if(n.lt<=0){n.lt=2+Math.random()*5;n.la=Math.random()*6.28}n.a+=angDiff(n.a,n.la||0)*Math.min(1,dt*2)}return}
  if(n.pe==null){const ne=nearestEdge(n.x,n.y,null,16);if(!ne){n.r='loit';return}const e=ne.e;pedEnter(n,e,Math.random()<.5?1:-1);
    let bk=1,bd=1e9;n.pw.forEach((p,k)=>{const d=dist(n.x,n.y,p[0],p[1]);if(d<bd){bd=d;bk=k}});n.pi=Math.max(1,bk)}
  const p=n.pw[n.pi];let sp=n.r==='jog'?1.5:n.r==='drunk'?.4:.62+((n.sk%3)*.05);
  let tx=p[0],ty=p[1];if(n.r==='drunk'){const w=Math.sin(now()/600+n.sk*3);tx+=w*.4;ty+=w*.4}
  n.a=Math.atan2(ty-n.y,tx-n.x);const ox=n.x,oy=n.y;
  if(n.cross!=null&&n.pi===0&&dist(n.x,n.y,p[0],p[1])>1.5&&!pedMayCross(n,n.cross,p[0],p[1])){n.cs=0;n.a=Math.atan2(p[1]-n.y,p[0]-n.x);return}
  if(moveNpc(n,tx,ty,sp,dt)||dist(n.x,n.y,p[0],p[1])<.45){n.pi++;n.cross=null;if(n.pi>=n.pw.length){const node=edgeEnd(RE[n.pe],n.pd);pedNext(n);if(SIGS.has(node)){n.pi=0;n.cross=node}}}
  // hängt fest (Wand/Ecke)? → umdrehen
  n.stk=(Math.hypot(n.x-ox,n.y-oy)<sp*dt*.2)?(n.stk||0)+dt:0;if(n.stk>2){n.stk=0;n.pd=-n.pd;pedEnter(n,RE[n.pe],n.pd)}}
// Bevölkerung entsteht rund um die Polizisten und verschwindet weit weg (die Stadt ist groß)
const AMB_N=140,TRAF_N=28;let AMBC=0,TRC=0;
function rollRole(){const r=Math.random();return r<.5?'pas':r<.6?'jog':r<.72?'loit':r<.84?'drunk':r<.94?'thief':'dealer'}
function spawnPoint(minD,maxD,carOnly){const cops=copList();if(!cops.length)return null;
  for(let t=0;t<12;t++){const c=pick(cops);const a=Math.random()*6.28,r=minD+Math.random()*(maxD-minD);const x=c.x+Math.cos(a)*r,y=c.y+Math.sin(a)*r;if(!inMap(x|0,y|0))continue;
    const ne=nearestEdge(x,y,carOnly?(e=>e.car):(e=>e.cls!==6),20);if(!ne)continue;if(nearestCop(x,y)<minD*.8)continue;return ne.e}return null}
function spawnAmb(){const e=spawnPoint(24,70,false);if(!e)return null;const role=rollRole();
  const dir=Math.random()<.5?1:-1;const n0={side:Math.random()<.5?1:-1};const wps=edgeWps(e,dir,pedOff(e,n0.side));const k=Math.floor(Math.random()*wps.length);let x=wps[k][0],y=wps[k][1];
  if(role==='loit'||role==='dealer'){const a=Math.random()*6.28;for(let q=0;q<10;q++){const xx=x+Math.cos(a+q)*(2+q*.4),yy=y+Math.sin(a+q)*(2+q*.4);if(inMap(xx,yy)&&!buildingAt(xx,yy)&&!circleHits(xx,yy,.25)){x=xx;y=yy;break}}}
  if(!walkable(x,y)||circleHits(x,y,.22))return null;
  const n=mkNpc('a'+(AMBC++),'amb',x,y,{r:role});n.side=n0.side;if(role!=='loit'&&role!=='dealer'){pedEnter(n,e,dir);n.pi=Math.min(wps.length-1,k+1)}
  if(role==='jog')n.cl=[0,1,2,7][(Math.random()*4)|0];if(role==='dealer')n.cl=4;return n}
// Nebeneinsätze: Störer, Taschendiebe, Dealer aus der Menge
const INCS=new Map();let INC_T=25;
const INC_DEF={drunk:{t:'Ruhestörung, Person pöbelt Passanten an',mor:.35,melee:1},thief:{t:'Taschendiebstahl, Täter auf der Flucht',mor:.22,melee:0},dealer:{t:'Verdacht auf Drogenhandel',mor:.5,melee:1}};
function incTick(dt){INC_T-=dt;for(const[id,inc]of INCS){const n=NPCS.get(id);if(!n||['cuffed','dead','gone'].includes(n.st)){INCS.delete(id);if(n&&n.st==='cuffed')hostRadio(`Leitstelle: Nebeneinsatz „${inc.t}“ erledigt.`,'good')}else{inc.x=n.x;inc.y=n.y}}
  if(INC_T>0)return;INC_T=(M&&M.st==='active'?70:40)+Math.random()*40;if(INCS.size>=3||(M&&M.st==='debrief'))return;
  const cands=[...NPCS.values()].filter(n=>n.k==='amb'&&INC_DEF[n.r]&&n.st!=='dead'&&n.st!=='panic').filter(n=>{const d=nearestCop(n.x,n.y);return d>12&&d<75});
  const n=pick(cands);if(!n)return;const D=INC_DEF[n.r];n.k='sus';n.st='idle';n.wp=n.r==='dealer'&&Math.random()<.45?'knife':'none';n.melee=!!D.melee;n.morale=D.mor+(Math.random()-.5)*.15;n.fakeP=0;n.inc=n.r;
  INCS.set(n.id,{t:D.t,x:n.x,y:n.y,r:n.r});hostRadio(`Leitstelle: Nebeneinsatz – ${D.t}, ${streetName(n.x,n.y)}. Wer ist frei?`,'radio');WS_FORCE=true}
let POP_T=0;
function popTick(dt){POP_T-=dt;if(POP_T>0)return;POP_T=1;if(!copList().length)return;let amb=0,cars=0;
  for(const n of[...NPCS.values()]){if(n.id[0]!=='a')continue;const d=nearestCop(n.x,n.y);
    if((n.st==='dead'||n.st==='cuffed')&&!n.injCall){n.goneT=(n.goneT||0)+1;if(n.goneT>30&&d>25){removeNpc(n.id);continue}}
    if(n.k==='amb'&&d>95&&!INCS.has(n.id)&&!n.injCall){removeNpc(n.id);continue}if(n.k==='amb')amb++}
  for(const c of[...CARS.values()]){if(c.k!=='civ')continue;if(nearestCop(c.x,c.y)>120){removeCar(c.id);continue}cars++}
  for(let k=0;k<8&&amb<AMB_N;k++)if(spawnAmb())amb++;
  for(let k=0;k<4&&cars<TRAF_N;k++)if(spawnCar('t'+(TRC++),'civ',32,95))cars++}

/* ---- Verkehr auf dem echten Straßennetz (Rechtsverkehr) ---- */
function laneOff(e){return e.ow?0:Math.max(.55,e.hw*.5)}
function carEnter(c,e,dir){c.e=e.i;c.dir=dir;c.wps=edgeWps(e,dir,laneOff(e));c.pi=1;c.nx=null}
function carOptions(c){const e=RE[c.e];const node=edgeEnd(e,c.dir);return RADJ[node].map(i=>RE[i]).filter(x=>x.car&&x.i!==e.i).map(x=>({e:x,dir:x.a===node?1:-1})).filter(o=>!(o.e.ow===1&&o.dir!==1)&&!(o.e.ow===-1&&o.dir!==-1))}
function carChooseNext(c){const e=RE[c.e];if(c.route){if(c.route.length){c.nx=c.route.shift();return}
    // Route zu Ende: wenn noch weit weg, die Abzweigung nehmen, die näher ans Ziel führt
    if(c.goal&&dist(c.x,c.y,c.goal.x,c.goal.y)>12&&(c.greedy=(c.greedy||0)+1)<25){let opts=RADJ[edgeEnd(e,c.dir)].map(i=>RE[i]).filter(x=>x.car&&x.i!==e.i).map(x=>({e:x,dir:x.a===edgeEnd(e,c.dir)?1:-1}));if(opts.length){opts.sort((a,b)=>{const A=RN[edgeEnd(a.e,a.dir)],B=RN[edgeEnd(b.e,b.dir)];return dist(A.x,A.y,c.goal.x,c.goal.y)-dist(B.x,B.y,c.goal.x,c.goal.y)});const B0=RN[edgeEnd(opts[0].e,opts[0].dir)];if(dist(B0.x,B0.y,c.goal.x,c.goal.y)<dist(c.x,c.y,c.goal.x,c.goal.y)-1){c.nx=opts[0];return}}}
    c.routeEnd=true;c.nx={e,dir:-c.dir};return}let opts=carOptions(c);if(!opts.length){c.nx={e,dir:-c.dir};return}
  const h=edgeEndDir(e,c.dir);
  if(c.k==='sus'&&c.flee){const cops=copList();let best=-1e9,bo=opts[0];for(const o of opts){const end=RN[edgeEnd(o.e,o.dir)];const sc=Math.min(...cops.map(p=>dist(p.x,p.y,end.x,end.y)),999)+Math.random()*8;if(sc>best){best=sc;bo=o}}c.nx=bo;return}
  let tot=0;const w=opts.map(o=>{const a=Math.abs(angDiff(h,edgeStartDir(o.e,o.dir)));const v=(a<.4?3:a<1.8?1.2:.3)*(o.e.cls<=2?1.4:1);tot+=v;return v});let r=Math.random()*tot;for(let k=0;k<opts.length;k++){r-=w[k];if(r<=0){c.nx=opts[k];return}}c.nx=opts[0]}
function spawnCar(id,k,minD,maxD){const e=spawnPoint(minD,maxD,true);if(!e)return null;const dir=e.ow===1?1:e.ow===-1?-1:(Math.random()<.5?1:-1);const wps=edgeWps(e,dir,laneOff(e));
  const q=Math.floor(Math.random()*(wps.length-1));const t=Math.random();const x=lerp(wps[q][0],wps[q+1][0],t),y=lerp(wps[q][1],wps[q+1][1],t);
  for(const o of CARS.values())if(Math.abs(o.x-x)<6&&Math.abs(o.y-y)<6)return null;
  const c=mkCar(id,k,x,y,Math.atan2(wps[q+1][1]-wps[q][1],wps[q+1][0]-wps[q][0]),k==='sus'?'#2b2b33':pick(['#c0392b','#2c7be5','#e8e8e8','#222','#7f8c8d','#f1c40f','#16a085','#8e5a2b','#e8e8e8','#222']));
  carEnter(c,e,dir);c.pi=q+1;c.v=CLS_SPEED[e.cls]*.8;return c}
function simTraffic(c,dt){
  if(c.bailed){c.v*=Math.max(0,1-dt*3);return}
  if(c.e==null){const ne=nearestEdge(c.x,c.y,e=>e.car,30);if(!ne)return;const e=ne.e;const d1=Math.abs(angDiff(c.a,edgeStartDir(e,1)));carEnter(c,e,e.ow===1?1:e.ow===-1?-1:d1<1.57?1:-1);
    let bk=1,bd=1e9;c.wps.forEach((p,k)=>{const d=dist(c.x,c.y,p[0],p[1]);if(d<bd){bd=d;bk=k}});c.pi=Math.min(c.wps.length-1,bk+1)}
  const sus=c.k==='sus',fl=sus&&c.flee;if(c.cv==null)c.cv=.9+Math.random()*.2;const e=RE[c.e];
  if(!c.nx)carChooseNext(c);
  let wp=c.wps[c.pi];const prv=c.wps[c.pi-1]||[c.x,c.y];const passed=((wp[0]-prv[0])*(wp[0]-c.x)+(wp[1]-prv[1])*(wp[1]-c.y))<0;if(dist(c.x,c.y,wp[0],wp[1])<1.4||passed){c.pi++;if(c.pi>=c.wps.length){const nx=c.nx;carEnter(c,nx.e,nx.dir);c.pi=1}wp=c.wps[c.pi]}
  const E2=RE[c.e];
  // Tempo: Straßenklasse, vorausschauend vor Kurven bremsen
  const cruise=fl?Math.max(12,CLS_SPEED[E2.cls]*1.8):c.sir?Math.max(9,CLS_SPEED[E2.cls]*1.6):CLS_SPEED[E2.cls]*c.cv;
  let dEnd=dist(c.x,c.y,wp[0],wp[1]);for(let k=c.pi+1;k<c.wps.length;k++)dEnd+=dist(c.wps[k-1][0],c.wps[k-1][1],c.wps[k][0],c.wps[k][1]);
  let vt=cruise;if(c.nx){const a=Math.abs(angDiff(edgeEndDir(E2,c.dir),edgeStartDir(c.nx.e,c.nx.dir)));const nc=fl?Math.max(12,CLS_SPEED[c.nx.e.cls]*1.8):CLS_SPEED[c.nx.e.cls]*c.cv;vt=a<.35?nc:a<1.2?Math.min(nc,(fl?7:c.sir?5.5:4)):Math.min(nc,fl?4.5:c.sir?3.5:2.3)}
  let tgtV=Math.min(cruise,Math.sqrt(vt*vt+2*(fl?3.5:2.2)*Math.max(0,dEnd-1.5)),trafficLimit(c,E2,dEnd));
  // Kurvenfahrt innerhalb einer Kante
  if(c.pi+1<c.wps.length){const a=Math.abs(angDiff(Math.atan2(wp[1]-c.y,wp[0]-c.x),Math.atan2(c.wps[c.pi+1][1]-wp[1],c.wps[c.pi+1][0]-wp[0])));if(a>.6)tgtV=Math.min(tgtV,Math.sqrt((fl?4:2.5)**2+2*2.2*Math.max(0,dist(c.x,c.y,wp[0],wp[1])-1)))}
  const fx=Math.cos(c.a),fy=Math.sin(c.a);let off=0;
  if(!fl){let gap=1e9;const narrow=c.sir?-.3:0;const chk=(x,y,r)=>{const dx=x-c.x,dy=y-c.y;const f=dx*fx+dy*fy,s2=-dx*fy+dy*fx;if(f>.8&&f<14&&Math.abs(s2)<.85+r+narrow&&f<gap)gap=f};
    for(const o of CARS.values()){if(o===c||o.k==='heli'||Math.abs(o.x-c.x)>14||Math.abs(o.y-c.y)>14)continue;chk(o.x,o.y,.45);
      if(o.sir&&o.k!=='heli'&&!c.sir){const dx=o.x-c.x,dy=o.y-c.y;const f=dx*fx+dy*fy,s2=-dx*fy+dy*fx;if(f<-1&&f>-15&&Math.abs(s2)<2.5)c.yldT=2.5}}
    for(const p of copList())if(!p.car)chk(p.x,p.y,.3);
    for(const n of NPCS.values())if(Math.abs(n.x-c.x)<6&&Math.abs(n.y-c.y)<6&&n.st!=='gone'&&n.st!=='dead')chk(n.x,n.y,.3);
    const free=gap-3;tgtV=Math.min(tgtV,free<=0?0:Math.sqrt(2*3*free));
    if(gap<3.4){c.waitT=(c.waitT||0)+dt;if(c.waitT>6)tgtV=Math.max(tgtV,1.2)}else c.waitT=Math.max(0,(c.waitT||0)-dt);
    if(c.sir&&c.waitT>1.2){tgtV=Math.max(tgtV,4);off=-1.4}
    c.yldT=Math.max(0,(c.yldT||0)-dt);if(c.yldT>0){tgtV=Math.min(tgtV,1.4);off=.7}}
  const bk=tgtV<c.v-1.5?5:3.2;c.v+=clamp(tgtV-c.v,-bk*dt,(fl?2.6:1.4)*dt);if(c.v<0)c.v=0;
  const tx=wp[0]-fy*off,ty=wp[1]+fx*off;const want=Math.atan2(ty-c.y,tx-c.x);
  // Einspurmodell: Wenderadius ≥ 2,6 Einheiten (≈ 5,3 m), Querbeschleunigung ≤ ~4 m/s²
  const wmax=Math.min(c.v/2.6,(fl?3.5:2)/Math.max(c.v,.5));c.a+=clamp(angDiff(c.a,want),-wmax*dt,wmax*dt);
  c.x+=Math.cos(c.a)*c.v*dt;c.y+=Math.sin(c.a)*c.v*dt;
  for(const o of CARS.values()){if(o===c||o.k==='heli'||Math.abs(o.x-c.x)>3||Math.abs(o.y-c.y)>3)continue;const h=carCarOverlap(c,o);if(h){c.x+=h.nx*h.d*.6;c.y+=h.ny*h.d*.6}}
  if(sus&&c.flee){for(const n of NPCS.values()){if(n.st==='dead'||n.st==='gone'||Math.abs(n.x-c.x)>3||Math.abs(n.y-c.y)>3)continue;if(pointInCar(n.x,n.y,c,.2)&&c.v>2){n.hp-=c.v*8;if(n.hp<=0){n.hp=0;n.st='dead'}else if(n.k==='amb'){n.st='panic';n.panicT=4}}}
    const cops=copList();const near=cops.some(p=>dist(p.x,p.y,c.x,c.y)<9);if(c.v<1.5&&near){c.stuckT=(c.stuckT||0)+dt;if(c.stuckT>3)bailOut(c)}else c.stuckT=0}
  else if(sus&&!c.flee){if(copList().some(p=>dist(p.x,p.y,c.x,c.y)<26)){c.flee=true;c.nx=null;hostRadio('Leitstelle: Fahrzeug flüchtet! Verfolgung aufnehmen, Martinshorn an.','radio')}}
}
function bailOut(c){if(c.bailed)return;c.bailed=true;c.v=0;const m=M&&M.mis;const n0=c.crew||2;
  for(let k=0;k<n0;k++){const ca=Math.cos(c.a),sa=Math.sin(c.a);const s=k?1:-1;const p=freeSpot(c.x-sa*1.3*s,c.y+ca*1.3*s,.3);
    const n=mkNpc('m'+(M?M.n:0)+'_c'+k,'sus',p.x,p.y,{st:'flee',wp:k===0&&(M&&M.cfg.diff>0)?'pistol':'none',mis:m?m.id:'',morale:.45});n.fakeP=M&&M.cfg.diff===2?.2:0}
  hostRadio('Leitstelle: Täter verlassen das Fahrzeug und flüchten zu Fuß!','radio');WS_FORCE=true}

/* ---------- Host: Weltzustand senden ---------- */
let WS_T=0,WS_TICK=0,WS_FORCE=false;let WS_MKEY='';const KNOWN=new Map(),KNOWNC=new Map();
const NEAR_R=34;
function npcFull(n){return[n.id,NK.indexOf(n.k),Math.round(n.x*10),Math.round(n.y*10),Math.round(n.a*10),NS.indexOf(n.st),Math.round(n.hp),NW.indexOf(n.wp),n.sk,n.cl,ROLES.indexOf(n.r)]}
const DOOR_CHG=new Set(),DOOR_ND=new Set();
function doorChanged(D){DOOR_CHG.add(D.i);if(D.lk0==null)D.lk0=D.locked;if(D.open||D.broken||D.locked!==D.lk0)DOOR_ND.add(D.i);else DOOR_ND.delete(D.i)}
function doorRows(ids){const r=[];for(const i of ids){const D=DOORS[i];r.push(i,D.broken?2:D.open?1:(D.lk0!=null&&D.locked!==D.lk0)?(D.locked?3:4):0)}return r}
function peerPos(id){const p=PEERS.get(id);const st=curStation();return p&&p.seen?{x:p.dx,y:p.dy}:{x:st.spawn.x,y:st.spawn.y}}
function sendWorld(full,target){if(!ROOM)return;WS_TICK++;const amb=WS_TICK%3===0;
  const com={};if(WS_RM.length)com.rm=WS_RM.splice(0);
  if(full||WS_TICK%10===0){const pc=[];for(const c of CARS.values())if(c.k==='pol'&&!carOccupants(c.id)[0])pc.push([c.id,Math.round(c.x*100),Math.round(c.y*100),Math.round(c.a*100),c.sir?1:0]);com.pc=pc}
  if(DOOR_CHG.size){com.dd=doorRows(DOOR_CHG);DOOR_CHG.clear()}
  com.ht=Date.now();{const h=heliRow();if(h)com.hl=h}if(FIRES.size||WS_TICK%10===0)com.fi=[...FIRES.values()].map(f=>[f.id,Math.round(f.x*10),Math.round(f.y*10),Math.round(f.hp)]);
  if(full||WS_TICK%10===0||WS_FORCE){com.ca=CALLS.filter(c=>c.st!=='erledigt'||Date.now()-c.tEnd<120000).map(c=>({id:c.id,typ:c.typ,p:c.p,x:Math.round(c.x),y:Math.round(c.y),title:c.title,addr:c.addr,st:c.st,units:c.units,players:c.players,t0:c.t0}));com.un=[...UNITS.values()].map(u=>({id:u.id,kind:u.kind,name:u.name,st:u.st}))}
  if(M){M.sc=HS;const mk=JSON.stringify(M);if(full||mk!==WS_MKEY||WS_TICK%20===0){com.m=M;WS_MKEY=mk}}
  if(full||WS_TICK%10===0){com.inc=[...INCS].map(([id,v])=>[id,v.r,Math.round(v.x*10),Math.round(v.y*10)])}
  const ids=target?[target]:ROOM.peerIds();
  for(const pid of ids){const pos=peerPos(pid);let K=KNOWN.get(pid);if(!K||full){K=new Map();KNOWN.set(pid,K)}let KC=KNOWNC.get(pid);if(!KC||full){KC=new Map();KNOWNC.set(pid,KC)}
    const d=Object.assign({},com);if(full){d.f=1;d.dd=doorRows(DOOR_ND);d.dfull=1}const rows=[];
    for(const n of NPCS.values()){const imp=n.id[0]==='m'||n.k==='sus'||n.id[0]==='u';const near=Math.abs(n.x-pos.x)<NEAR_R&&Math.abs(n.y-pos.y)<NEAR_R*.8;if(!imp&&!near)continue;
      const known=K.has(n.id);if(known&&!imp&&!amb&&!full)continue;
      const r=npcFull(n);const key=r.slice(1,8).join(',');if(known&&K.get(n.id)===key)continue;K.set(n.id,key);rows.push(known?r.slice(0,8):r)}
    if(rows.length)d.n=rows;
    if(full||amb||UNITS.size){const t=[];for(const c of CARS.values()){if(c.k==='pol'||c.tr)continue;if(c.k==='civ'&&!amb&&!full)continue;if(c.k==='civ'&&(Math.abs(c.x-pos.x)>42||Math.abs(c.y-pos.y)>34))continue;
      const key=[Math.round(c.x*10),Math.round(c.y*10),Math.round(c.a*100),Math.round(c.v*10),c.sir?1:0,Math.round(c.hp||100)].join(',');if(!full&&KC.get(c.id)===key&&!c.v)continue;KC.set(c.id,key);t.push([c.id,KCAR.indexOf(c.k),Math.round(c.x*10),Math.round(c.y*10),Math.round(c.a*100),Math.round(c.v*10),c.col,c.sir?1:0,Math.round(c.hp||100)])}if(t.length)d.t=t}
    if(Object.keys(d).length>(full?1:0))ROOM.ws(d,pid)}
  for(const[pid]of KNOWN)if(!ROOM.peerIds().includes(pid)){KNOWN.delete(pid);KNOWNC.delete(pid)}}
const WS_RM=[];
function removeNpc(id){NPCS.delete(id);for(const K of KNOWN.values())K.delete(id);WS_RM.push(id)}
function removeCar(id){CARS.delete(id);for(const K of KNOWNC.values())K.delete(id);WS_RM.push(id)}
let INCV=[];
function onWorld(d){
  if(typeof d.ht==='number'){const off=d.ht-Date.now();HOST_DT=Math.abs(HOST_DT-off)>3000?off:HOST_DT*.9+off*.1}
  if(Array.isArray(d.n)){const seen=new Set();for(const r of d.n){if(!Array.isArray(r)||typeof r[0]!=='string')continue;seen.add(r[0]);let n=NPCS.get(r[0]);const x=r[2]/10,y=r[3]/10;
    if(!n){n=mkNpc(r[0],NK[r[1]]||'amb',x,y);n.a=r[4]/10}
    const st=NS[r[5]]||'idle';if(st!==n.st&&st==='dead')addBlood(n.x,n.y,1.6);
    n.k=NK[r[1]]||n.k;n.tx=x;n.ty=y;n.ta=r[4]/10;n.st=st;n.hp=r[6];n.wp=NW[r[7]]||'none';n.upT=now();if(r.length>=11){n.sk=r[8]|0;n.cl=r[9]|0;n.r=ROLES[r[10]]||'pas'}}
    if(d.f)for(const id of[...NPCS.keys()])if(!seen.has(id))NPCS.delete(id)}
  if(Array.isArray(d.rm))for(const id of d.rm){NPCS.delete(id);if(CARS.has(id)&&CARS.get(id).k!=='pol')CARS.delete(id)}
  if(Array.isArray(d.t)){for(const r of d.t){let c=CARS.get(r[0]);if(!c){c=mkCar(r[0],KCAR[r[1]]||'civ',r[2]/10,r[3]/10,r[4]/100,r[6])}c.tx=r[2]/10;c.ty=r[3]/10;c.ta=r[4]/100;c.v=r[5]/10;c.col=r[6];c.sir=r[7]===1;if(r[8]!=null)c.hp=r[8];if(c.k==='sus'&&c.hp<=0)c.bailed=true;c.lastT=now()}
    if(d.f)for(const c of[...CARS.values()])if(c.k!=='pol'&&!c.tr&&!d.t.some(r=>r[0]===c.id))CARS.delete(c.id)}
  if(d.hl&&!isHost())onHeliRow(d.hl);
  if(Array.isArray(d.fi))FIREV=d.fi.map(r=>({id:r[0],x:r[1]/10,y:r[2]/10,hp:r[3]}));if(Array.isArray(d.ca))CALLV=d.ca;if(Array.isArray(d.un))UNITV=d.un;
  if(Array.isArray(d.inc))INCV=d.inc.map(r=>({id:r[0],r:r[1],x:r[2]/10,y:r[3]/10}));
  if(Array.isArray(d.pc))for(const r of d.pc){const c=CARS.get(r[0]);if(!c||(P.car&&P.car.id===c.id&&amDriver()))continue;if(c.drvBy&&now()-c.lastT<1500)continue;c.tx=r[1]/100;c.ty=r[2]/100;c.ta=r[3]/100;c.v=0;c.sir=r[4]===1}
  if(Array.isArray(d.dd)){if(d.dfull)for(const D of DOORS){if(D.open||D.broken){D.open=false;D.broken=false}if(D.lk0!=null)D.locked=D.lk0}
    for(let k=0;k+1<d.dd.length;k+=2){const D=DOORS[d.dd[k]];if(!D||now()-(DOORLOCAL.get(D.i)||0)<700)continue;const ch=d.dd[k+1];if(D.lk0==null)D.lk0=D.locked;if(ch===3||ch===4){D.locked=ch===3;D.open=false;D.broken=false;continue}D.locked=D.lk0;D.broken=ch===2;D.open=ch!==0}pathDoorOpen()}
  if(d.m&&typeof d.m==='object'){const old=M;M=d.m;if(M.sc)for(const k in M.sc)HS[k]=M.sc[k];onMChange(old)}
}
function incList(){if(isHost())return[...INCS].map(([id,v])=>({id,r:v.r,x:v.x,y:v.y}));return INCV.map(v=>{const n=NPCS.get(v.id);return n&&now()-(n.upT||0)<3000?{id:v.id,r:v.r,x:n.x,y:n.y}:v})}
function smoothRemote(dt){const k=Math.min(1,dt*10);
  for(const n of NPCS.values()){if(isHost())break;if(dist(n.x,n.y,n.tx,n.ty)>3){n.x=n.tx;n.y=n.ty}else{n.x+=(n.tx-n.x)*k;n.y+=(n.ty-n.y)*k}n.a+=angDiff(n.a,n.ta)*k}
  for(const c of CARS.values()){if(P.car&&P.car.id===c.id&&amDriver())continue;if(isHost()&&c.k!=='pol')continue;
    if(c.v&&now()-c.lastT<600){c.tx+=Math.cos(c.ta)*c.v*dt;c.ty+=Math.sin(c.ta)*c.v*dt}
    if(dist(c.x,c.y,c.tx,c.ty)>6){c.x=c.tx;c.y=c.ty;c.a=c.ta}else{c.x+=(c.tx-c.x)*k;c.y+=(c.ty-c.y)*k;c.a+=angDiff(c.a,c.ta)*k}}
  for(const p of PEERS.values()){if(!p.seen)continue;if(p.car){const c=CARS.get(p.car.id);if(c){p.dx=c.x;p.dy=c.y;p.da=c.a;continue}}
    if(dist(p.dx,p.dy,p.x,p.y)>4){p.dx=p.x;p.dy=p.y}else{p.dx+=(p.x-p.dx)*Math.min(1,dt*12);p.dy+=(p.y-p.dy)*Math.min(1,dt*12)}p.da+=angDiff(p.da,p.a)*Math.min(1,dt*15)}
}
function hostTick(dt){
  dodgeTick(dt);chatterTick(dt);heliTick(dt);
  if(!M)M=newShift();
  ensureAmbient();
  FRAME++;
  for(const n of NPCS.values()){if(n.k==='amb'){const far=nearestCop(n.x,n.y);if(far>45){n.lod=(n.lod||0)+dt;if(n.lod<.3)continue;simNpc(n,n.lod);n.lod=0;continue}}simNpc(n,dt)}
  for(const c of[...CARS.values()]){if(UNITS.has(c.id))simUnitCar(c,dt);else if(c.k==='civ'||c.k==='sus')simTraffic(c,dt)}
  incTick(dt);popTick(dt);dispTick(dt);fireTick(dt);
  missionTick(dt);
  WS_T+=dt;if(WS_T>=.1||WS_FORCE){WS_T=0;WS_FORCE=false;sendWorld(false)}
}
function ensureAmbient(){}

/* ---- Passanten weichen Autos aus (Host, 10 Hz) ---- */
let DODGE_T=0;
function dodgeTick(dt){DODGE_T-=dt;if(DODGE_T>0)return;const it=.1;DODGE_T=it;
  for(const c of CARS.values()){if(c.k==='heli'||c.bailed)continue;
    // Geschwindigkeit aus der Bewegung (auch für Autos anderer Spieler)
    const vx=c._ox==null?0:(c.x-c._ox)/it,vy=c._oy==null?0:(c.y-c._oy)/it;c._ox=c.x;c._oy=c.y;const v=Math.hypot(vx,vy);if(v<2.2)continue;
    const fx=vx/v,fy=vy/v,look=v*1.5+1.6;
    for(const n of NPCS.values()){if(n.k!=='amb')continue;if(Math.abs(n.x-c.x)>look+2||Math.abs(n.y-c.y)>look+2)continue;
      if(!['walk','idle','panic','cower'].includes(n.st)||n.ord||n.rt>0)continue;if(n.cov)continue;
      const rx=n.x-c.x,ry=n.y-c.y;const al=rx*fx+ry*fy;if(al<.5||al>look)continue;const lat=-rx*fy+ry*fx;if(Math.abs(lat)>1.5)continue;
      let side=Math.abs(lat)<.15?(Math.random()<.5?1:-1):Math.sign(lat);const px=-fy*side,py=fx*side;
      let tx=n.x+px*(2.1-Math.abs(lat))+fx*.3,ty=n.y+py*(2.1-Math.abs(lat))+fy*.3;
      if(!walkable(tx,ty)){side=-side;tx=n.x-fy*side*(2.1+Math.abs(lat));ty=n.y+fx*side*(2.1+Math.abs(lat));if(!walkable(tx,ty))continue}
      n.st='dodge';n.dodge={x:tx,y:ty,t:1.1,car:1};n.rt=al/v<.6?.08:.15+Math.random()*.2;n.thr={x:c.x,y:c.y};WS_FORCE=true}}}
/* ---- Sprechblasen ---- */
let SAY_Q=0;
function npcSay(n,m,force){const t=now();if(!force&&(t<SAY_Q||t<(n.sayU||0)))return;SAY_Q=t+250;n.sayU=t+5000;const msg={t:'say',n:n.id,m};msg.by='npc';if(ROOM)ROOM.ev(msg);onEvent('npc',msg,true)}
// Gerede: Grüßen, Pöbeln, Betrunkene, Schaulustige
let CHAT_T=0;
function chatterTick(dt){CHAT_T-=dt;if(CHAT_T>0)return;CHAT_T=.7+Math.random()*.8;const cops=copList();if(!cops.length)return;
  for(const n of NPCS.values()){if(n.k!=='amb'&&n.k!=='sus'&&n.k!=='civ')continue;if(Math.random()>.12)continue;
    let cd=1e9,cp=null;for(const c of cops){const d=dist(c.x,c.y,n.x,n.y);if(d<cd){cd=d;cp=c}}if(cd>11)continue;
    if(n.k==='amb'&&n.st==='walk'){if(cd<2.6&&!cp.car)npcSay(n,R_(n.r==='drunk'?['N’Abend, Herr Wachtmeister… hicks','Prost!','Isch bin nüschtern!']:n.r==='jog'?['Hallo!','Moin!']:['Guten Tag.','Hallo.','’n Abend.','Moin.','Alles gut?']));
      else if(n.r==='drunk'&&Math.random()<.4)npcSay(n,R_(['Hicks…','Nur noch ein Bier…','La-la-laaa…','Wo is mein Auto?']));
      else if((n.r==='thief'||n.r==='dealer')&&cd<6&&Math.random()<.5)npcSay(n,R_(['Scheiße, Bullen…','Ganz ruhig…','Nix gesehen.']))}
    else if(n.k==='amb'&&(n.r==='gaff'||n.r==='loit')&&cd<8)npcSay(n,R_(n.r==='gaff'?['Was ist denn da los?','Hab alles gefilmt!','Krass…','Ist jemand verletzt?']:['Was guckst du?','Bullen…','Wir chillen nur.','Gibt’s ein Problem?']));
    else if(n.k==='sus'&&(n.st==='alert'||n.st==='fight')&&cd<12)npcSay(n,R_(['Bleib weg!','Verpisst euch!','Ich mach’s, ich schwör!','Komm doch!']));
    else if(n.k==='sus'&&n.st==='surr'&&Math.random()<.3)npcSay(n,R_(['Nicht schießen!','Ich hab nix gemacht!','Okay, okay!']));
    else if(n.k==='sus'&&n.st==='cuffed'&&Math.random()<.25)npcSay(n,R_(['Ich will meinen Anwalt!','Das ist Polizeigewalt!','Die sind zu eng!']));
    else if(n.k==='civ'&&n.st==='cower'&&Math.random()<.3)npcSay(n,R_(['Bitte helfen Sie mir!','Hier drüben!','Nicht schießen!']))}}

/* ---- Amoktäter (Host): sucht gezielt Menschen, ergibt sich nicht ---- */
function amokTick(n,tgt,dt){if(n.st==='surr'||n.st==='flee')n.st='fight';if(tgt){n.st='fight';return false}
  n.fireT=(n.fireT||0)-dt;n.huntT=(n.huntT||0)-dt;
  // Opfer in Sicht?
  let v=null,vd=16;for(const o of NPCS.values()){if((o.k!=='civ'&&o.k!=='amb'&&o.k!=='hos')||o.st==='dead'||o.st==='gone')continue;if(Math.abs(o.x-n.x)>vd||Math.abs(o.y-n.y)>vd)continue;const d=dist(o.x,o.y,n.x,n.y);if(d<vd&&los(n.x,n.y,o.x,o.y)){vd=d;v=o}}
  if(v){n.st='fight';const al=turnTo(n,Math.atan2(v.y-n.y,v.x-n.x),3.5,dt);if(al<.2&&n.fireT<=0){npcShoot(n,{x:v.x,y:v.y,id:v.id,npc:1,mov:v.st==='panic'});if(n.burst===0)n.fireT+=1.2+Math.random()*1.6}
    if(vd>9)followPath(n,v.x,v.y,1.1,dt);if(Math.random()<dt*.15)npcSay(n,R_(['Ihr seid alle schuld!','Keiner kommt hier raus!','Lauft doch!']));return true}
  // weitersuchen: zufällige Punkte im Gebäude, später auch draußen
  if(!n.hunt||n.huntT<=0||followPath(n,n.hunt.x,n.hunt.y,1.25,dt)){n.huntT=8+Math.random()*6;const b=n.b!=null?BLDS[n.b]:null;n.hunt=b&&Math.random()<.85?freeFloor(b):{x:n.x+(Math.random()-.5)*30,y:n.y+(Math.random()-.5)*30}}
  n.st='alert';n.react=.3;return true}
