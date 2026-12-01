/* ===================== START & SPIELSCHLEIFE ===================== */
let GAME_ON=false;
cv.addEventListener('mousemove',e=>{MOUSE.x=e.clientX;MOUSE.y=e.clientY;MOUSE.in=true});
cv.addEventListener('mouseleave',()=>MOUSE.in=false);
cv.addEventListener('mousedown',e=>{if(e.button===0){MOUSE.down=true;a_blur()}if(e.button===2)throwFlash()});
addEventListener('mouseup',e=>{if(e.button===0)MOUSE.down=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{if(!GAME_ON)return;CAM.zm=clamp(CAM.zm*(e.deltaY>0?.9:1.11),.55,1.9)},{passive:true});
$('#bShift').onclick=()=>UI.cur==='shift'?UI.closeAll():UI.open('shift');
$('#bSet').onclick=()=>UI.cur==='settings'?UI.closeAll():UI.open('settings');
$('#bMap').onclick=()=>UI.toggleMap();
$('#bLeit').onclick=()=>UI.cur==='leit'?UI.closeAll():UI.open('leit');
$('#hver').textContent='v'+VERSION;$('#sver').textContent='Version '+VERSION;
$('#bigmap').onclick=()=>UI.toggleMap();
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
function startGame(){if(!MAP_READY)return;GAME_ON=true;P.spawnedAt=now();audioInit();equip();const ST=curStation();const sp=freeSpot(ST.spawn.x+(Math.random()-.5)*2,ST.spawn.y+(Math.random()-.5)*2);P.x=sp.x;P.y=sp.y;P.a=-Math.PI/2;CAM.x=P.x;CAM.y=P.y;
  MYJT=Date.now();initRoom();addRadio(`Leitstelle: Guten Morgen, ${ME.name}. Dienstplan hängt im Besprechungsraum, Ausrüstung gibt’s in der Waffenkammer.`,'radio');plog('[start]',ME.name,'v'+VERSION)}
let LT=now(),VIST=0,MINIT=0;
function loop(){const t=now();let dt=(t-LT)/1000;LT=t;dt=Math.min(dt,.05);
  if(GAME_ON){
    const h=isHost();if(h!==WAS_HOST){plog('[host]',h?'ich bin Host':'Host ist '+hostId());if(h&&WAS_HOST===false)addRadio('Du bist jetzt Schichtleiter (★).','sys');WAS_HOST=h;UI.dirty=true}
    updatePlayer(dt);smoothRemote(dt);
    if(h)hostTick(dt);else{for(const n of NPCS.values()){if(n.k==='amb'||!n.tx)continue}}
    sendMove();
    const alive=new Set();for(const c of CARS.values())if(c.sir){alive.add(c.id);sirenUpdate(c.id,true,c.x,c.y)}sirenSweep(alive);
    updateCam(dt);VIST-=dt;if(VIST<=0){computeVis();renderFog();VIST=1/20}
    draw();MINIT-=dt;if(MINIT<=0){MINIT=.1;const mc=$('#mini');const r=mc.getBoundingClientRect();const w=Math.round(r.width*DPR),h=Math.round(r.height*DPR);if(mc.width!==w||mc.height!==h){mc.width=w;mc.height=h}drawMini(mc,w,h,false)}if(!$('#bigmap').hidden){const c=$('#bigmap canvas');drawMini(c,c.width,c.height,true)}
    updateHud(dt);
  }
  requestAnimationFrame(loop)}
startScreen();requestAnimationFrame(loop);
$('#sgo').disabled=true;$('#sgo').textContent='⏳ KARTE LÄDT …';
loadCity().then(()=>{initPoliceCars();initTraffic();buildFeatureGrid();setTimeout(buildMini,50);$('#sgo').disabled=false;$('#sgo').textContent='🚓 DIENST ANTRETEN';window.__ppReady=true})
  .catch(e=>{console.error(e);$('#sgo').textContent='Karte konnte nicht geladen werden';toast('Fehler beim Laden der Karte: '+e.message,10000)});
