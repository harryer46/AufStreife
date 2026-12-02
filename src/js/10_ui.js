/* ===================== OBERFLÄCHE ===================== */
const UI={dirty:true,cur:null,score:false,
  modal(){return!!this.cur||!$('#chatbar').hidden||MAPVW.open},
  open(k){this.cur=k;const el=$('#panel');el.hidden=false;el.dataset.k=k;this.renderPanel(true);SND.ui()},
  closeAll(){this.cur=null;$('#panel').hidden=true;if(MAPVW.open)closeMap();$('#chatbar').hidden=true;a_blur()},
  toggleMap(){MAPVW.open?closeMap():openMap()},
  toggleScore(on){this.score=on;$('#score').hidden=!on;if(on)$('#score').innerHTML=reportHtml(false)},
  chatOpen(){$('#chatbar').hidden=false;$('#chatin').focus()},
  renderPanel(force){const el=$('#panel');if(!this.cur)return;const k=this.cur;
    if(k==='shift')el.innerHTML=shiftHtml();else if(k==='armory')el.innerHTML=armoryHtml();else if(k==='settings')el.innerHTML=settingsHtml();else if(k==='debrief')el.innerHTML=reportHtml(true)+debriefBtns();else if(k==='talk')el.innerHTML=talkHtml();else if(k==='leit')el.innerHTML=leitHtml();
    el.insertAdjacentHTML('afterbegin','<button class="x" id="px">✕</button>');$('#px').onclick=()=>this.closeAll();bindPanel(k)},
};
function seg(id,opts,val,dis){return`<div class="seg" id="${id}">${opts.map(([v,l])=>`<button class="btn ${String(v)===String(val)?'on':'ghost'}" data-v="${v}" ${dis?'disabled':''}>${l}</button>`).join('')}</div>`}
function playerRows(){const L=[{id:MYID,name:ME.name,color:ME.color,ready:READY,ld:[ME.load.prim,ME.load.vest,ME.load.flash,ME.load.taser?1:0,ME.load.unit,ME.load.sec,ME.load.helm],me:1}];for(const p of PEERS.values())if(validPeer(p))L.push(p);const h=hostId();
  return L.map(p=>`<div class="prow"><span class="pdot" style="background:${p.color}"></span><b style="color:${p.color}">${p.id===h?'★ ':''}${esc(p.name)}${p.me?' (du)':''}</b>${p.ld&&p.ld[4]==='sek'?'<span class="sekb">SEK</span>':''}<span class="small">${p.ld?esc(PRIMS[p.ld[0]]||'')+' · '+esc((VESTS[p.ld[1]]||VESTS.light).n.split(' (')[0])+(p.ld[6]&&p.ld[6]!=='none'?' · Helm':'')+' · '+(+p.ld[2]||0)+'× Blend':''}</span><span class="tsp"></span>${p.me?'':`<span class="small">${pingOf(p.id)??'–'} ms</span>`}<span class="${p.ready?'ok':'small'}">${p.ready?'✓ bereit':'…'}</span></div>`).join('')}
