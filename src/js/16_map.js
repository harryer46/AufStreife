/* ===================== STADTKARTE: Zoom, Verschieben, Straßennamen, Adresssuche, Navigation ===================== */
const MAPVW={cx:0,cy:0,s:1.2,open:false,drag:null,moved:false};
let NAV=null;          // {x,y,label,path:[[x,y]...],t}
let ADDR=null,STLBL=null;
const norm=s=>String(s||'').toLowerCase().replace(/ß/g,'ss').replace(/str\.(?=\s|$)/g,'strasse').replace(/straße/g,'strasse').replace(/[‐-]/g,'-').replace(/\s+/g,' ').trim();
function buildAddr(){ADDR=[];const seen=new Set();
  for(const st of STATIONS)ADDR.push({t:st.name,sub:'Dienststelle',x:st.entry.x,y:st.entry.y,k:'station',w:5});
  for(let i=1;i<BLDS.length;i++){const b=BLDS[i];if(!b.entry)continue;const named=b.name&&b.name!==KIND_NAME[b.kind];
    if(b.addr){const key=b.addr+'|'+(named?b.name:'');if(seen.has(key))continue;seen.add(key);ADDR.push({t:named?b.name:b.addr,sub:named?b.addr:(KIND_NAME[b.kind]||''),x:b.entry.x,y:b.entry.y,k:b.kind,w:named?3:1})}
    else if(named&&!seen.has(b.name+b.id)){ADDR.push({t:b.name,sub:streetName(b.entry.x,b.entry.y),x:b.entry.x,y:b.entry.y,k:b.kind,w:2})}}
  const best=new Map();for(const e of RE){if(!e.name||e.cls>9)continue;const o=best.get(e.name);if(!o||e.len>o.len)best.set(e.name,e)}
  for(const[n,e]of best){const p=e.pts[Math.floor(e.pts.length/2)];ADDR.push({t:n,sub:'Straße',x:p[0],y:p[1],k:'street',w:4})}
  for(const a of ADDR)a.n=norm(a.t+' '+a.sub)}
function searchAddr(q){if(!ADDR)buildAddr();q=norm(q);if(q.length<2)return[];const toks=q.split(' ').filter(Boolean);const out=[];
  for(const a of ADDR){let ok=true,sc=a.w;for(const t of toks){const i=a.n.indexOf(t);if(i<0){ok=false;break}if(i===0||a.n[i-1]===' ')sc+=3;if(/^\d/.test(t)&&new RegExp('(^| )'+t.replace(/[.*+?^${}()|[\]\\]/g,'')+'(\\D|$)').test(a.n))sc+=6}
    if(ok)out.push([sc-a.t.length*.02,a])}
  out.sort((p,q)=>q[0]-p[0]);return out.slice(0,8).map(o=>o[1])}
function buildLabels(){STLBL=[];const byName=new Map();for(const e of RE){if(!e.name||e.len<14)continue;(byName.get(e.name)||byName.set(e.name,[]).get(e.name)).push(e)}
  for(const[n,es]of byName){es.sort((a,b)=>b.len-a.len);for(const e of es.slice(0,6)){let acc=0,half=e.len/2;for(let k=1;k<e.pts.length;k++){const a=e.pts[k-1],b=e.pts[k];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+L>=half){const t=(half-acc)/L;let ang=Math.atan2(b[1]-a[1],b[0]-a[0]);if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;STLBL.push({n,x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,a:ang,major:e.cls<=2});break}acc+=L}}}}
/* ---- Navigation ---- */
function setNav(x,y,label){NAV={x,y,label:label||'Markierung',path:null,t:0};navRoute();toast('Navi: '+NAV.label,2000)}
function clearNav(){NAV=null}
function navRoute(){if(!NAV)return;const a=nearestNode(P.x,P.y,true),b=nearestNode(NAV.x,NAV.y,true);const r=routeNodes(a,b);const pts=[[P.x,P.y]];
  if(r){if(RN[a])pts.push([RN[a].x,RN[a].y]);for(const s of r){const P2=s.dir>0?s.e.pts:[...s.e.pts].reverse();for(let k=1;k<P2.length;k++)pts.push(P2[k])}}pts.push([NAV.x,NAV.y]);NAV.path=pts;NAV.t=now();NAV.px=P.x;NAV.py=P.y}
