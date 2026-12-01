/* ===================== GESPRÄCHE, ANWEISUNGEN, NAHKAMPF ===================== */
const VORN=['Lukas','Anna','Mehmet','Sophie','Jonas','Elena','Tobias','Laura','Ahmet','Julia','Marco','Katharina','Felix','Ayşe','Stefan','Nina','Daniel','Lea','Tim','Sandra','Hans','Ingrid','Dragan','Maria','Kevin','Jana','Paul','Svenja','Yusuf','Claudia'];
const NACHN=['Müller','Schmidt','Schneider','Fischer','Weber','Wagner','Becker','Hoffmann','Schäfer','Koch','Yılmaz','Bauer','Richter','Klein','Wolf','Schröder','Neumann','Schwarz','Kaya','Zimmermann','Braun','Krüger','Hofmann','Hartmann','Lange','Kovač','Maier','Huber','Kaiser','Fuchs'];
const ROLE_NAME={pas:'Passant',jog:'Jogger',loit:'Person',drunk:'Person (angetrunken)',thief:'Person',dealer:'Person',gaff:'Schaulustiger'};
function hash32(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function personOf(n){const h=hash32(n.id);return{name:VORN[h%VORN.length]+' '+NACHN[(h>>>8)%NACHN.length],year:1950+((h>>>16)%56),street:RE.length?(RE[(h>>>4)%RE.length].name||'Hauptstraße'):'Hauptstraße',nr:1+(h>>>20)%80}}
function talkTarget(maxD){maxD=maxD||2.6;let best=null,bd=maxD;for(const n of NPCS.values()){if(n.unit||n.st==='dead'||n.st==='gone'||n.k==='hos'&&n.st==='hostage')continue;if(Math.abs(n.x-P.x)>maxD||Math.abs(n.y-P.y)>maxD)continue;
  const d=dist(P.x,P.y,n.x,n.y);if(d>=bd)continue;const fa=Math.abs(angDiff(P.a,Math.atan2(n.y-P.y,n.x-P.x)));if(fa>1.2&&d>.9)continue;if(!los(P.x,P.y,n.x,n.y))continue;bd=d;best=n}return best}
/* ---- Dialog (Client) ---- */
let TALK=null; // {id, log:[]}
const OPT={
  hi:'Guten Tag, Polizei. Alles in Ordnung?',id:'Ihren Ausweis bitte.',see:'Haben Sie hier etwas Auffälliges gesehen?',go:'Bitte gehen Sie weiter.',stay:'Bleiben Sie bitte hier stehen.',
  follow:'Folgen Sie mir bitte.',release:'Danke, Sie können gehen.',down:'Polizei! Auf den Boden!',
  calm:'Beruhigen Sie sich! Ganz ruhig.',ask:'Was ist hier los?',evict:'Platzverweis! Verlassen Sie sofort den Bereich.',arrest:'Hände auf den Rücken, Sie sind vorläufig festgenommen.',
  escort:'Mitkommen, Sie werden abgeführt.'};
function talkOptions(n){if(n.st==='cuffed')return['id','escort','stay'];
  if(n.k==='sus')return['calm','ask','id','evict','arrest'];
  if(n.k==='hos'||n.k==='civ')return['hi','see','follow','stay','go','release'];
  return['hi','id','see','go','stay','follow','release','down']}
function openTalk(n){if(!n)return;if(n.k==='sus'&&(n.st==='fight'||n.st==='flee')){toast('Die Person reagiert nicht – erst rufen (F) oder sichern.');return}
  if(!TALK||TALK.id!==n.id)TALK={id:n.id,log:[]};UI.open('talk')}
function talkHtml(){const n=TALK&&NPCS.get(TALK.id);if(!n)return'<h2>💬 GESPRÄCH</h2><div class="small">Die Person ist nicht mehr da.</div>';
  const who=n.k==='sus'?(n.id[0]==='a'?(ROLE_LABEL[n.r]||'Verdächtige Person'):'Tatverdächtiger'):n.k==='hos'?'Geisel':n.k==='civ'?'Zeuge / Zivilist':ROLE_NAME[n.r]||'Person';
  const known=TALK.name?` – ${esc(TALK.name)}`:'';
  return`<h2>💬 GESPRÄCH</h2><div class="small">${esc(who)}${known} · ${n.st==='cuffed'?'gefesselt':n.st==='surr'?'ergibt sich':n.k==='sus'?'angespannt':'ruhig'}</div>
  <div class="tlog">${TALK.log.slice(-8).map(l=>`<div class="${l.me?'me':'npc'}">${l.me?'Du':'Person'}: ${esc(l.t)}</div>`).join('')||'<div class="small">Was sagst du?</div>'}</div>
  <div class="topts">${talkOptions(n).map(o=>`<button class="btn ghost" data-o="${o}">${esc(OPT[o])}</button>`).join('')}</div><div class="small">Esc schließt · Mit 1 (Sprechen) und Klick oder E sprichst du Personen an.</div>`}
function bindTalk(){document.querySelectorAll('.topts button').forEach(b=>b.onclick=()=>{const n=TALK&&NPCS.get(TALK.id);if(!n)return;const o=b.dataset.o;TALK.log.push({me:1,t:OPT[o]});TALK.wait=now();toHost({t:'tk',n:n.id,o});UI.renderPanel()})}
function talkTick(){const n=TALK&&NPCS.get(TALK.id);if(!n||dist(P.x,P.y,n.x,n.y)>5||P.car){UI.closeAll();TALK=null}}
function onSay(d){const n=NPCS.get(d.n);if(n)n.bubble={t:String(d.m).slice(0,70),until:now()+3500};
  const cop=d.by===MYID?P:PEERS.get(d.by);if(cop&&d.q)cop.bubble={t:String(d.q).slice(0,50),until:now()+2500};
  if(TALK&&TALK.id===d.n){if(d.by!==MYID&&d.q)TALK.log.push({me:0,t:'(Kollege) '+d.q});TALK.log.push({me:0,t:d.m});if(d.name)TALK.name=d.name;if(UI.cur==='talk')UI.renderPanel()}}
/* ---- Nahkampf (Client) ---- */
function meleeHit(w){const W=WEAP[w];let best=null,bd=W.rng+.25;for(const n of NPCS.values()){if(n.st==='dead'||n.st==='gone')continue;if(Math.abs(n.x-P.x)>2||Math.abs(n.y-P.y)>2)continue;const d=dist(P.x,P.y,n.x,n.y);if(d>=bd)continue;
    if(Math.abs(angDiff(P.a,Math.atan2(n.y-P.y,n.x-P.x)))>.9)continue;bd=d;best=n}
  SND.punch(P.x,P.y);addFx({k:'swing',x:P.x,y:P.y,a:P.a,r:W.rng,dur:150});
  ev({t:'ml',w,n:best?best.id:'',x:Math.round(P.x*100),y:Math.round(P.y*100),a:Math.round(P.a*100)})}
/* ---- Host: Antworten und Verhalten ---- */
const R_=a=>a[(Math.random()*a.length)|0];
function compass(dx,dy){const a=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;return['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'][Math.round(a/45)%8]}
function hostTalk(d){const n=NPCS.get(d.n),c=copPos(d.by);if(!n||!c||dist(n.x,n.y,c.x,c.y)>5||n.st==='dead')return;const o=d.o;const pi=personOf(n);let m='…',name=null;
  const drunk=n.r==='drunk',sus=n.k==='sus',mor=n.morale==null?.5:n.morale;
  const order=(k,extra)=>{n.ord=Object.assign({k,cop:d.by,until:now()+(k==='follow'?90000:k==='stay'?25000:60000)},extra||{})};
  if(o==='hi'){m=n.st==='panic'||n.st==='cower'?R_(['Da wurde geschossen! Ich hab Angst!','Bitte helfen Sie mir!','Was ist da los?']):drunk?R_(['Wasss willst du, Bulle?','Alles bestens, Herr Wachtmeister… hicks.','Lass mich in Ruhe!']):n.r==='jog'?R_(['Alles gut, bin nur am Joggen.','Ja, danke. Schönen Tag noch!']):R_(['Ja, alles in Ordnung.','Guten Tag. Ja, danke.','Alles gut, ist was passiert?','Ja. Warum fragen Sie?'])}
  else if(o==='id'){name=pi.name;
    if((n.r==='thief'||n.r==='dealer')&&n.k==='amb'&&Math.random()<.5){
      if(Math.random()<.45){m=R_(['Äh… Moment… *rennt los*','Vergiss es!']);n.k='sus';n.st='flee';n.wp=n.r==='dealer'&&Math.random()<.4?'knife':'none';n.morale=.3;n.inc=n.r;INCS.set(n.id,{t:'Flüchtige Person nach Ausweiskontrolle',x:n.x,y:n.y,r:n.r});hostRadio(`${nameOf(d.by)}: Person flüchtet bei Kontrolle, ${streetName(n.x,n.y)}!`,'bad')}
      else{m=`Hier… ${pi.name}, geboren ${pi.year}.`;n.k='sus';n.st='surr';n.wp='none';n.morale=.2;n.inc=n.r;INCS.set(n.id,{t:'Zur Festnahme ausgeschrieben',x:n.x,y:n.y,r:n.r});hostRadio(`Leitstelle an ${nameOf(d.by)}: ${pi.name} ist zur Festnahme ausgeschrieben.`,'radio')}}
    else if(drunk&&Math.random()<.35)m='Hab ich nich dabei… *rülps*';
    else{m=`${pi.name}, geboren ${pi.year}, wohnhaft ${pi.street} ${pi.nr}.`;if(!sus)setTimeout(()=>hostRadio(`Leitstelle an ${nameOf(d.by)}: Keine Erkenntnisse zu ${pi.name}.`,'radio'),1500)}}
  else if(o==='see'){const mp=M&&M.st==='active'&&M.mis?objPos():null;const inc=[...INCS.values()].sort((a,b)=>dist(a.x,a.y,n.x,n.y)-dist(b.x,b.y,n.x,n.y))[0];
    const tgt=mp&&dist(mp.x,mp.y,n.x,n.y)<250?mp:inc&&dist(inc.x,inc.y,n.x,n.y)<150?inc:null;
    if(tgt&&Math.random()<.8){const dd=Math.round(dist(tgt.x,tgt.y,n.x,n.y)*2/10)*10;m=dd<15?'Ja! Gleich hier, da drüben!':`Ja, da war was – Richtung ${compass(tgt.x-n.x,tgt.y-n.y)}, ${streetName(tgt.x,tgt.y)}, vielleicht ${dd} Meter.`}
    else m=R_(['Nein, mir ist nichts aufgefallen.','Nicht wirklich, tut mir leid.','Nur der übliche Verkehr.'])}
  else if(o==='go'){if(drunk&&Math.random()<.4)m='Ich geh, wann ICH will!';else{m=R_(['Okay, ich geh ja schon.','In Ordnung.','Ja, schon gut.']);const a=Math.atan2(n.y-c.y,n.x-c.x);order('leave',{x:n.x+Math.cos(a)*30,y:n.y+Math.sin(a)*30});if(n.st==='cower')n.st=n.k==='amb'?'walk':'idle'}}
  else if(o==='stay'){m=drunk&&Math.random()<.3?'Pfff…':R_(['Okay.','Ja, ich warte hier.','In Ordnung.']);order('stay')}
  else if(o==='follow'||o==='escort'){if(drunk&&Math.random()<.3)m='Nö.';else{m=n.st==='cuffed'?R_(['Ich hab nichts gemacht!','Das wird ein Nachspiel haben!','…']):R_(['Ja, ich komme.','Okay, wohin?','Bin direkt hinter Ihnen.']);order('follow')}}
  else if(o==='release'){m=R_(['Danke, schönen Tag noch.','Tschüss.','Danke!']);delete n.ord}
  else if(o==='down'){m=R_(['Okay, okay!','Nicht schießen!']);n.st=n.k==='amb'?'cower':n.st;n.panicT=8}
  else if(o==='calm'){if(Math.random()<(1-mor)*.95){m=R_(['Ist ja gut… ist ja gut.','Okay, okay, ich bin ruhig.','Schon gut, Mann.']);n.morale=mor-.3;if(n.st==='alert')n.st='idle'}
    else{m=R_(['Ich soll mich beruhigen?!','Fass mich nicht an!','Verpiss dich!']);n.morale=mor-.08;if(n.melee&&Math.random()<.2){n.st='fight';m='Jetzt reicht’s!'}}}
  else if(o==='ask'){m=n.r==='drunk'?R_(['Der Typ da hat mich angemacht!','Gar nix is los!','Ich will nur mein Bier trinken!']):n.r==='dealer'?R_(['Nix, ich steh hier nur.','Ich warte auf einen Kumpel.']):n.r==='thief'?R_(['Was soll los sein? Ich geh nur spazieren.']):R_(['Das geht Sie nichts an!','Ich hab nichts getan!','Fragen Sie doch die anderen!'])}
  else if(o==='evict'){if(n.id[0]==='a'&&Math.random()<(1-mor)*.9+.1){m=R_(['Ja ja, ich geh ja schon.','Schon gut, bin weg.','Pff… okay.']);INCS.delete(n.id);stat(d.by).res++;hostRadio(`${nameOf(d.by)}: Platzverweis erteilt, Person entfernt sich.`,'good');
      n.k='amb';n.st='walk';n.r='pas';n.melee=false;const a=Math.atan2(n.y-c.y,n.x-c.x);order('leave',{x:n.x+Math.cos(a)*40,y:n.y+Math.sin(a)*40})}
    else{m=R_(['Ich bleib hier!','Mach doch was!','Nö.']);n.morale=mor-.1}}
  else if(o==='arrest'){if(Math.random()<(1-mor)*.85+(n.st==='surr'?.5:0)){m=R_(['Okay… okay. Ich komm mit.','Scheiße…','Ich hab doch nichts gemacht!']);n.st='surr';n.dropWp=n.wp;n.wp='none'}
    else if(Math.random()<.5){m='Vergiss es!';n.st='flee'}else{m=n.melee?'Komm doch her!':'Nein!';n.st=n.melee?'fight':'flee'}}
  const msg={t:'say',n:n.id,m,q:OPT[o],name};msg.by=d.by;if(ROOM)ROOM.ev(msg);onEvent(d.by,msg,true);WS_FORCE=true}
function hostMelee(d){const n=NPCS.get(d.n);const W=WEAP[d.w];if(!n||!W||n.st==='dead'||n.st==='gone')return;const c=copPos(d.by);if(!c||dist(c.x,c.y,n.x,n.y)>W.rng+.8)return;
  const innocent=n.k!=='sus';const unauth=n.k==='sus'&&['surr','cuffed'].includes(n.st);
  if(innocent&&!n.flagged){n.flagged=1;stat(d.by).civ++;callAdd('gewalt',n.x,n.y,{title:'Körperverletzung durch Polizei gemeldet'});hostRadio(`Leitstelle: Beschwerde – Unbeteiligte Person geschlagen (${nameOf(d.by)}).`,'bad')}
  else if(unauth&&!n.flagged){n.flagged=1;stat(d.by).unauth++;hostRadio(`Leitstelle: Unverhältnismäßige Gewalt gemeldet (${nameOf(d.by)}).`,'bad')}
  n.hp-=W.dmg;n.morale=(n.morale==null?.5:n.morale)-.2;addBlood(n.x,n.y,.4);if(n.hp<45&&!n.injCall){n.injCall=1;dispInjured(n)}
  if(n.hp<=0){n.hp=1;n.st='stun';n.stunT=5;WS_FORCE=true;return}
  if(Math.random()<W.stun&&n.st!=='cuffed'){n.st='stun';n.stunT=2+Math.random()*1.5}
  else if(n.k==='amb'){n.st='panic';n.panicT=5;n.px=c.x;n.py=c.y}
  else if(n.k==='sus'&&(n.st==='idle'||n.st==='alert')){n.st=n.melee||n.wp!=='none'?'fight':'flee'}
  WS_FORCE=true}
// Anweisungen ausführen (Host): folgen, stehen bleiben, weggehen
function ordTick(n,dt){const o=n.ord;if(!o)return false;if(now()>o.until||['dead','gone','fight','flee','stun','panic'].includes(n.st)){delete n.ord;return false}
  if(o.k==='stay'){const c=copPos(o.cop);if(c)n.a+=angDiff(n.a,Math.atan2(c.y-n.y,c.x-n.x))*Math.min(1,dt*3);return true}
  if(o.k==='follow'){const c=copPos(o.cop);if(!c){delete n.ord;return false}const d=dist(n.x,n.y,c.x,c.y);if(d>1.1){if(d>3)followPath(n,c.x,c.y,1.7,dt);else{n.a=Math.atan2(c.y-n.y,c.x-n.x);moveNpc(n,c.x,c.y,1.4,dt)}}return true}
  if(o.k==='leave'){n.a=Math.atan2(o.y-n.y,o.x-n.x);if(followPath(n,o.x,o.y,.9,dt)||dist(n.x,n.y,o.x,o.y)<1){delete n.ord;n.pe=null}return true}
  return false}

// Tackle (Host): Person geht zu Boden, Verdächtige sind danach einige Sekunden wehrlos (fesseln!)
function hostTackle(d){const n=NPCS.get(d.n);if(!n||n.st==='dead'||n.st==='gone')return;const c=copPos(d.by);if(!c||dist(c.x,c.y,n.x,n.y)>2.5)return;
  const innocent=n.k!=='sus';const unauth=n.k==='sus'&&['surr','cuffed'].includes(n.st);
  if(innocent&&!n.flagged&&!['cop','med','ff','sek'].includes(n.k)){n.flagged=1;stat(d.by).civ++;callAdd('gewalt',n.x,n.y,{title:'Körperverletzung durch Polizei gemeldet'});hostRadio(`Leitstelle: Beschwerde – Unbeteiligte Person umgerissen (${nameOf(d.by)}).`,'bad')}
  else if(unauth&&!n.flagged){n.flagged=1;stat(d.by).unauth++;hostRadio(`Leitstelle: Unverhältnismäßige Gewalt gemeldet (${nameOf(d.by)}).`,'bad')}
  if(n.st==='cuffed'||['cop','med','ff','sek'].includes(n.k))return;
  const a=(d.a||0)/100;const nx=n.x+Math.cos(a)*.7,ny=n.y+Math.sin(a)*.7;if(walkable(nx,ny)){n.x=nx;n.y=ny}
  n.hp-=6;n.morale=(n.morale==null?.5:n.morale)-.35;n.st='stun';n.stunT=4.5+Math.random()*1.5;n.a=a;
  if(n.k==='sus'&&n.wp!=='none'&&Math.random()<.6){DECALS.push({k:'gun',x:n.x+.4,y:n.y+.2,a:Math.random()*6});n.dropWp=n.wp;n.wp='none'}
  npcSay(n,R_(n.k==='sus'?['Uff!','Lass mich los!','Aua, Mann!']:['Aaah!','Was soll das?!','Hilfe!']),true);WS_FORCE=true}