function shiftHtml(){const host=isHost();const c=M?M.cfg:newShift().cfg;const st=M?M.st:'lobby';
  const link=location.origin+location.pathname+(ROOM_ID==='wache'?'':'?room='+ROOM_ID);
  let h=`<h2>📋 DIENSTPLAN</h2><div class="small">${st==='lobby'?'Schicht noch nicht begonnen.':st==='debrief'?'Einsatzbericht läuft.':st==='return'?'Rückkehr zur Wache.':`Schicht läuft – Einsatz ${M.n}/${c.n}: ${esc(M.mis?M.mis.title:'')}`} Schichtleiter (★) ist, wer am längsten im Dienst ist.</div>
  <div class="sec">KOLLEGEN IM RAUM „${esc(ROOM_ID.toUpperCase())}“</div>${playerRows()}
  <div class="small" style="margin:6px 0">Einladen: Link teilen <span class="link">${esc(link)}</span> (Passwort nötig)</div>
  <div class="lrow"><input id="proom" maxlength="32" placeholder="privater Raumname"><button class="btn ghost" id="pgo">RAUM WECHSELN</button></div>
  <div class="sec">MEINE DIENSTSTELLE</div><div class="cfg"><span>Einheit</span>${seg('cu',[['streife','🚓 Streifendienst ('+esc(curStation().short)+')'],['sek','🛡 SEK Stuttgart']],ME.load.unit||'streife')}</div>
  <div class="small" style="margin-bottom:6px">Beim SEK wirst du nur zu SEK-Lagen alarmiert (Amok, Geiselnahme, Barrikade, Hochrisiko-Festnahme), hast eigene Waffenkammer, Fahrzeuge und den Hubschrauber. Streifen übernehmen dort Absperrung und Erstmaßnahmen.</div>
  <div class="sec">EINSTELLUNGEN ${host?'':'<span class="small">(nur Schichtleiter)</span>'}</div>
  <div class="cfg"><span>Dienststelle</span>${seg('crev',STATIONS.filter(s=>!s.sek).map((s,i)=>[i,esc(s.short)]),c.rev||0,!host||st!=='lobby')}</div>
  <div class="cfg"><span>Einsätze</span>${seg('cn',[[1,'1'],[2,'2'],[3,'3'],[5,'5'],[8,'8']],c.n,!host||st!=='lobby')}</div>
  <div class="cfg"><span>Schwierigkeit</span>${seg('cd',[[0,'Leicht'],[1,'Normal'],[2,'Schwer']],c.diff,!host||st!=='lobby')}</div>
  <div class="cfg"><span>Eigenbeschuss</span>${seg('cf',[[0,'Aus'],[1,'An']],c.ff,!host||st!=='lobby')}</div>
  <div class="cfg"><span>Einsatzarten</span><div class="types">${MTYPE_KEYS.map(k=>`<label><input type="checkbox" data-t="${k}" ${c.types[k]?'checked':''} ${!host||st!=='lobby'?'disabled':''}> ${esc(MTYPES[k].t)}</label>`).join('')}</div></div>
  <div class="cfg"><span>SEK-Lagen pro Schicht</span>${seg('cs',[[0,'keine'],[1,'1'],[2,'2'],[3,'3']],c.sek|0,!host||st!=='lobby')}</div>
  <div class="cfg"><span>SEK-Lagen</span><div class="types">${SEK_KEYS.map(k=>`<label><input type="checkbox" class="stype" data-t="${k}" ${(c.stypes||{})[k]?'checked':''} ${!host||st!=='lobby'?'disabled':''}> ${esc(MTYPES[k].t)}</label>`).join('')}</div></div>
  <div class="seg" style="margin-top:10px">`;
  if(st==='lobby'){h+=`<button class="btn ${READY?'on':'ghost'}" id="brd">${READY?'✓ BEREIT':'BEREIT MELDEN'}</button>`;if(host)h+=`<button class="btn green" id="bst">🚨 SCHICHT BEGINNEN</button>`}
  else if(host){if(st==='active'||st==='brief')h+=`<button class="btn ghost" id="bsk">EINSATZ ÜBERSPRINGEN</button>`;if(st==='return')h+=`<button class="btn" id="bdb">EINSATZBERICHT JETZT</button>`;h+=`<button class="btn red" id="bab">SCHICHT ABBRECHEN</button>`}
  h+=`</div>`;if(!host&&st==='lobby')h+=`<div class="small">Der Schichtleiter startet, sobald alle bereit sind. Vorher: Ausrüstung in der Waffenkammer wählen.</div>`;
  return h}
