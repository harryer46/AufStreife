/* ===================== START & SPIELSCHLEIFE ===================== */
let GAME_ON=false;
cv.addEventListener('mousemove',e=>{MOUSE.x=e.clientX;MOUSE.y=e.clientY;MOUSE.in=true});
cv.addEventListener('mouseleave',()=>MOUSE.in=false);
cv.addEventListener('mousedown',e=>{if(e.button===0){MOUSE.down=true;a_blur()}if(e.button===2)throwFlash()});
addEventListener('mouseup',e=>{if(e.button===0)MOUSE.down=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{if(!GAME_ON)return;CAM.zm=clamp(CAM.zm*(e.deltaY>0?.9:1.11),.45,3)},{passive:true});
$('#bShift').onclick=()=>UI.cur==='shift'?UI.closeAll():UI.open('shift');
$('#bSet').onclick=()=>UI.cur==='settings'?UI.closeAll():UI.open('settings');
$('#bMap').onclick=()=>UI.toggleMap();
$('#bLeit').onclick=()=>UI.cur==='leit'?UI.closeAll():UI.open('leit');
$('#hver').textContent='v'+VERSION;$('#sver').textContent='Version '+VERSION;
$('#chatin').addEventListener('keydown',e=>{if(e.key==='Enter'){const v=e.target.value.trim();if(v)ev({t:'chat',m:v.slice(0,140)});e.target.value='';UI.closeAll()}else if(e.key==='Escape')UI.closeAll();e.stopPropagation()});

function startScreen(){load();const s=$('#start');
  $('#sname').value=ME?ME.name:'';let col=ME?ME.color:COLORS[0];
  $('#scol').innerHTML=COLORS.map(c=>`<span data-c="${c}" style="background:${c}" class="${c===col?'on':''}"></span>`).join('');
  $('#scol').onclick=e=>{const c=e.target.dataset.c;if(!c)return;col=c;$('#scol').querySelectorAll('span').forEach(x=>x.classList.toggle('on',x.dataset.c===c))};
  if(pwOK())$('#spwf').style.display='none';
  $('#sroom').textContent=ROOM_ID==='wache'?'öffentliche Wache':'privater Raum „'+ROOM_ID+'“';
  const go=()=>{const name=cleanName($('#sname').value);if(!$('#sname').value.trim()){toast('Bitte einen Namen eingeben');$('#sname').focus();return}
    if(!pwOK()){const v=($('#spw').value||'').trim().toUpperCase();if(!pwCheck(v)){toast('Falsches Passwort.');$('#spw').focus();return}try{localStorage.setItem(PW_KEY,v)}catch(e){}}
    ME={name,color:col,load:ME&&ME.load?ME.load:defaultLoad()};save();s.hidden=true;startGame()};
  $('#sgo').onclick=go;['sname','spw'].forEach(id=>$('#'+id).addEventListener('keydown',e=>{if(e.key==='Enter')go()}));
  applyTouch()}
function startGame(){if(!MAP_READY)return;if(SET.q!=null&&SET.q!=='auto')setQuality(+SET.q);GAME_ON=true;P.spawnedAt=now();audioInit();equip();const ST=curStation();const sp=freeSpot(ST.spawn.x+(Math.random()-.5)*2,ST.spawn.y+(Math.random()-.5)*2);P.x=sp.x;P.y=sp.y;P.a=-Math.PI/2;CAM.x=P.x;CAM.y=P.y;
  MYJT=Date.now();initRoom();addRadio(`Leitstelle: Guten Morgen, ${ME.name}. Dienstplan hängt im Besprechungsraum, Ausrüstung gibt’s in der Waffenkammer.`,'radio');plog('[start]',ME.name,'v'+VERSION)}
let LT=now(),VIST=0,MINIT=0,FEMA=16,QT=0,QUP=0;
function autoQuality(ms,dt){FEMA=FEMA*.95+ms*.05;if(SET.q!=null&&SET.q!=='auto')return;QT+=dt;if(QT<3)return;QT=0;
  if(FEMA>30&&QL>0)setQuality(QL-1,'(automatisch, für flüssigeres Spiel)');else if(FEMA<12&&QL<2&&++QUP>=6){QUP=0;setQuality(QL+1)}else if(FEMA>=12)QUP=0}
// freie Zeit nutzen: Kartenstücke rund um die Ansicht vorbereiten
function prefetchChunks(t0){if(now()-t0>9||document.hidden)return;const z=CAM.z,zb=zBucket(z);const x0=CAM.x-VW/2/z,y0=CAM.y-VH/2/z;const c=myCar();const lx=c?Math.cos(c.a)*Math.abs(c.v)*1.5:0,ly=c?Math.sin(c.a)*Math.abs(c.v)*1.5:0;
  CH_BUDGET=1;for(let cy=Math.floor((y0+ly)/CHU)-1;cy<=Math.floor((y0+ly+VH/z)/CHU)+1;cy++)for(let cx=Math.floor((x0+lx)/CHU)-1;cx<=Math.floor((x0+lx+VW/z)/CHU)+1;cx++){if(cx<0||cy<0||cx*CHU>=MW||cy*CHU>=MH)continue;const e=CHUNKS.get(cx+','+cy);if(e&&e[zb])continue;getChunk(cx,cy,zb);return}}
function loop(){const t=now();let dt=(t-LT)/1000;LT=t;if(GAME_ON&&!document.hidden)autoQuality(Math.min(dt*1000,100),dt);dt=Math.min(dt,.05);
  if(GAME_ON){
    const h=isHost();if(h!==WAS_HOST){plog('[host]',h?'ich bin Host':'Host ist '+hostId());if(h&&WAS_HOST===false)addRadio('Du bist jetzt Schichtleiter (★).','sys');WAS_HOST=h;UI.dirty=true}
    updatePlayer(dt);smoothRemote(dt);
    if(h)hostTick(dt);else{for(const n of NPCS.values()){if(n.k==='amb'||!n.tx)continue}}
    sendMove();
    const alive=new Set();for(const c of CARS.values())if(c.sir){alive.add(c.id);sirenUpdate(c.id,true,c.x,c.y)}sirenSweep(alive);
    updateCam(dt);VIST-=dt;if(VIST<=0){computeVis();renderFog();VIST=QL?1/20:1/12}
    draw();prefetchChunks(t);MINIT-=dt;if(MINIT<=0){MINIT=.2;const mc=$('#mini');const r=mc.getBoundingClientRect();const w=Math.round(r.width*DPR),h=Math.round(r.height*DPR);if(mc.width!==w||mc.height!==h){mc.width=w;mc.height=h}drawMini(mc,w,h,false)}if(MAPVW.open)drawBigMap();navTick();
    updateHud(dt);
  }
  requestAnimationFrame(loop)}
startScreen();requestAnimationFrame(loop);
$('#sgo').disabled=true;$('#sgo').textContent='⏳ KARTE LÄDT …';
loadCity().then(()=>{initPoliceCars();initTraffic();buildFeatureGrid();setTimeout(buildMini,50);$('#sgo').disabled=false;$('#sgo').textContent='🚓 DIENST ANTRETEN';window.__ppReady=true})
  .catch(e=>{console.error(e);$('#sgo').textContent='Karte konnte nicht geladen werden';toast('Fehler beim Laden der Karte: '+e.message,10000)});
