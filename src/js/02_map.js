/* ===================== KARTE: Stuttgart-Kessel aus OpenStreetMap (1 Kachel ≈ 2 m) ===================== */
const T={GRASS:0,ROAD:1,WALK:2,WALL:3,FLOOR:4,DOOR:5,TREE:6,FURN:7,PARK:8,WIN:9,FENCE:10,PUMP:11,COUNTER:12,BOARD:13,BUSH:14,HOF:15,WATER:16,RAIL:17};
let MW=0,MH=0,TILE=null,BLD=null;
const BLDS=[],DOORS=[],OBJS=[],STATIONS=[],NAMED=[];
const DOORMAP=new Map();
const SOLID=new Uint8Array(32);[T.WALL,T.TREE,T.FURN,T.WIN,T.FENCE,T.PUMP,T.COUNTER,T.BOARD,T.WATER].forEach(t=>SOLID[t]=1);
const ti=(x,y)=>y*MW+x;
const inMap=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;
function tget(x,y){return inMap(x,y)?TILE[ti(x,y)]:T.WALL}
function tset(x,y,t){if(inMap(x,y))TILE[ti(x,y)]=t}
function doorAt(x,y){return DOORS[DOORMAP.get(ti(x,y))]}
function solidAt(x,y){if(!inMap(x,y))return true;const t=TILE[ti(x,y)];if(t===T.DOOR){const d=doorAt(x,y);return!d||!(d.open||d.broken)}return SOLID[t]===1}
function opaqueAt(x,y){if(!inMap(x,y))return true;const t=TILE[ti(x,y)];if(t===T.WALL)return true;if(t===T.DOOR){const d=doorAt(x,y);return!d||!(d.open||d.broken)}return false}
const KIND_NAME={station:'Polizeirevier',gas:'Tankstelle',bank:'Bank',bar:'Kneipe',kiosk:'Kiosk',house:'Wohnhaus',apart:'Wohnhaus',shop:'Supermarkt',store:'Geschäft',cafe:'Café',office:'Bürogebäude',school:'Schule',church:'Kirche',hospital:'Klinik',hotel:'Hotel'};
// Straßengraph
const RN=[],RE=[],RADJ=[];let EGRID=null;const EG=32;
let STATION=null;let MAP_READY=false;
async function inflate(b64){const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  if(window.DecompressionStream){const s=new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'));return new Uint8Array(await new Response(s).arrayBuffer())}
  throw new Error('Browser zu alt (DecompressionStream fehlt)')}
async function loadCity(){
  const D=MAPDATA;MW=D.w;MH=D.h;TILE=await inflate(D.tile);const braw=await inflate(D.bld);BLD=new Uint16Array(braw.buffer,braw.byteOffset,braw.byteLength/2);
  D.blds.forEach((r,i)=>{if(!r){BLDS.push(null);return}const b={id:i,kind:r[0],x:r[1],y:r[2],w:r[3]-r[1],h:r[4]-r[2],entry:r[5]>=0?{x:r[5],y:r[6]}:null,name:r[7]||'',addr:r[8]||'',hof:!!r[9]};
    if(!b.name)b.name=KIND_NAME[b.kind]||'';BLDS.push(b);if(b.entry&&['bank','bar','gas','shop','kiosk','station','hotel','hospital','church'].includes(b.kind))NAMED.push(b)});
  // Türen (Reihenfolge = Rasterreihenfolge, bei allen gleich)
  for(let i=0;i<TILE.length;i++)if(TILE[i]===T.DOOR){const x=i%MW,y=(i/MW)|0;const b=BLD[i];const n=DOORS.length;
    const out=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>inMap(x+dx,y+dy)&&BLD[ti(x+dx,y+dy)]===0);
    const h=((x*73856093)^(y*19349663))>>>0;const st=BLDS[b]&&BLDS[b].kind==='station';
    DOORS.push({i:n,x,y,open:false,locked:!out&&!st&&(h%100)<18,broken:false,b,ext:out});DOORMAP.set(i,n)}
  // Straßen
  for(const p of D.nodes){RN.push({x:p[0],y:p[1]});RADJ.push([])}
  EGRID=new Map();
  D.edges.forEach((r,i)=>{const pts=[];for(let k=0;k<r[7].length;k+=2)pts.push([r[7][k],r[7][k+1]]);let len=0;for(let k=1;k<pts.length;k++)len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);
    const e={i,a:r[0],b:r[1],cls:r[2],car:r[3]===1,ow:r[4],name:r[5]>=0?D.names[r[5]]:'',hw:r[6],pts,len,wp:{}};RE.push(e);RADJ[e.a].push(i);RADJ[e.b].push(i);
    for(const p of pts){const k=Math.floor(p[0]/EG)+','+Math.floor(p[1]/EG);let L=EGRID.get(k);if(!L)EGRID.set(k,L=[]);if(L[L.length-1]!==i)L.push(i)}});
  // Reviere
  for(const s of D.stations){const b=BLDS[s.b];const st={name:s.name,short:s.short,b,spawn:{x:s.spawn[0],y:s.spawn[1]},entry:{x:s.entry[0],y:s.entry[1]},cars:s.cars.map(c=>({x:c[0],y:c[1],a:c[2]})),idx:STATIONS.length};
    if(b)b.name=s.name;STATIONS.push(st);
    OBJS.push({k:'armory',x:s.armory[0],y:s.armory[1],r:1.4,label:'Waffenkammer: Ausrüstung wählen',st:st.idx});
    OBJS.push({k:'board',x:s.board[0],y:s.board[1],r:1.4,label:'Dienstplan: Schicht & Lobby',st:st.idx})}
  STATION=STATIONS[0];MAP_READY=true;plog('[karte]',MW+'×'+MH,'Gebäude',BLDS.length,'Türen',DOORS.length,'Straßen',RE.length)
}
function curStation(){return STATIONS[M&&M.cfg&&M.cfg.rev!=null?clamp(M.cfg.rev|0,0,STATIONS.length-1):0]||STATIONS[0]}
function buildingAt(x,y){if(!inMap(x|0,y|0))return null;const i=BLD[ti(x|0,y|0)];return i?BLDS[i]:null}
function insideBuilding(x,y){const b=buildingAt(x,y);if(!b)return null;const t=tget(x|0,y|0);return(t===T.FLOOR||t===T.FURN||t===T.COUNTER||t===T.DOOR)?b:null}
function edgesNear(x,y,r){const out=new Set();const k0=Math.floor((x-r)/EG),k1=Math.floor((x+r)/EG),j0=Math.floor((y-r)/EG),j1=Math.floor((y+r)/EG);
  for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++){const L=EGRID.get(k+','+j);if(L)for(const i of L)out.add(i)}return[...out].map(i=>RE[i])}