function cfgFromForm(){const c=JSON.parse(JSON.stringify(M.cfg));return c}
function bindPanel(k){
  if(k==='shift'){const go=()=>{const v=($('#proom').value||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,32);location.search=v?'?room='+v:''};$('#pgo').onclick=go;
    const set=(f)=>{if(!isHost()||!M)return;const c=cfgFromForm();f(c);hostCmd({k:'cfg',c});UI.renderPanel()};
    document.querySelectorAll('#cn button').forEach(b=>b.onclick=()=>set(c=>c.n=+b.dataset.v));
    document.querySelectorAll('#crev button').forEach(b=>b.onclick=()=>set(c=>c.rev=+b.dataset.v));
    document.querySelectorAll('#cd button').forEach(b=>b.onclick=()=>set(c=>c.diff=+b.dataset.v));
    document.querySelectorAll('#cf button').forEach(b=>b.onclick=()=>set(c=>c.ff=+b.dataset.v));
    document.querySelectorAll('.types input:not(.stype)').forEach(b=>b.onchange=()=>set(c=>{c.types[b.dataset.t]=b.checked?1:0;if(!Object.values(c.types).some(Boolean))c.types.tanke=1}));
    document.querySelectorAll('.types input.stype').forEach(b=>b.onchange=()=>set(c=>{c.stypes=c.stypes||{};c.stypes[b.dataset.t]=b.checked?1:0}));
    document.querySelectorAll('#cs button').forEach(b=>b.onclick=()=>set(c=>c.sek=+b.dataset.v));
    document.querySelectorAll('#cu button').forEach(b=>b.onclick=()=>{switchUnit(b.dataset.v);UI.renderPanel()});
    const q=(id,f)=>{const b=$(id);if(b)b.onclick=f};
    q('#brd',()=>{READY=!READY;pushPres();UI.renderPanel()});q('#bst',()=>{hostCmd({k:'start'});UI.closeAll()});q('#bsk',()=>{hostCmd({k:'skip'});UI.closeAll()});
    q('#bab',()=>{if(confirmBtn('#bab'))hostCmd({k:'abort'})});q('#bdb',()=>hostCmd({k:'debrief'}))}
  if(k==='armory'){const L=ME.load;const upd=()=>{save();pushPres();UI.renderPanel()};
    document.querySelectorAll('#ap button').forEach(b=>b.onclick=()=>{L.prim=b.dataset.v;upd()});document.querySelectorAll('#av button').forEach(b=>b.onclick=()=>{L.vest=b.dataset.v;upd()});
    document.querySelectorAll('#ah button').forEach(b=>b.onclick=()=>{L.helm=b.dataset.v;upd()});document.querySelectorAll('#as button').forEach(b=>b.onclick=()=>{L.sec=b.dataset.v;upd()});
    document.querySelectorAll('#ag button').forEach(b=>b.onclick=()=>{L.flash=+b.dataset.v;upd()});document.querySelectorAll('#at button').forEach(b=>b.onclick=()=>{L.taser=b.dataset.v==='1';upd()});
    $('#aeq').onclick=()=>{equip();toast('Ausgerüstet – Munition und Weste aufgefüllt.');UI.closeAll()}}
  if(k==='settings'){$('#svol').oninput=e=>{SET.vol=+e.target.value;if(MASTER)MASTER.gain.value=SET.vol;save()};
    document.querySelectorAll('#sq button').forEach(b=>b.onclick=()=>{SET.q=b.dataset.v==='auto'?'auto':+b.dataset.v;save();if(SET.q!=='auto')setQuality(SET.q);UI.renderPanel()});
    document.querySelectorAll('#stts button').forEach(b=>b.onclick=()=>{SET.tts=b.dataset.v==='1';save();UI.renderPanel()});
    document.querySelectorAll('#sytts button').forEach(b=>b.onclick=()=>{SET.yellTts=b.dataset.v==='1';save();UI.renderPanel()});
    document.querySelectorAll('#stouch button').forEach(b=>b.onclick=()=>{SET.touch=b.dataset.v==='a'?null:b.dataset.v==='1';save();applyTouch();UI.renderPanel()});
    $('#slog').onclick=downloadLog;bindNetSettings()}
  if(k==='debrief'){const b=$('#bnew');if(b)b.onclick=()=>hostCmd({k:'lobby'})}
  if(k==='talk')bindTalk();if(k==='leit')bindLeit()}
