/* ===================== P2P-RAUM (Trystero, wie Pocket Peasants) =====================
   Kanäle: pres = langsamer Zustand (nur Änderungen), mv = eigene Position (15/s), ev = Ereignisse,
           ws = Weltzustand vom Host (NPCs, Türen, Einsatz), png = Ping */
const ROOM_ID=(()=>{try{const q=new URLSearchParams(location.search).get('room');if(q&&/^[a-z0-9_-]{1,32}$/i.test(q))return q.toLowerCase()}catch(e){}return'wache'})();
const NET_KEY='polsim-net';
function loadNet(){try{return JSON.parse(localStorage.getItem(NET_KEY)||'{}')||{}}catch(e){return{}}}
function saveNet(v){try{localStorage.setItem(NET_KEY,JSON.stringify(v))}catch(e){}}
let ROOM=null,TURN_ACTIVE=[],TURN_SRC='',JOIN_ERRORS=0;
const NETSTAT={bs:0,br:0};
function manualServers(cfg){const urls=String(cfg.urls||'').split(/[\s,]+/).filter(u=>/^(turns?|stun):/i.test(u));return urls.length?[{urls,username:cfg.user||'',credential:cfg.pass||''}]:[]}
async function fetchApi(url){const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),5000);
  try{const r=await fetch(url,{signal:ctl.signal});const j=await r.json();const arr=Array.isArray(j)?j:Array.isArray(j.iceServers)?j.iceServers:j.iceServers?[j.iceServers]:[];return arr.filter(x=>x&&x.urls)}finally{clearTimeout(t)}}
async function getTurnServers(){const cfg=loadNet();let list=[],src=[];const api=(cfg.api||'').trim()||TURN_CONFIG.apiUrl;
  if(api){try{const a=await fetchApi(api);if(a.length){list=list.concat(a);src.push(cfg.api?'API aus Einstellungen':'API aus Datei')}}catch(e){plog('[turn] API fehlgeschlagen',e.message)}}
  const man=manualServers(cfg);if(man.length){list=list.concat(man);src.push('Einstellungen')}
  if(Array.isArray(TURN_CONFIG.servers)&&TURN_CONFIG.servers.length){list=list.concat(TURN_CONFIG.servers.filter(x=>x&&x.urls));src.push('Datei')}
  TURN_SRC=src.join(' + ');return list}