function segDist(px,py,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];const l2=dx*dx+dy*dy;let t=l2?((px-a[0])*dx+(py-a[1])*dy)/l2:0;t=clamp(t,0,1);return Math.hypot(px-a[0]-dx*t,py-a[1]-dy*t)}
function nearestEdge(x,y,filter,r){let best=null,bd=1e9;for(const e of edgesNear(x,y,r||24)){if(filter&&!filter(e))continue;for(let k=1;k<e.pts.length;k++){const d=segDist(x,y,e.pts[k-1],e.pts[k]);if(d<bd){bd=d;best=e}}}return best?{e:best,d:bd}:null}
function streetName(x,y){const n=nearestEdge(x,y,e=>!!e.name,40);return n?n.e.name:'Innenstadt'}
function addrOf(b){return b.addr||streetName(b.entry?b.entry.x:b.x,b.entry?b.entry.y:b.y)}
function freeSpot(x,y,r){for(let k=0;k<80;k++){const a=k*2.4,d=k*0.12;const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(!circleHits(px,py,r||.35))return{x:px,y:py}}return{x,y}}
function circleHits(x,y,r){for(let ty=Math.floor(y-r);ty<=Math.floor(y+r);ty++)for(let tx=Math.floor(x-r);tx<=Math.floor(x+r);tx++){if(!solidAt(tx,ty))continue;
  const cx=clamp(x,tx,tx+1),cy=clamp(y,ty,ty+1);if((x-cx)**2+(y-cy)**2<r*r)return true}return false}
function collideCircle(o,r){for(let it=0;it<3;it++){let hit=false;
  for(let ty=Math.floor(o.y-r);ty<=Math.floor(o.y+r);ty++)for(let tx=Math.floor(o.x-r);tx<=Math.floor(o.x+r);tx++){if(!solidAt(tx,ty))continue;
    const cx=clamp(o.x,tx,tx+1),cy=clamp(o.y,ty,ty+1);let dx=o.x-cx,dy=o.y-cy;const d2=dx*dx+dy*dy;if(d2>=r*r)continue;hit=true;
    if(d2<1e-6){dx=o.x-(tx+.5);dy=o.y-(ty+.5);const l=Math.hypot(dx,dy)||1;o.x=tx+.5+dx/l*(.5+r+.01);o.y=ty+.5+dy/l*(.5+r+.01)}
    else{const d=Math.sqrt(d2);o.x=cx+dx/d*r;o.y=cy+dy/d*r}}
  if(!hit)break}}
function raycast(x,y,dx,dy,maxD,blockFn){
  let mx=Math.floor(x),my=Math.floor(y);const sx=dx>0?1:-1,sy=dy>0?1:-1;
  const ddx=Math.abs(1/(dx||1e-9)),ddy=Math.abs(1/(dy||1e-9));
  let tx=dx>0?(mx+1-x)*ddx:(x-mx)*ddx,ty=dy>0?(my+1-y)*ddy:(y-my)*ddy;let t=0;
  for(let n=0;n<200;n++){if(tx<ty){t=tx;tx+=ddx;mx+=sx}else{t=ty;ty+=ddy;my+=sy}
    if(t>maxD)return{d:maxD,hit:false};if(blockFn(mx,my))return{d:t,hit:true,tx:mx,ty:my}}
  return{d:maxD,hit:false}}