function confirmBtn(id){const b=$(id);if(b.dataset.c){return true}b.dataset.c=1;b.textContent='WIRKLICH ABBRECHEN?';return false}
function armoryHtml(){const L=ME.load;const sek=isSek();
  const opt=(o,keys)=>keys.filter(k=>sek||!(o[k]&&o[k].sek)).map(k=>[k,o[k].n]);
  const v=VESTS[L.vest]||VESTS.light,hm=HELMS[L.helm]||HELMS.none;const prim=L.prim!=='none'?WEAP[L.prim]:null,sw=WEAP[L.sec]||WEAP.pistol;
  const wInfo=w=>w?`${w.n}: Schaden ${w.dmg}${w.pel>1?'×'+w.pel:''} · ${w.auto?'Dauerfeuer':'Einzelfeuer'} · Magazin ${w.mag} · Reichweite ${Math.round(w.rng*2)} m`:'keine Langwaffe';
  const prims=[['mp5','MP5'],['mp7','MP7'],['shot','Mehrzweckgewehr'],...(sek?[['g36','G36'],['g28','G28 Präzision']]:[]),['none','keine']];
  return`<h2>${sek?'🛡 SEK-WAFFENKAMMER':'🔫 WAFFENKAMMER'}</h2><div class="small">Ausrüstung wählen und mit <b>AUSRÜSTEN</b> übernehmen.${sek?'':' Plattenträger, SEK-Helm, G36 und G28 gibt es nur beim SEK (Dienstplan → Dienststelle).'}</div>
  <div class="sec">WAFFEN</div>
  <div class="cfg"><span>Langwaffe</span>${seg('ap',prims,L.prim)}</div>
  <div class="cfg"><span>Pistole</span>${seg('as',Object.entries(SECS),L.sec||'pistol')}</div>
  <div class="small eqi">${esc(wInfo(prim))}<br>${esc(wInfo(sw))}</div>
  <div class="cfg"><span>Taser</span>${seg('at',[['1','dabei'],['0','nein']],L.taser?'1':'0')}</div>
  <div class="cfg"><span>Blendgranaten</span>${seg('ag',(sek?[0,1,2,3,4,5]:[0,1,2,3]).map(n=>[n,String(n)]),L.flash)}</div>
  <div class="sec">SCHUTZAUSRÜSTUNG</div>
  <div class="cfg"><span>Körperschutz</span>${seg('av',opt(VESTS,Object.keys(VESTS)),L.vest)}</div>
  <div class="cfg"><span>Helm</span>${seg('ah',opt(HELMS,Object.keys(HELMS)),L.helm||'none')}</div>
  <div class="eqbar"><span>Schutz</span><div class="bar ar"><div style="width:${Math.min(100,(v.arm+hm.arm)/1.4)}%"></div></div><b>${v.arm+hm.arm}</b></div>
  <div class="eqbar"><span>Tempo</span><div class="bar st"><div style="width:${Math.round(v.spd*hm.spd*100)-4}%"></div></div><b>${Math.round(v.spd*hm.spd*100)} %</b></div>
  <div class="small" style="margin:8px 0;line-height:1.15">Unterziehweste: leicht, schützt vor Pistolen. Überzieh- und SK4-Westen halten Langwaffen besser auf, machen aber langsamer. Helm erhöht den Schutz zusätzlich. Taser: nicht tödlich, 13 m. Blendgranaten betäuben alle in Sichtweite – auch Kollegen.</div>
  <button class="btn green" id="aeq">AUSRÜSTEN</button>`}
function settingsHtml(){return`<h2>⚙ EINSTELLUNGEN</h2>
  <div class="cfg"><span>Lautstärke</span><input id="svol" type="range" min="0" max="1" step=".05" value="${SET.vol}"></div>
  <div class="cfg"><span>Grafik</span>${seg('sq',[['auto','Auto'],['2','Hoch'],['1','Mittel'],['0','Niedrig']],SET.q==null?'auto':String(SET.q))}<span class="small">aktuell: ${['Niedrig','Mittel','Hoch'][QL]}</span></div>
  <div class="cfg"><span>Touch-Steuerung</span>${seg('stouch',[['a','Automatisch'],['1','An'],['0','Aus']],SET.touch==null?'a':SET.touch?'1':'0')}</div>
  <div class="sec">STEUERUNG</div><div class="small keys">
  <b>WASD</b> laufen / fahren · <b>Maus</b> zielen · <b>Linksklick</b> schießen · <b>Shift</b> sprinten (Ausdauer, kein Schießen) · <b>C</b> schleichen an/aus (genauer)<br>
  <b>E</b> Aktion (Tür, einsteigen, festnehmen, versorgen – teils halten) · <b>F</b> „Polizei! Hände hoch!“ rufen<br>
  <b>Q</b> Tür eintreten · <b>G</b> Blendgranate · <b>R</b> nachladen · <b>H</b> Martinshorn · <b>Leertaste</b> Handbremse · <b>Mausrad / + −</b> Zoom<br><b>1</b> Sprechen · <b>2</b> Fäuste · <b>3</b> Schlagstock · <b>4</b> Handschellen · <b>5</b> Taser · <b>6</b> Pistole · <b>7</b> Langwaffe<br>
  <b>L</b> Leitstelle · <b>J</b> Hubschrauber anfordern · <b>T</b> Funk-Chat · <b>M</b> Karte (im Hubschrauber: Klick = Absetzpunkt) · <b>Tab</b> Punkte · <b>Esc</b> schließen</div>
  <div class="small" style="margin-top:6px;line-height:1.15">Regeln wie bei Ready or Not: Erst rufen, dann handeln. Schüsse auf Personen, die sich ergeben oder unbewaffnet sind, gelten als unverhältnismäßig und kosten Punkte. Wer sich ergibt: Handschellen anlegen (E halten).</div>
  ${netSettingsHtml()}
  <div class="seg" style="margin-top:10px"><button class="btn ghost" id="slog">PROTOKOLL HERUNTERLADEN</button></div>
  <div class="small">Version ${VERSION}</div>`}