function navTick(){if(!NAV)return;if(dist(P.x,P.y,NAV.x,NAV.y)<6){toast('Ziel erreicht: '+NAV.label,2500);NAV=null;return}if(now()-NAV.t>3000&&dist(P.x,P.y,NAV.px,NAV.py)>8)navRoute()}
function drawNavWorld(){if(!NAV||!NAV.path)return;ctx.strokeStyle='rgba(60,200,255,.35)';ctx.lineWidth=.35;ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash([.8,.6]);ctx.beginPath();const P2=NAV.path;ctx.moveTo(P.x,P.y);for(let k=1;k<P2.length;k++)ctx.lineTo(P2[k][0],P2[k][1]);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#3cc8ff';ctx.beginPath();ctx.arc(NAV.x,NAV.y,.5,0,7);ctx.fill()}
function drawNavMini(g,ox,oy,s,lw){if(!NAV||!NAV.path)return;g.strokeStyle='#3cc8ff';g.lineWidth=lw||2;g.lineJoin='round';g.beginPath();const P2=NAV.path;g.moveTo(ox+P.x*s,oy+P.y*s);for(let k=1;k<P2.length;k++)g.lineTo(ox+P2[k][0]*s,oy+P2[k][1]*s);g.stroke();
  g.fillStyle='#3cc8ff';g.beginPath();g.arc(ox+NAV.x*s,oy+NAV.y*s,5,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke()}
/* ---- große Karte ---- */
function openMap(){MAPVW.open=true;$('#bigmap').hidden=false;if(!MAPVW.init){MAPVW.init=1;MAPVW.cx=P.x;MAPVW.cy=P.y;MAPVW.s=1.4}if(!STLBL)buildLabels();if(!ADDR)setTimeout(buildAddr,30)}
function closeMap(){MAPVW.open=false;$('#bigmap').hidden=true;a_blur()}
function mapZoom(f,sx,sy){const c=$('#bmc');const W=c.clientWidth,H=c.clientHeight;sx=sx==null?W/2:sx;sy=sy==null?H/2:sy;const wx=MAPVW.cx+(sx-W/2)/MAPVW.s,wy=MAPVW.cy+(sy-H/2)/MAPVW.s;
  MAPVW.s=clamp(MAPVW.s*f,.25,24);MAPVW.cx=wx-(sx-W/2)/MAPVW.s;MAPVW.cy=wy-(sy-H/2)/MAPVW.s}
function mapToWorld(sx,sy){const c=$('#bmc');return{x:MAPVW.cx+(sx-c.clientWidth/2)/MAPVW.s,y:MAPVW.cy+(sy-c.clientHeight/2)/MAPVW.s}}
function drawBigMap(){const c=$('#bmc');const W=Math.round(c.clientWidth*DPR),H=Math.round(c.clientHeight*DPR);if(c.width!==W||c.height!==H){c.width=W;c.height=H}const g=c.getContext('2d');
  const k=MAPVW.s*DPR;const vx0=MAPVW.cx-W/2/k,vy0=MAPVW.cy-H/2/k;g.setTransform(1,0,0,1,0,0);g.fillStyle='#14161c';g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;
  let sb=.25;for(const b of[.25,.5,1,2,4,8,16])if(b>=k*.9){sb=b;break}else sb=b;MINI_BUDGET=4;miniFrame();
  for(let cy=Math.floor(vy0/MCHU);cy<=Math.floor((vy0+H/k)/MCHU);cy++)for(let cx=Math.floor(vx0/MCHU);cx<=Math.floor((vx0+W/k)/MCHU);cx++){if(cx<0||cy<0||cx*MCHU>MW||cy*MCHU>MH)continue;
    const X=Math.floor((cx*MCHU-vx0)*k),Y=Math.floor((cy*MCHU-vy0)*k),S=Math.ceil(MCHU*k)+1;const im=miniChunk(cx,cy,sb)||miniAny(cx,cy,sb);if(im)g.drawImage(im,X,Y,S,S);else if(MINI)g.drawImage(MINI,cx*MCHU*MS,cy*MCHU*MS,MCHU*MS,MCHU*MS,X,Y,S,S)}
  const S2=(x,y)=>[(x-vx0)*k,(y-vy0)*k];g.textAlign='center';g.textBaseline='middle';
  // Straßennamen
  if(MAPVW.s>=2.2&&STLBL){g.font=`${Math.round(12*DPR)}px VT323, monospace`;const occ=new Set();for(const L of STLBL){if(!L.major&&MAPVW.s<3.5)continue;const[x,y]=S2(L.x,L.y);if(x<-50||y<-20||x>W+50||y>H+20)continue;const key=Math.floor(x/(90*DPR))+','+Math.floor(y/(30*DPR));if(occ.has(key))continue;occ.add(key);
    g.save();g.translate(x,y);g.rotate(L.a);g.lineWidth=3*DPR;g.strokeStyle='rgba(20,22,28,.85)';g.strokeText(L.n,0,0);g.fillStyle='#f2efe6';g.fillText(L.n,0,0);g.restore()}}
  // Orte
  if(MAPVW.s>=1.1){g.font=`${Math.round(11*DPR)}px VT323, monospace`;const occ=new Set();for(const b of NAMED){const[x,y]=S2(b.entry.x,b.entry.y);if(x<0||y<0||x>W||y>H)continue;const col={bank:'#7fd1ff',bar:'#ffb36b',gas:'#ffe066',shop:'#b8f28a',kiosk:'#b8f28a',station:'#7fb4ff',hospital:'#ff8a8a',hotel:'#d0b0ff',church:'#e0d6c0'}[b.kind]||'#ddd';
    g.fillStyle=col;g.beginPath();g.arc(x,y,3*DPR,0,7);g.fill();if(MAPVW.s>=2.6||b.kind==='station'){const key=Math.floor(x/(70*DPR))+','+Math.floor(y/(18*DPR));if(occ.has(key))continue;occ.add(key);g.fillStyle='rgba(0,0,0,.6)';const t=b.name.slice(0,26);const w=g.measureText(t).width+6*DPR;g.fillRect(x-w/2,y-17*DPR,w,13*DPR);g.fillStyle=col;g.fillText(t,x,y-10*DPR)}}}
  // Einsätze, Einheiten, Navigation, Spieler
  for(const c2 of callsList()){if(c2.st==='erledigt')continue;const[x,y]=S2(c2.x,c2.y);g.strokeStyle=c2.p===1?'#ff3b3b':c2.p===2?'#ff9f1a':'#ffd84d';g.lineWidth=2.5*DPR;g.strokeRect(x-7*DPR,y-7*DPR,14*DPR,14*DPR);g.fillStyle=g.strokeStyle;g.font=`${Math.round(11*DPR)}px VT323, monospace`;g.fillText('P'+c2.p,x,y)}
  for(const car of CARS.values()){const col=car.k==='pol'?'#8fb8ff':car.k==='npol'?'#8fb8ff':car.k==='rtw'?'#ffffff':car.k==='fw'?'#ff4b3b':car.k==='sek'?'#222':car.k==='heli'?'#33e0ff':car.k==='sus'&&car.flee?'#ff3b3b':null;if(!col)continue;const[x,y]=S2(car.x,car.y);g.fillStyle=col;g.fillRect(x-3*DPR,y-3*DPR,6*DPR,6*DPR)}
  for(const st of STATIONS){const[x,y]=S2(st.entry.x,st.entry.y);g.fillStyle=st===myStation()?'#3a7bff':'#7fa8ff';g.fillRect(x-5*DPR,y-5*DPR,10*DPR,10*DPR);g.fillStyle='#fff';g.font=`${Math.round(12*DPR)}px VT323, monospace`;g.fillText(st.short,x,y-12*DPR)}
  drawNavMini(g,-vx0*k,-vy0*k,k,3*DPR);
  {const h=heliCar();if(h){const[x,y]=S2(h.x,h.y);g.font=`${16*DPR}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('🚁',x,y);g.textBaseline='alphabetic';
    const o=HELI.ord;if(o&&o.k!=='base'){const[a,b]=S2(o.x,o.y);g.strokeStyle='#3cc8ff';g.lineWidth=2*DPR;g.setLineDash([6*DPR,5*DPR]);g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();g.setLineDash([]);g.beginPath();g.arc(a,b,7*DPR,0,7);g.stroke()}}
    if(M&&M.mis&&M.mis.stg&&M.st!=='clear'){const[x2,y2]=S2(M.mis.stg.x,M.mis.stg.y);g.fillStyle='#e8c03a';g.font=`bold ${12*DPR}px sans-serif`;g.textAlign='center';g.fillText('BR',x2,y2+4*DPR)}
    if(inHeli()){g.fillStyle='#3cc8ff';g.font=`bold ${15*DPR}px sans-serif`;g.textAlign='center';g.fillText('🚁 Klick auf die Karte = Absetzpunkt für den Hubschrauber',g.canvas.width/2,46*DPR)}}
  for(const p of PEERS.values()){if(!p.seen||!validPeer(p))continue;const[x,y]=S2(p.dx,p.dy);g.fillStyle=p.color;g.beginPath();g.arc(x,y,5*DPR,0,7);g.fill();g.fillStyle='#fff';g.fillText(p.name,x,y-12*DPR)}
  const[mx,my]=S2(P.x,P.y);g.fillStyle='#fff';g.beginPath();g.arc(mx,my,6*DPR,0,7);g.fill();g.strokeStyle=ME.color;g.lineWidth=2*DPR;g.stroke();g.beginPath();g.moveTo(mx,my);g.lineTo(mx+Math.cos(P.a)*16*DPR,my+Math.sin(P.a)*16*DPR);g.stroke();
  $('#mscale').textContent=`${Math.round(100/MAPVW.s*2)} m`}
(function(){const bm=$('#bigmap'),c=$('#bmc');const pts=new Map();let pinch=0;
  c.addEventListener('wheel',e=>{e.preventDefault();const r=c.getBoundingClientRect();mapZoom(e.deltaY>0?.85:1.18,e.clientX-r.left,e.clientY-r.top)},{passive:false});
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});MAPVW.moved=false;if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  c.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(pts.size===1){MAPVW.cx-=dx/MAPVW.s;MAPVW.cy-=dy/MAPVW.s;if(Math.abs(dx)+Math.abs(dy)>2)MAPVW.moved=true}
    p.x=e.clientX;p.y=e.clientY;if(pts.size===2){const[a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0){const r=c.getBoundingClientRect();mapZoom(d/pinch,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top)}pinch=d;MAPVW.moved=true}});
  const up=e=>{const was=pts.size;pts.delete(e.pointerId);if(pts.size<2)pinch=0;if(was===1&&!MAPVW.moved&&e.type==='pointerup'){const r=c.getBoundingClientRect();const w=mapToWorld(e.clientX-r.left,e.clientY-r.top);if(heliTarget(w.x,w.y))return;setNav(w.x,w.y,streetName(w.x,w.y))}};
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
  $('#mzin').onclick=()=>mapZoom(1.5);$('#mzout').onclick=()=>mapZoom(1/1.5);$('#mme').onclick=()=>{MAPVW.cx=P.x;MAPVW.cy=P.y};$('#mclr').onclick=()=>{clearNav();toast('Navi beendet',1200)};$('#mx').onclick=closeMap;
  const inp=$('#msearch'),res=$('#mres');let hits=[];
  const show=()=>{hits=searchAddr(inp.value);res.innerHTML=hits.map((a,i)=>`<div class="mhit" data-i="${i}"><b>${esc(a.t)}</b> <span class="small">${esc(a.sub||'')} · ${Math.round(dist(P.x,P.y,a.x,a.y)*2)} m</span></div>`).join('')||(inp.value.trim().length>1?'<div class="small" style="padding:4px">Nichts gefunden</div>':'');
    res.querySelectorAll('.mhit').forEach(el=>el.onclick=()=>pickHit(hits[+el.dataset.i]))};
  const pickHit=a=>{if(!a)return;setNav(a.x,a.y,a.t);MAPVW.cx=a.x;MAPVW.cy=a.y;MAPVW.s=Math.max(MAPVW.s,4);res.innerHTML='';inp.value=a.t;inp.blur()};
  inp.addEventListener('input',show);inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')pickHit(hits[0]);if(e.key==='Escape'){inp.blur();res.innerHTML=''}});
})();
// Zoom-Knöpfe für die Spielansicht (Touch & Maus)
$('#gzin').onclick=()=>{CAM.zm=clamp(CAM.zm*1.2,.45,3)};$('#gzout').onclick=()=>{CAM.zm=clamp(CAM.zm/1.2,.45,3)};