function makeP2PRoom(roomId,turn){
  const TR=window.Trystero;const cfg={appId:'police-simulator-harryer46-v1',password:pwGet()||undefined};if(turn&&turn.length)cfg.turnConfig=turn;
  plog('[raum] betrete',roomId,'· TURN:',(turn||[]).length);
  const room=TR.joinRoom(cfg,roomId,{onJoinError:d=>{JOIN_ERRORS++;plog('[raum] Verbindungsfehler',d&&(d.error||d.message||d));if(JOIN_ERRORS===1||JOIN_ERRORS%5===0)toast('Ein Spieler konnte sich nicht verbinden. Ggf. TURN prüfen: ⚙ → NETZWERK.');setConnLabel()}});
  const aP=room.makeAction('pres'),aM=room.makeAction('mv'),aE=room.makeAction('ev'),aW=room.makeAction('ws'),aG=room.makeAction('png');
  const me=TR.selfId;MYID=me;let mine={};let sent={},SJ={};const peers=new Set();const RTT=new Map();let lastSend=0,pending=false,lastFull=0,dead=false;
  const js=v=>{try{return JSON.stringify(v)}catch(e){return''}};
  const H={pres:null,mv:null,ev:null,ws:null,join:null,leave:null};
  function diff(){const out={},del=[];let any=false;for(const k in mine){const j=js(mine[k]);if(SJ[k]===j)continue;any=true;out[k]=mine[k];SJ[k]=j;sent[k]=mine[k]}
    for(const k in sent)if(!(k in mine)){del.push(k);delete sent[k];delete SJ[k];any=true}if(!any)return null;const m={};if(Object.keys(out).length)m.s=out;if(del.length)m.d=del;return m}
  function fullMsg(){sent={};SJ={};for(const k in mine){sent[k]=mine[k];SJ[k]=js(mine[k])}return{_f:1,s:mine}}
  function flush(full){pending=false;const t=now();if(!peers.size&&!full){lastSend=t;return}let m;if(full||t-lastFull>15000){m=fullMsg();lastFull=t}else m=diff();if(!m)return;lastSend=t;send(aP,m)}
  function send(a,m,target){if(dead)return;try{if(peers.size){NETSTAT.bs+=js(m).length*(target?1:peers.size)}a.send(m,target?{target}:undefined)}catch(e){}}
  const guard=(fn)=>(data,info)=>{const id=info&&info.peerId;if(!id||!data||typeof data!=='object')return;try{const L=js(data).length;NETSTAT.br+=L;if(L>20000){plog('[netz] zu groß',id,L);return}}catch(e){return}try{fn(data,id)}catch(e){console.error(e)}};
  aP.onMessage=guard((d,id)=>{let st;const old=PRES.get(id);if(d._f&&d.s)st={...d.s};else{st={...(old||{})};if(d.s)Object.assign(st,d.s);if(Array.isArray(d.d))for(const k of d.d)delete st[k]}
    PRES.set(id,st);H.pres&&H.pres(id,st,!old)});
  aM.onMessage=guard((d,id)=>H.mv&&H.mv(id,d));aE.onMessage=guard((d,id)=>H.ev&&H.ev(id,d));aW.onMessage=guard((d,id)=>H.ws&&H.ws(id,d));
  aG.onMessage=guard((d,id)=>{if(typeof d.q==='number')send(aG,{a:d.q},id);else if(typeof d.a==='number'){const r=Math.round(now()-d.a);if(r>=0&&r<10000)RTT.set(id,RTT.has(id)?Math.round(RTT.get(id)*.6+r*.4):r)}});
  room.onPeerJoin=id=>{plog('[peer] verbunden',id);peers.add(id);send(aP,{_f:1,s:mine},id);H.join&&H.join(id)};
  room.onPeerLeave=id=>{plog('[peer] getrennt',id);peers.delete(id);RTT.delete(id);PRES.delete(id);H.leave&&H.leave(id)};
  const t1=setInterval(()=>{if(!dead)flush()},4000);
  const t2=setInterval(()=>{if(!dead&&peers.size&&!document.hidden)send(aG,{q:now()})},4000);
  const t3=setInterval(()=>{if(dead)return;plog('[netz] 60s:',peers.size,'Spieler · gesendet',Math.round(NETSTAT.bs/1024),'KB · empfangen',Math.round(NETSTAT.br/1024),'KB');NETSTAT.bs=NETSTAT.br=0},60000);
  addEventListener('pagehide',()=>{try{room.leave()}catch(e){}});
  return{H,me,
    presence(patch){for(const k in patch){if(patch[k]===null)delete mine[k];else mine[k]=patch[k]}const t=now();if(t-lastSend>80)flush();else if(!pending){pending=true;setTimeout(flush,80-(t-lastSend))}},
    mv(d){send(aM,d)},ev(d,target){send(aE,d,target)},ws(d,target){send(aW,d,target)},
    peerIds(){return[...peers]},rtt(id){return RTT.has(id)?RTT.get(id):null},
    leave(){dead=true;clearInterval(t1);clearInterval(t2);clearInterval(t3);try{room.leave()}catch(e){}for(const id of[...peers]){peers.delete(id);PRES.delete(id);H.leave&&H.leave(id)}}
  };
}
const PRES=new Map();
function pingOf(id){return ROOM&&ROOM.rtt?ROOM.rtt(id):null}
function setConn(on,label){const el=$('#hon');if(el)el.innerHTML=`<span class="dot ${on?'on':''}"></span>${esc(label)}`}
function setConnLabel(){if(!ROOM){setConn(false,'Solo (offline)');return}setConn(true,`Online · Raum „${ROOM_ID}“${TURN_ACTIVE.length?' · TURN':''}${JOIN_ERRORS?' · ⚠':''}`)}
async function initRoom(){
  setConn(false,'Verbinde…');
  if(!pwOK()){setConn(false,'Passwort fehlt');return}
  try{TURN_ACTIVE=await getTurnServers()}catch(e){TURN_ACTIVE=[]}
  try{if(!window.Trystero)throw new Error('kein Trystero');ROOM=makeP2PRoom(ROOM_ID,TURN_ACTIVE);bindRoom(ROOM);setConnLabel();pushPres(true)}
  catch(e){console.error(e);ROOM=null;setConn(false,'Solo (offline)')}
}
function testTurn(servers){return new Promise(res=>{if(!servers.length){res('✗ Kein TURN-Server eingetragen.');return}
  let pc;try{pc=new RTCPeerConnection({iceServers:servers,iceTransportPolicy:'relay'})}catch(e){res('✗ Ungültig: '+e.message);return}
  let done=false;const fin=m=>{if(done)return;done=true;try{pc.close()}catch(e){}res(m)};const t=setTimeout(()=>fin('✗ Keine Relay-Adresse erhalten.'),8000);
  pc.onicecandidate=e=>{if(e.candidate&&/typ relay/.test(e.candidate.candidate)){clearTimeout(t);fin('✓ TURN funktioniert.')}};
  pc.createDataChannel('t');pc.createOffer().then(o=>pc.setLocalDescription(o)).catch(err=>{clearTimeout(t);fin('✗ '+err.message)})})}