function netSettingsHtml(){const n=loadNet();const inp=(id,ph,val,type)=>`<input id="${id}" type="${type||'text'}" placeholder="${ph}" value="${esc(val||'')}" autocomplete="off">`;
  return`<div class="sec">NETZWERK · TURN-AUSWEICHSERVER</div><div class="small" style="line-height:1.1;margin-bottom:6px">Status: ${TURN_ACTIVE.length?`<span class="ok">aktiv (${esc(TURN_SRC)})</span>`:'<span style="color:#f2c230">nicht aktiv</span>'}${JOIN_ERRORS?` · <span style="color:#ef4444">${JOIN_ERRORS} fehlgeschlagene Verbindung(en)</span>`:''}<br>Nur nötig, wenn sich Kollegen nicht sehen. Gilt nur für diesen Browser.</div>
  ${inp('nturl','TURN-URL(s)',n.urls)}<div class="lrow">${inp('ntuser','Benutzername',n.user)}${inp('ntpass','Passwort',n.pass,'password')}</div>${inp('ntapi','…oder API-URL für Zugangsdaten',n.api)}
  <div class="small" id="nttest"></div><div class="seg"><button class="btn ghost" id="ntt">TESTEN</button><button class="btn ghost" id="ntclr">LEEREN</button><button class="btn green" id="nts">SPEICHERN &amp; NEU VERBINDEN</button></div>`}
function readNetForm(){return{urls:$('#nturl').value.trim(),user:$('#ntuser').value.trim(),pass:$('#ntpass').value,api:$('#ntapi').value.trim()}}
function bindNetSettings(){const out=$('#nttest');if(!out)return;
  $('#ntt').onclick=async()=>{out.textContent='Teste…';const f=readNetForm();let servers=manualServers(f);if(f.api){try{servers=servers.concat(await fetchApi(f.api))}catch(e){out.textContent='✗ API-URL fehlgeschlagen';return}}if(!servers.length&&!f.urls&&!f.api)servers=TURN_ACTIVE;out.textContent=await testTurn(servers)};
  $('#ntclr').onclick=()=>{['nturl','ntuser','ntpass','ntapi'].forEach(i=>$('#'+i).value='');saveNet({});out.textContent='Geleert – SPEICHERN drücken.'};
  $('#nts').onclick=()=>{saveNet(readNetForm());save();location.reload()}}