function los(x1,y1,x2,y2){const d=Math.hypot(x2-x1,y2-y1);if(d<0.01)return true;const r=raycast(x1,y1,(x2-x1)/d,(y2-y1)/d,d,opaqueAt);return!r.hit}
const bulletBlock=(x,y)=>opaqueAt(x,y);
function nearDoor(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(tget(x+dx,y+dy)===T.DOOR)return true;return false}
function walkable(x,y,allowDoors){if(!inMap(x,y))return false;const t=TILE[ti(x,y)];if(t===T.DOOR){const d=doorAt(x,y);return d&&(d.open||d.broken||(allowDoors&&!d.locked))}return!SOLID[t]}
// A* (lokal, mit Map statt großer Felder)
function findPath(sx,sy,gx,gy,maxN){sx|=0;sy|=0;gx|=0;gy|=0;if(!walkable(gx,gy,true))return null;
  const g=new Map(),from=new Map();const open=[];const h=(x,y)=>Math.abs(x-gx)+Math.abs(y-gy);
  const push=(i,f)=>{open.push([f,i]);let c=open.length-1;while(c>0){const p=(c-1)>>1;if(open[p][0]<=open[c][0])break;[open[p],open[c]]=[open[c],open[p]];c=p}};
  const pop=()=>{const top=open[0],last=open.pop();if(open.length){open[0]=last;let c=0;for(;;){const l=c*2+1,r=l+1;let m=c;if(l<open.length&&open[l][0]<open[m][0])m=l;if(r<open.length&&open[r][0]<open[m][0])m=r;if(m===c)break;[open[m],open[c]]=[open[c],open[m]];c=m}}return top};
  const s=ti(sx,sy);g.set(s,0);from.set(s,-1);push(s,h(sx,sy));let n=0;
  while(open.length&&n++<(maxN||5000)){const[,i]=pop();const x=i%MW,y=(i/MW)|0;if(x===gx&&y===gy){const P=[];let c=i;while(c>=0){P.push({x:c%MW+.5,y:((c/MW)|0)+.5});c=from.get(c)}return P.reverse()}
    const gi=g.get(i);for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(!walkable(nx,ny,true))continue;const j=ti(nx,ny);const ng=gi+1;if(g.has(j)&&g.get(j)<=ng)continue;g.set(j,ng);from.set(j,i);push(j,ng+h(nx,ny))}}
  return null}
// freier Bodenpunkt in einem Gebäude
function freeFloor(b,rnd,near){rnd=rnd||Math.random;for(let k=0;k<400;k++){let x,y;if(near){x=Math.floor(near.x+(rnd()-.5)*10);y=Math.floor(near.y+(rnd()-.5)*10)}else{x=b.x+Math.floor(rnd()*b.w);y=b.y+Math.floor(rnd()*b.h)}
  if(!inMap(x,y)||BLD[ti(x,y)]!==b.id||TILE[ti(x,y)]!==T.FLOOR||nearDoor(x,y))continue;if(near&&!los(near.x,near.y,x+.5,y+.5))continue;
  let busy=false;for(const n of NPCS.values())if(Math.abs(n.x-x-.5)<1&&Math.abs(n.y-y-.5)<1){busy=true;break}if(busy)continue;return{x:x+.5,y:y+.5}}
  return b.entry?{x:b.entry.x,y:b.entry.y}:{x:b.x+b.w/2,y:b.y+b.h/2}}
// Wegpunkte entlang einer Kante mit seitlichem Versatz (rechts positiv)
function edgeWps(e,dir,off){const key=dir+':'+off.toFixed(2);if(e.wp[key])return e.wp[key];const P=dir>0?e.pts:[...e.pts].reverse();const out=[];
  for(let k=0;k<P.length;k++){const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;out.push([P[k][0]-dy*off,P[k][1]+dx*off])}
  e.wp[key]=out;return out}
function edgeEnd(e,dir){return dir>0?e.b:e.a}
function edgeStartDir(e,dir){const P=dir>0?e.pts:[...e.pts].reverse();return Math.atan2(P[1][1]-P[0][1],P[1][0]-P[0][0])}
function edgeEndDir(e,dir){const P=dir>0?e.pts:[...e.pts].reverse();const n=P.length;return Math.atan2(P[n-1][1]-P[n-2][1],P[n-1][0]-P[n-2][0])}
const CLS_SPEED=[7.5,7,6.5,4.2,1.5,2.5,5,0,0,0]; // Kacheln/s (×7,2 = km/h): Haupt 54, Neben 50, Tempo 30, verkehrsberuhigt 11