/* ---------- Spielseitige Netzlogik ---------- */
function validPeer(p){return p&&p.v===VERSION&&typeof p.jt==='number'}
// Host = wer am längsten im Raum ist (gleiche Version). Host simuliert NPCs, Verkehr, Einsätze.
function hostId(){let best=MYID,bj=MYJT;for(const p of PEERS.values()){if(!validPeer(p))continue;if(p.jt<bj||(p.jt===bj&&p.id<best)){best=p.id;bj=p.jt}}return best}
function isHost(){return hostId()===MYID}
let WAS_HOST=null;
function pushPres(full){if(!ROOM||!ME)return;ROOM.presence({v:VERSION,jt:MYJT,n:ME.name,c:ME.color,ld:[ME.load.prim,ME.load.vest,ME.load.flash,ME.load.taser?1:0,ME.load.unit||'streife',ME.load.sec||'pistol',ME.load.helm||'none'],rd:READY?1:0,sc:MYSTATS})}
let READY=false;
const MYSTATS={arr:0,neut:0,unauth:0,civ:0,res:0,down:0,hits:0,shots:0};
function bindRoom(r){
  r.H.pres=(id,st,isNew)=>{let p=PEERS.get(id);if(!p){p={id,x:0,y:0,a:0,dx:0,dy:0,da:0,hp:100,st:'ok',w:'pistol',car:null,lastMv:0,seen:false};PEERS.set(id,p)}
    p.v=st.v;p.jt=+st.jt;p.name=cleanName(st.n);p.color=validColor(st.c);p.ld=Array.isArray(st.ld)?st.ld:null;p.ready=st.rd===1;p.sc=st.sc&&typeof st.sc==='object'?st.sc:{};
    if(isNew||!p.announced){if(p.v&&p.v!==VERSION){if(!p.warned){p.warned=1;sysMsg(`${p.name} nutzt eine andere Version (${p.v}). Bitte beide neu laden.`)}}else if(p.v){p.announced=1;sysMsg(`${p.name} hat den Dienst angetreten.`);SND.ui()}}
    UI.dirty=true};
  r.H.leave=id=>{const p=PEERS.get(id);if(p){if(p.announced)sysMsg(`${p.name} hat den Dienst beendet.`);PEERS.delete(id);UI.dirty=true}};
  r.H.join=id=>{if(isHost())setTimeout(()=>sendWorld(true,id),400)};
  r.H.mv=(id,d)=>{const p=PEERS.get(id);if(!p||!validPeer(p))return;onPeerMove(p,d)};
  r.H.ev=(id,d)=>{const p=PEERS.get(id);if(p&&!validPeer(p))return;onEvent(id,d)};
  r.H.ws=(id,d)=>{if(id!==hostId())return;onWorld(d)};
}
function onPeerMove(p,d){
  if(typeof d.x!=='number'||typeof d.y!=='number')return;p.x=d.x/100;p.y=d.y/100;p.a=(d.a||0)/100;if(!p.seen){p.seen=true;p.dx=p.x;p.dy=p.y;p.da=p.a}
  p.hp=+d.h||0;p.st=d.s===1?'down':'ok';p.w=WEAP[d.w]?d.w:'pistol';p.lastMv=now();p.walk=!!d.wk;
  p.car=Array.isArray(d.c)&&CARS.has(d.c[0])?{id:d.c[0],seat:clamp(d.c[1]|0,0,7)}:null;
  if(p.car&&p.car.seat===0&&Array.isArray(d.cs)){const c=CARS.get(p.car.id);if(c){c.tx=d.cs[0]/100;c.ty=d.cs[1]/100;c.ta=d.cs[2]/100;c.v=d.cs[3]/10;c.sir=d.cs[4]===1;c.drvBy=p.id;c.lastT=now()}}
}
// eigene Bewegung senden (15/s, im Stand seltener)
let mvLast=0,mvKey='';
function sendMove(){if(!ROOM)return;const t=now();const c=myCar();
  const d={x:Math.round(P.x*100),y:Math.round(P.y*100),a:Math.round(P.a*100),h:Math.round(P.hp),s:P.st==='down'?1:0,w:P.w};if(P.walk)d.wk=1;
  if(P.car){d.c=[P.car.id,P.car.seat];if(P.car.seat===0&&c)d.cs=[Math.round(c.x*100),Math.round(c.y*100),Math.round(c.a*100),Math.round(c.v*10),c.sir?1:0]}
  const k=JSON.stringify(d);const moving=k!==mvKey;if((moving&&t-mvLast>66)||t-mvLast>1000){mvKey=k;mvLast=t;ROOM.mv(d)}}