function reportHtml(full){const ids=new Set(Object.keys(HS));ids.add(MYID);for(const p of PEERS.values())if(validPeer(p))ids.add(p.id);
  const rows=[...ids].map(id=>{const s=HS[id]||{};return{id,name:nameOf(id),color:id===MYID?ME.color:(PEERS.get(id)||{}).color||'#aaa',s,sc:scoreOf(s)}}).sort((a,b)=>b.sc-a.sc);
  const n=M?Math.max(1,(M.res||[]).length):1;const team=rows.reduce((a,r)=>a+r.sc,0);
  let h=`<h2>${full?'📄 EINSATZBERICHT':'PUNKTE'}</h2>`;
  if(full&&M&&M.res&&M.res.length)h+=`<div class="sec">EINSÄTZE</div>`+M.res.map((r,i)=>`<div class="prow"><b>${i+1}. ${esc(r.title)}</b><span class="tsp"></span>${r.fail?'<span style="color:#ef4444">abgebrochen</span>':`<span class="small">${r.arr}/${r.sus||r.arr+r.neut} festgenommen${r.neut?` · ${r.neut} neutralisiert`:''}${r.cas?` · <span style="color:#ef4444">${r.cas} Unbeteiligte tot</span>`:''} · ${Math.floor(r.time/60)}:${String(r.time%60).padStart(2,'0')} min</span>`}</div>`).join('');
  h+=`<table class="rep"><tr><th></th><th title="Festnahmen">🔗</th><th title="Neutralisiert">✖</th><th title="Befreit / gesichert">🤝</th><th title="Unverhältnismäßige Gewalt">⚠</th><th title="Unbeteiligte verletzt">☠</th><th title="Verwundet">✚</th><th>Punkte</th></tr>`+
    rows.map(r=>`<tr><td style="color:${r.color}">${esc(r.name)}</td><td>${r.s.arr||0}</td><td>${r.s.neut||0}</td><td>${r.s.res||0}</td><td>${r.s.unauth||0}</td><td>${r.s.civ||0}</td><td>${r.s.down||0}</td><td><b>${r.sc}</b></td></tr>`).join('')+`</table>`;
  if(full)h+=`<div class="grade">Bewertung: <b>${gradeOf(team,n)}</b> <span class="small">(${team} Punkte im Team)</span></div><div class="small">Festnahme +100 · Neutralisiert +25 · Befreit/gesichert +50 · Unverhältnismäßige Gewalt −150 · Unbeteiligte −200 · Verwundet −40</div>`;
  return h}
function debriefBtns(){return isHost()?`<div class="seg" style="margin-top:10px"><button class="btn green" id="bnew">NEUE SCHICHT</button></div>`:`<div class="small" style="margin-top:8px">Der Schichtleiter startet die nächste Schicht.</div>`}

/* ---- Funk ---- */
function addRadio(m,k,col){RADIO.push({m:String(m),k:k||'radio',col,t:now()});if(RADIO.length>40)RADIO.shift();LASTRADIO=now();UI.radioDirty=true}
function renderRadio(){const el=$('#rlog');const L=RADIO.slice(-7);const t=now();
  el.innerHTML=L.map(r=>{const age=(t-r.t)/1000;const op=age>25?.35:1;const ic=r.k==='radio'?'📻':r.k==='good'?'✅':r.k==='bad'?'⚠':r.k==='chat'?'💬':'ℹ';return`<div class="r ${r.k}" style="opacity:${op}">${ic} ${esc(r.m)}</div>`}).join('')}

