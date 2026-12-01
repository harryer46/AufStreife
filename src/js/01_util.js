/* ===================== UTIL ===================== */
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const dist=(ax,ay,bx,by)=>Math.hypot(bx-ax,by-ay);
const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const R=Math.random;
const pick=(arr,r)=>arr[Math.floor((r||R)()*arr.length)];
const now=()=>performance.now();
function cleanName(n){n=String(n||'').replace(/[<>]/g,'').trim().slice(0,16);return n||'Kollege'}
const COLORS=['#ffcb3d','#4ea1ff','#3ddc6b','#ff6b6b','#c084fc','#f97316','#22d3ee','#f472b6'];
function validColor(c){return COLORS.includes(c)?c:COLORS[0]}
let toastT=0;
function toast(m,ms){const el=$('#toast');if(!el)return;el.textContent=m;el.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>el.style.display='none',ms||3200)}
function uid(){return Math.random().toString(36).slice(2,8)}

/* ---- Protokoll (Fehlersuche) – wie Pocket Peasants ---- */
const LOGB=[];const LOG_T0=Date.now();
function plog(...a){try{const t=new Date();const ts=t.toTimeString().slice(0,8)+'.'+String(t.getMilliseconds()).padStart(3,'0');
  LOGB.push(ts+' '+a.map(x=>typeof x==='string'?x:(()=>{try{return JSON.stringify(x)}catch(e){return String(x)}})()).join(' '));if(LOGB.length>3000)LOGB.splice(0,500)}catch(e){}}
{const ce=console.error.bind(console);console.error=(...a)=>{plog('[console.error]',...a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,3).join(' | '):x));ce(...a)}}
addEventListener('error',e=>{plog('[fehler]',e.message,e.filename+':'+e.lineno);showErr(e.message)});
addEventListener('unhandledrejection',e=>plog('[promise]',String(e.reason&&e.reason.message||e.reason)));
function showErr(m){const b=document.getElementById('errbox');if(!b)return;b.textContent='⚠ Fehler: '+String(m).slice(0,200)+' — Protokoll unter ⚙';b.style.display='block';clearTimeout(showErr.t);showErr.t=setTimeout(()=>b.style.display='none',8000)}
function logText(){const L=['Police Simulator Protokoll — v'+VERSION,'Erstellt: '+new Date().toISOString(),'Browser: '+navigator.userAgent,'Bildschirm: '+innerWidth+'×'+innerHeight];
  try{L.push('Spieler: '+(ME?ME.name:'—')+' · Peer: '+MYID+' · Host: '+(isHost()?'ja':'nein'),'Raum: '+ROOM_ID+' · verbunden: '+(ROOM?'ja':'nein')+' · TURN: '+TURN_ACTIVE.length+(TURN_SRC?' ('+TURN_SRC+')':''));
    L.push('Schicht: '+(M?M.st+' · Einsatz '+(M.n||0)+'/'+(M.cfg?M.cfg.n:0):'—'));
    if(ROOM)L.push('Andere: '+[...PEERS.values()].map(p=>`${p.name} [${p.id}] v${p.v} ${pingOf(p.id)??'?'}ms`).join(' · '))}catch(e){L.push('Status-Fehler: '+e.message)}
  return L.join('\n')+'\n\n--- Ereignisse ---\n'+LOGB.join('\n')+'\n'}
function downloadLog(){try{const b=new Blob([logText()],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='policesim-protokoll-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.txt';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}catch(e){toast('Download fehlgeschlagen')}}