function ev(d,target){d.by=MYID;if(ROOM)ROOM.ev(d,target);onEvent(MYID,d,true)}
// Ereignisse an den Host (wenn ich Host bin: direkt lokal)
function toHost(d){d.by=MYID;const h=hostId();if(h===MYID)onEvent(MYID,d,true);else if(ROOM)ROOM.ev(d,h)}
function sysMsg(t){addRadio(t,'sys')}

/* ---- AFK & Raumlimit (wie Pocket Peasants) ---- */
let LAST_ACT=Date.now(),HID_SINCE=0,AFK=false;
function markActive(){LAST_ACT=Date.now();if(AFK)afkBack()}
['keydown','pointerdown','touchstart','wheel'].forEach(e=>addEventListener(e,markActive,{passive:true,capture:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)HID_SINCE=Date.now();else{HID_SINCE=0;markActive()}});
setInterval(()=>{if(AFK||!ROOM)return;const inShift=M&&M.st!=='lobby';const idle=inShift?30*60e3:10*60e3,hid=inShift?20*60e3:4*60e3;const n=Date.now();
  if(n-LAST_ACT>idle||(HID_SINCE&&n-HID_SINCE>hid))afkGo()},15000);
function banner(html){let el=document.getElementById('afkban');if(!el){el=document.createElement('div');el.id='afkban';el.className='ban';document.body.appendChild(el)}el.innerHTML=html;el.style.display='block';return el}
function afkGo(){plog('[afk] getrennt');AFK=true;try{ROOM.leave()}catch(e){}ROOM=null;PEERS.clear();setConn(false,'💤 AFK — getrennt');
  banner('💤 <b>Du warst eine Weile inaktiv</b><br>Verbindung getrennt, um Datenvolumen zu sparen.<br><span style="color:#ffcb3d">Taste drücken oder tippen zum Wiederverbinden.</span>')}
function afkBack(){AFK=false;const el=document.getElementById('afkban');if(el)el.style.display='none';LAST_ACT=Date.now();MYJT=Date.now();
  try{ROOM=makeP2PRoom(ROOM_ID,TURN_ACTIVE);bindRoom(ROOM);setConnLabel();pushPres(true);toast('Wieder verbunden.')}catch(e){ROOM=null;setConn(false,'Solo (offline)')}}
let FULL=false;
setInterval(()=>{if(!ROOM||AFK||FULL)return;const ids=[{id:MYID,jt:MYJT},...[...PEERS.values()].filter(validPeer)];if(ids.length<=MAX_ROOM)return;
  ids.sort((a,b)=>(a.jt-b.jt)||(a.id<b.id?-1:1));if(ids.findIndex(x=>x.id===MYID)>=MAX_ROOM){FULL=true;try{ROOM.leave()}catch(e){}ROOM=null;PEERS.clear();setConn(false,'Raum voll');
    const el=banner(`🚧 <b>Raum voll</b><br>Es sind schon ${MAX_ROOM} Polizisten im Dienst.<br><button class="btn" id="fullretry">ERNEUT VERSUCHEN</button> <button class="btn ghost" id="fullx">SOLO WEITER</button>`);
    $('#fullretry').onclick=()=>{el.style.display='none';FULL=false;MYJT=Date.now();try{ROOM=makeP2PRoom(ROOM_ID,TURN_ACTIVE);bindRoom(ROOM);setConnLabel();pushPres(true)}catch(e){ROOM=null}};$('#fullx').onclick=()=>el.style.display='none'}},2000);