/* ---- HUD (4×/s) ---- */
let hudT=0,hudT2=0;
function updateHud(dt){
  if(P.prompt||P.act){const p=P.act?P.act.tgt:P.prompt;const prog=P.act?P.act.t/P.act.need:0;$('#prompt').hidden=false;$('#prompt').innerHTML=`<b>[E]</b> ${esc(p.label)}${P.act?`<div class="pbar"><div style="width:${Math.round(prog*100)}%"></div></div>`:''}`}else $('#prompt').hidden=true;
  hudT-=dt;if(hudT>0&&!UI.dirty)return;hudT=.25;
  const W=WEAP[P.w],a=P.ammo[P.w]||[0,0];const c=myCar();
  let h='';if(P.st==='down')h=`<div class="down">VERWUNDET – Kollegen können dich versorgen.<br>Rückkehr zur Wache in ${Math.max(0,Math.ceil(45-P.downT))} s</div>`;
  else if(c&&c.k==='heli')h=`<div class="wname">🚁 Edelweiß 1 – ${esc(heliStatus())}</div><div class="small">${Math.round(Math.abs(c.v)*7.2)} km/h · ${HELI.ord&&HELI.ord.k==='drop'?'Ziel '+Math.round(dist(c.x,c.y,HELI.ord.x,HELI.ord.y)*2)+' m':'Ziel auf der Karte [M] anklicken'}</div>`;
  else if(c)h=`<div class="wname">${amDriver()?'🚓 Fahrer':'🚓 Beifahrer'}</div><div class="small">${Math.round(Math.abs(c.v)*7.2)} km/h ${amDriver()?`· Martinshorn ${c.sir?'AN':'aus'} [H]`:''}</div>`;
  else h=`<div class="wname">${esc(W.n)}${P.relT>0?' <span class="small">lädt…</span>':''}</div>${W.mag?`<div class="ammo">${a[0]}<span class="small"> / ${a[1]}</span></div>`:`<div class="small">${W.tool==='talk'?'Klick/E auf Person: Gespräch':W.tool==='cuffs'?'Klick halten auf Person, die sich ergeben hat':'Klick: Schlag (nicht tödlich)'}</div>`}<div class="slots">${P.slots.map((w,i)=>w?`<span class="${w===P.w?'on':''}">${i+1} ${esc(WEAP[w].n.split(' ')[0])}</span>`:'').join('')}<span>G ✸×${P.flash}</span></div>`;
  h+=`<div class="bars"><div class="bar hp"><div style="width:${P.hp}%"></div></div><div class="bar ar"><div style="width:${Math.round(P.arm/(P.armMax||100)*100)}%"></div></div>${c?'':`<div class="bar st"><div style="width:${Math.round(P.stam*100)}%"></div></div>`}</div>${P.sneak&&!c?'<div class="small">🤫 schleichen</div>':''}`;
  $('#hud').innerHTML=h;
  // Einsatz
  let o='';if(!M||M.st==='lobby')o=`<b>DIENSTBEGINN</b><div class="small">Dienstplan im Besprechungsraum (oder 📋 oben) · Ausrüstung in der Waffenkammer</div>`;
  else if(M.st==='debrief')o=`<b>EINSATZBERICHT</b>`;
  else if(M.mis){const op=objPos();const cnt=misCounts();o=`<b>${M.st==='return'?'ZURÜCK ZUR WACHE':`EINSATZ ${M.n}/${M.cfg.n}`}</b><div class="mt">${esc(M.mis.title)}</div><div class="small">${esc(M.mis.addr||'')}${op?' · '+Math.round(dist(P.x,P.y,op.x,op.y)*2)+' m':''}</div>`;
    if(M.st!=='return'){const parts=[];if(cnt.sus)parts.push(`Täter ${cnt.susDone}/${cnt.sus}`);if(cnt.hos)parts.push(`Geiseln ${cnt.hosDone}/${cnt.hos}`);if(cnt.civ)parts.push(`Zivilisten ${cnt.civDone}/${cnt.civ}`);if(M.mis.car&&!cnt.sus)parts.push('Fahrzeug stoppen');o+=`<div class="small">${parts.join(' · ')}</div>`;if(M.st==='clear')o+=`<div class="ok">✓ Lage bereinigt</div>`;const sr=sekRole();if(sr&&M.st!=='clear')o+=`<div class="small" style="color:#ff8a7a">${esc(sr)}</div>`}}
  if(NAV)o+=`<div class="small" style="color:#3cc8ff">🧭 Navi: ${esc(NAV.label)} · ${Math.round(dist(P.x,P.y,NAV.x,NAV.y)*2)} m</div>`;
  const mc=myCall();if(mc&&(!M||!M.mis||M.st==='lobby')){o=`<b class="pr${mc.p}">AUFTRAG P${mc.p}</b><div class="mt">${esc(mc.title)}</div><div class="small">${esc(mc.addr)} · ${Math.round(dist(P.x,P.y,mc.x,mc.y)*2)} m</div>`+o}
  {const open=callsList().filter(c=>c.st!=='erledigt'&&c.typ!=='einsatz').length;if(open)o+=`<div class="small">📟 Leitstelle: ${open} offene Einsätze [L]</div>`}
  const ni=incList().length;if(ni)o+=`<div class="small" style="color:#ffcb3d">Nebeneinsätze: ${ni} (gelb auf der Karte)</div>`;
  $('#obj').innerHTML=o;
  const np=[...PEERS.values()].filter(validPeer).length;$('#hshift').textContent=`👮 ${np+1}`+(isHost()?' · ★':'');
  if(UI.radioDirty||UI.dirty){renderRadio();UI.radioDirty=false}
  if(UI.cur==='talk')talkTick();if(UI.cur==='leit'&&(hudT2=(hudT2||0)+1)%8===0)UI.renderPanel();
  if(UI.dirty&&UI.cur&&UI.cur!=='armory'&&UI.cur!=='settings'&&UI.cur!=='talk'){if(!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#panel')))UI.renderPanel()}
  if(UI.score)$('#score').innerHTML=reportHtml(false);
  UI.dirty=false}
