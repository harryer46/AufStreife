/* ===================== KARTE: Stuttgart-Kessel als Vektorwelt (1 Einheit ≈ 2 m) =====================
   Gebäude = Polygone, Wände/Fenster/Möbel/Türen = Segmente, Bäume = Kreise. Räumlicher Index in 4er-Zellen. */
let MW=0,MH=0;let MAP_READY=false;
const BLDS=[null],DOORS=[],OBJS=[],STATIONS=[],NAMED=[];
const KIND_NAME={station:'Polizeirevier',gas:'Tankstelle',bank:'Bank',bar:'Kneipe',kiosk:'Kiosk',house:'Wohnhaus',apart:'Wohnhaus',shop:'Supermarkt',store:'Geschäft',cafe:'Café',office:'Bürogebäude',school:'Schule',church:'Kirche',hospital:'Klinik',hotel:'Hotel',solid:''};
// Segmente: Typ 0 Wand · 1 Fenster · 2 Möbel/Hindernis · 3 Tür (dynamisch)
let SX1,SY1,SX2,SY2,STY,SDR;let NSEG=0;
let TRX,TRY;let NTREE=0;const TREE_R=.32;
const GC=4;let GW=0,GH=0;let SGRID=null,TGRID=null,BGRID=null,DGRID=null;
let AREAS=[],ROADS=[],RAILS=[],FURN=[];
const RN=[],RE=[],RADJ=[];let EGRID=null;const EG=32;
let STATION=null;
async function inflateB64(b64){const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  if(!window.DecompressionStream)throw new Error('Browser zu alt (DecompressionStream fehlt)');
  const s=new Blob([bin]).stream().pipeThrough(new DecompressionStream('deflate'));return new Uint8Array(await new Response(s).arrayBuffer())}
async function nums(b64){const u=await inflateB64(b64);return new Int32Array(u.buffer,u.byteOffset,u.byteLength/4)}
function readRing(A,p,Q){const n=A[p++];const pts=new Float32Array(n*2);let x=0,y=0;for(let k=0;k<n;k++){x+=A[p++];y+=A[p++];pts[k*2]=x/Q;pts[k*2+1]=y/Q}return[pts,p]}
function gridAdd(G,x0,y0,x1,y1,id){const c0=Math.max(0,Math.floor(x0/GC)),c1=Math.min(GW-1,Math.floor(x1/GC)),r0=Math.max(0,Math.floor(y0/GC)),r1=Math.min(GH-1,Math.floor(y1/GC));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const k=r*GW+c;(G[k]||(G[k]=[])).push(id)}}
async function loadCity(){
  const D=MAPV,Q=D.q;MW=D.w;MH=D.h;GW=Math.ceil(MW/GC)+1;GH=Math.ceil(MH/GC)+1;
  const mz=JSON.parse(new TextDecoder().decode(await inflateB64(D.mz)));const meta=mz[0],names=mz[1];
  const [BP,IW,FU,AR,RD,RL,TR,ED,ND]=await Promise.all([D.bp,D.iw,D.fu,D.ar,D.rd,D.rl,D.tr,D.ed,D.nd].map(nums));
  // Segmente zunächst in JS-Arrays sammeln
  const sx1=[],sy1=[],sx2=[],sy2=[],sty=[],sdr=[];
  const addSeg=(a,b,c,d,t,dr)=>{if(Math.abs(c-a)+Math.abs(d-b)<.03)return;sx1.push(a);sy1.push(b);sx2.push(c);sy2.push(d);sty.push(t);sdr.push(dr==null?-1:dr)};
  const addDoor=(hx,hy,ex,ey,b,ext)=>{const i=DOORS.length;const h=((Math.round(hx*7)*73856093)^(Math.round(hy*7)*19349663))>>>0;const st=BLDS[b]&&BLDS[b].kind==='station';
    DOORS.push({i,hx,hy,ex,ey,len:Math.hypot(ex-hx,ey-hy),a0:Math.atan2(ey-hy,ex-hx),open:false,broken:false,locked:!ext&&!st&&(h%100)<18,b,ext,x:(hx+ex)/2,y:(hy+ey)/2});addSeg(hx,hy,ex,ey,3,i)};
  // Gebäude
  let p=0,iw=0,fu=0;
  for(let bi=0;bi<meta.length;bi++){const m=meta[bi];const nr=BP[p++];const rings=[];for(let r=0;r<nr;r++){const[pts,np]=readRing(BP,p,Q);p=np;rings.push(pts)}
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const R0=rings[0];for(let k=0;k<R0.length;k+=2){x0=Math.min(x0,R0[k]);x1=Math.max(x1,R0[k]);y0=Math.min(y0,R0[k+1]);y1=Math.max(y1,R0[k+1])}
    const b={id:bi+1,kind:m[0],rings,x:x0,y:y0,w:x1-x0,h:y1-y0,entry:m[1]>=0?{x:m[1]/Q,y:m[2]/Q}:null,name:m[3]||'',addr:m[4]||'',hof:!!m[5]};
    if(!b.name)b.name=KIND_NAME[b.kind]||'';BLDS.push(b);
    if(b.entry&&['bank','bar','gas','shop','kiosk','station','hotel','hospital','church'].includes(b.kind))NAMED.push(b);
    // Außenwände mit Türen und Fenstern (gleiche Regel wie im Kartenskript)
    const out=m[6],doors=m[7];const n=R0.length/2;
    for(let i=0;i<n;i++){const ax=R0[i*2],ay=R0[i*2+1],cx=R0[((i+1)%n)*2],cy=R0[((i+1)%n)*2+1];const L=Math.hypot(cx-ax,cy-ay);if(L<.05)continue;
      const gaps=[];for(const[k,tt]of doors)if(k===i){const t=tt/1000,h=.3/L;gaps.push([t-h,t+h,'d'])}
      if(b.kind!=='solid'&&out[i]==='1'&&L>=2){const nw=Math.floor(L/2.6);for(let j=0;j<nw;j++){const tc=(j+.5)/nw,h=.3/L;if(gaps.every(g=>g[2]!=='d'||tc+h<g[0]-.4/L||tc-h>g[1]+.4/L))gaps.push([tc-h,tc+h,'w'])}}
      gaps.sort((a,c)=>a[0]-c[0]);let cur=0;const P=t=>[ax+(cx-ax)*t,ay+(cy-ay)*t];
      for(const[t0r,t1,ty]of gaps){const t0=Math.max(t0r,cur);if(t0>cur){const a=P(cur),c=P(t0);addSeg(a[0],a[1],c[0],c[1],0)}const a=P(t0),c=P(t1);if(ty==='w')addSeg(a[0],a[1],c[0],c[1],1);else addDoor(a[0],a[1],c[0],c[1],b.id,true);cur=Math.max(cur,t1)}
      if(cur<1){const a=P(cur);addSeg(a[0],a[1],cx,cy,0)}}
    for(let r=1;r<rings.length;r++){const Rr=rings[r];const nn=Rr.length/2;for(let i=0;i<nn;i++)addSeg(Rr[i*2],Rr[i*2+1],Rr[((i+1)%nn)*2],Rr[((i+1)%nn)*2+1],0)}
    // Innenwände mit Tür
    for(let k=0;k<m[8];k++){const ax=IW[iw]/Q,ay=IW[iw+1]/Q,cx=IW[iw+2]/Q,cy=IW[iw+3]/Q,tc=IW[iw+4]/1000;iw+=5;const L=Math.hypot(cx-ax,cy-ay),h=.3/L;
      const P=t=>[ax+(cx-ax)*t,ay+(cy-ay)*t];const d0=P(tc-h),d1=P(tc+h);addSeg(ax,ay,d0[0],d0[1],0);addDoor(d0[0],d0[1],d1[0],d1[1],b.id,false);addSeg(d1[0],d1[1],cx,cy,0)}
    // Möbel
    for(let k=0;k<m[9];k++){const cx=FU[fu]/Q,cy=FU[fu+1]/Q,w=FU[fu+2]/Q/2,h=FU[fu+3]/Q/2,a=FU[fu+4]/1000;fu+=5;const ca=Math.cos(a),sa=Math.sin(a);
      const C=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([lx,ly])=>[cx+lx*ca-ly*sa,cy+lx*sa+ly*ca]);FURN.push({x:cx,y:cy,c:C,b:b.id});for(let q=0;q<4;q++)addSeg(C[q][0],C[q][1],C[(q+1)%4][0],C[(q+1)%4][1],2)}
  }
  NSEG=sx1.length;SEEN=new Uint32Array(NSEG+16);SX1=Float32Array.from(sx1);SY1=Float32Array.from(sy1);SX2=Float32Array.from(sx2);SY2=Float32Array.from(sy2);STY=Uint8Array.from(sty);SDR=Int32Array.from(sdr);
  SGRID=new Array(GW*GH);for(let i=0;i<NSEG;i++)gridAdd(SGRID,Math.min(SX1[i],SX2[i]),Math.min(SY1[i],SY2[i]),Math.max(SX1[i],SX2[i]),Math.max(SY1[i],SY2[i]),i);
  DGRID=new Array(GW*GH);for(const d of DOORS)gridAdd(DGRID,d.x-1,d.y-1,d.x+1,d.y+1,d.i);
  BGRID=new Array(GW*GH);for(let i=1;i<BLDS.length;i++){const b=BLDS[i];gridAdd(BGRID,b.x,b.y,b.x+b.w,b.y+b.h,i)}
  // Bäume
  {const[pts]=readRing(TR,0,Q);NTREE=pts.length/2;TRX=new Float32Array(NTREE);TRY=new Float32Array(NTREE);TGRID=new Array(GW*GH);
    for(let i=0;i<NTREE;i++){TRX[i]=pts[i*2];TRY[i]=pts[i*2+1];gridAdd(TGRID,TRX[i]-TREE_R,TRY[i]-TREE_R,TRX[i]+TREE_R,TRY[i]+TREE_R,i)}}
  // Flächen, Straßen, Gleise (nur zum Zeichnen)
  p=0;while(p<AR.length){const ty=AR[p++];const nr=AR[p++];const rings=[];for(let r=0;r<nr;r++){const[pts,np]=readRing(AR,p,Q);p=np;rings.push(pts)}AREAS.push({ty,rings,bb:bbox(rings[0])})}
  p=0;while(p<RD.length){const cls=RD[p++],hw=RD[p++]/10;const[pts,np]=readRing(RD,p,Q);p=np;ROADS.push({cls,hw,pts,bb:bbox(pts)})}
  p=0;while(p<RL.length){const[pts,np]=readRing(RL,p,Q);p=np;RAILS.push({pts,bb:bbox(pts)})}
  // Straßengraph
  {const[pts]=readRing(ND,0,Q);for(let k=0;k<pts.length;k+=2){RN.push({x:pts[k],y:pts[k+1]});RADJ.push([])}}
  EGRID=new Map();p=0;
  while(p<ED.length){const a=ED[p++],b=ED[p++],cls=ED[p++],car=ED[p++],ow=ED[p++],ni=ED[p++],hw=ED[p++]/10;const[fp,np]=readRing(ED,p,Q);p=np;
    const pts=[];for(let k=0;k<fp.length;k+=2)pts.push([fp[k],fp[k+1]]);let len=0;for(let k=1;k<pts.length;k++)len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);
    const i=RE.length;const e={i,a,b,cls,car:car===1,ow,name:ni>=0?names[ni]:'',hw,pts,len,wp:{}};RE.push(e);RADJ[a].push(i);RADJ[b].push(i);
    for(const q of pts){const k=Math.floor(q[0]/EG)+','+Math.floor(q[1]/EG);let L=EGRID.get(k);if(!L)EGRID.set(k,L=[]);if(L[L.length-1]!==i)L.push(i)}}
  // Reviere
  for(const s of D.stations){const b=BLDS[s.b];const st={name:s.name,short:s.short,b,spawn:{x:s.spawn[0],y:s.spawn[1]},entry:{x:s.entry[0],y:s.entry[1]},cars:s.cars.map(c=>({x:c[0],y:c[1],a:c[2]})),idx:STATIONS.length};
    if(b){b.name=s.name;b.kind='station'}STATIONS.push(st);
    OBJS.push({k:'armory',x:s.armory[0],y:s.armory[1],r:1.2,label:'Waffenkammer: Ausrüstung wählen',st:st.idx});
    OBJS.push({k:'board',x:s.board[0],y:s.board[1],r:1.2,label:'Dienstplan: Schicht & Lobby',st:st.idx})}
  STATION=STATIONS[0];MAP_READY=true;plog('[karte]',Math.round(MW)+'×'+Math.round(MH),'Gebäude',BLDS.length-1,'Segmente',NSEG,'Türen',DOORS.length,'Bäume',NTREE,'Straßen',RE.length)
}
function bbox(pts){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let k=0;k<pts.length;k+=2){x0=Math.min(x0,pts[k]);x1=Math.max(x1,pts[k]);y0=Math.min(y0,pts[k+1]);y1=Math.max(y1,pts[k+1])}return[x0,y0,x1,y1]}
const inMap=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;
function curStation(){const n=(typeof REV_N!=='undefined'&&REV_N)||STATIONS.length;return STATIONS[M&&M.cfg&&M.cfg.rev!=null?clamp(M.cfg.rev|0,0,n-1):0]||STATIONS[0]}
/* ---- Segment-Abfragen ---- */
let STAMP=1;let SEEN=new Uint32Array(16);
function segActive(i,mode){const t=STY[i];if(t===3){const d=DOORS[SDR[i]];return!(d.open||d.broken)}if(mode===0)return true;return t===0}  // mode 0 = Bewegung, 1 = Sicht/Schuss
function eachSeg(x0,y0,x1,y1,fn){STAMP++;if(STAMP>4e9){SEEN.fill(0);STAMP=1}const c0=Math.max(0,Math.floor(x0/GC)),c1=Math.min(GW-1,Math.floor(x1/GC)),r0=Math.max(0,Math.floor(y0/GC)),r1=Math.min(GH-1,Math.floor(y1/GC));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const L=SGRID[r*GW+c];if(!L)continue;for(let k=0;k<L.length;k++){const i=L[k];if(SEEN[i]===STAMP)continue;SEEN[i]=STAMP;if(fn(i)===false)return}}}
function eachTree(x0,y0,x1,y1,fn){const c0=Math.max(0,Math.floor(x0/GC)),c1=Math.min(GW-1,Math.floor(x1/GC)),r0=Math.max(0,Math.floor(y0/GC)),r1=Math.min(GH-1,Math.floor(y1/GC));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const L=TGRID[r*GW+c];if(L)for(const i of L)fn(i)}}
function closestOnSeg(px,py,i){const ax=SX1[i],ay=SY1[i],dx=SX2[i]-ax,dy=SY2[i]-ay;const l2=dx*dx+dy*dy;let t=l2?((px-ax)*dx+(py-ay)*dy)/l2:0;t=t<0?0:t>1?1:t;return[ax+dx*t,ay+dy*t]}
function circleHits(x,y,r){let hit=false;eachSeg(x-r,y-r,x+r,y+r,i=>{if(!segActive(i,0))return;const c=closestOnSeg(x,y,i);if((x-c[0])**2+(y-c[1])**2<r*r){hit=true;return false}});
  if(hit)return true;eachTree(x-r,y-r,x+r,y+r,i=>{if((x-TRX[i])**2+(y-TRY[i])**2<(r+TREE_R)**2)hit=true});if(hit)return true;const b=buildingAt(x,y);return!!(b&&b.kind==='solid')}
function collideCircle(o,r){for(let it=0;it<3;it++){let moved=false;
  eachSeg(o.x-r,o.y-r,o.x+r,o.y+r,i=>{if(!segActive(i,0))return;const c=closestOnSeg(o.x,o.y,i);let dx=o.x-c[0],dy=o.y-c[1];const d2=dx*dx+dy*dy;if(d2>=r*r)return;
    let d=Math.sqrt(d2);if(d<1e-5){const sx=SX2[i]-SX1[i],sy=SY2[i]-SY1[i],l=Math.hypot(sx,sy)||1;dx=-sy/l;dy=sx/l;d=1e-5}else{dx/=d;dy/=d}o.x=c[0]+dx*r;o.y=c[1]+dy*r;moved=true});
  eachTree(o.x-r,o.y-r,o.x+r,o.y+r,i=>{const dx=o.x-TRX[i],dy=o.y-TRY[i],d=Math.hypot(dx,dy),m=r+TREE_R;if(d<m&&d>1e-5){o.x=TRX[i]+dx/d*m;o.y=TRY[i]+dy/d*m;moved=true}});
  if(!moved)break}}
// Strahl gegen Segmente (mode 0 Bewegung, 1 Sicht/Schuss) – Zell-DDA, bricht früh ab
function raycast(x,y,dx,dy,maxD,mode){mode=mode|0;STAMP++;if(STAMP>4e9){SEEN.fill(0);STAMP=1}let best=maxD,hit=false;
  let cx=Math.floor(x/GC),cy=Math.floor(y/GC);const sx=dx>0?1:-1,sy=dy>0?1:-1;const tdx=Math.abs(GC/(dx||1e-9)),tdy=Math.abs(GC/(dy||1e-9));
  let tmx=dx>0?((cx+1)*GC-x)/dx:dx<0?(x-cx*GC)/-dx:1e9,tmy=dy>0?((cy+1)*GC-y)/dy:dy<0?(y-cy*GC)/-dy:1e9;let tcell=0;
  for(let n=0;n<400;n++){if(cx>=0&&cy>=0&&cx<GW&&cy<GH){const L=SGRID[cy*GW+cx];if(L)for(let k=0;k<L.length;k++){const i=L[k];if(SEEN[i]===STAMP)continue;SEEN[i]=STAMP;if(!segActive(i,mode))continue;
        const ax=SX1[i],ay=SY1[i],ex=SX2[i]-ax,ey=SY2[i]-ay;const den=dx*ey-dy*ex;if(Math.abs(den)<1e-12)continue;const t=((ax-x)*ey-(ay-y)*ex)/den,u=((ax-x)*dy-(ay-y)*dx)/den;if(t>0&&t<best&&u>=0&&u<=1){best=t;hit=true}}}
    else if(cx<-1||cy<-1||cx>GW||cy>GH)break;
    const tnext=Math.min(tmx,tmy);if(best<=tnext||tnext>maxD)break;if(tmx<tmy){cx+=sx;tmx+=tdx}else{cy+=sy;tmy+=tdy}}
  if(mode===0){/* Bäume */const ex=x+dx*best,ey=y+dy*best;eachTree(Math.min(x,ex)-1,Math.min(y,ey)-1,Math.max(x,ex)+1,Math.max(y,ey)+1,i=>{const t=rayCircleT(x,y,dx,dy,TRX[i],TRY[i],TREE_R);if(t!=null&&t<best){best=t;hit=true}})}
  return{d:best,hit}}
function rayCircleT(ox,oy,dx,dy,cx,cy,r){const fx=ox-cx,fy=oy-cy;const b=fx*dx+fy*dy,c=fx*fx+fy*fy-r*r;const h=b*b-c;if(h<0)return null;const t=-b-Math.sqrt(h);return t>0?t:null}
function los(x1,y1,x2,y2){const d=Math.hypot(x2-x1,y2-y1);if(d<0.01)return true;return!raycast(x1,y1,(x2-x1)/d,(y2-y1)/d,d,1).hit}
/* ---- Gebäude ---- */
function pip(pts,x,y){let c=false;const n=pts.length/2;for(let i=0,j=n-1;i<n;j=i++){const xi=pts[i*2],yi=pts[i*2+1],xj=pts[j*2],yj=pts[j*2+1];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function buildingAt(x,y){if(!BGRID)return null;const c=Math.floor(x/GC),r=Math.floor(y/GC);if(c<0||r<0||c>=GW||r>=GH)return null;const L=BGRID[r*GW+c];if(!L)return null;
  for(const i of L){const b=BLDS[i];if(x<b.x||y<b.y||x>b.x+b.w||y>b.y+b.h)continue;if(pip(b.rings[0],x,y)){let inHole=false;for(let k=1;k<b.rings.length;k++)if(pip(b.rings[k],x,y))inHole=true;if(!inHole)return b}}return null}
function insideBuilding(x,y){const b=buildingAt(x,y);return b&&b.kind!=='solid'?b:null}
function walkable(x,y){return inMap(x,y)&&!circleHits(x,y,.2)}
function nearDoor(x,y,r){r=r||.8;const c=Math.floor(x/GC),rr=Math.floor(y/GC);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const L=DGRID[(rr+dy)*GW+c+dx];if(L)for(const i of L){const d=DOORS[i];if(Math.abs(d.x-x)<r&&Math.abs(d.y-y)<r)return d}}return null}
function doorsNear(x,y,r,fn){const c0=Math.floor((x-r)/GC),c1=Math.floor((x+r)/GC),r0=Math.floor((y-r)/GC),r1=Math.floor((y+r)/GC);const seen=new Set();
  for(let rr=r0;rr<=r1;rr++)for(let c=c0;c<=c1;c++){if(c<0||rr<0||c>=GW||rr>=GH)continue;const L=DGRID[rr*GW+c];if(L)for(const i of L){if(seen.has(i))continue;seen.add(i);fn(DOORS[i])}}}
/* ---- Straßen ---- */
function edgesNear(x,y,r){const out=new Set();const k0=Math.floor((x-r)/EG),k1=Math.floor((x+r)/EG),j0=Math.floor((y-r)/EG),j1=Math.floor((y+r)/EG);
  for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++){const L=EGRID.get(k+','+j);if(L)for(const i of L)out.add(i)}return[...out].map(i=>RE[i])}
function segDist(px,py,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];const l2=dx*dx+dy*dy;let t=l2?((px-a[0])*dx+(py-a[1])*dy)/l2:0;t=clamp(t,0,1);return Math.hypot(px-a[0]-dx*t,py-a[1]-dy*t)}
function nearestEdge(x,y,filter,r){let best=null,bd=1e9;for(const e of edgesNear(x,y,r||24)){if(filter&&!filter(e))continue;for(let k=1;k<e.pts.length;k++){const d=segDist(x,y,e.pts[k-1],e.pts[k]);if(d<bd){bd=d;best=e}}}return best?{e:best,d:bd}:null}
function streetName(x,y){const n=nearestEdge(x,y,e=>!!e.name,40);return n?n.e.name:'Innenstadt'}
function addrOf(b){return b.addr||streetName(b.entry?b.entry.x:b.x,b.entry?b.entry.y:b.y)}
function freeSpot(x,y,r){r=r||.22;for(let k=0;k<90;k++){const a=k*2.4,d=k*0.08;const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(!circleHits(px,py,r))return{x:px,y:py}}return{x,y}}
// freier Punkt im Gebäude (optional mit Sicht zu near)
function freeFloor(b,rnd,near){rnd=rnd||Math.random;for(let k=0;k<500;k++){let x,y;if(near){x=near.x+(rnd()-.5)*8;y=near.y+(rnd()-.5)*8}else{x=b.x+rnd()*b.w;y=b.y+rnd()*b.h}
  if(buildingAt(x,y)!==b||circleHits(x,y,.32)||nearDoor(x,y,.7))continue;if(near&&!los(near.x,near.y,x,y))continue;
  let busy=false;for(const n of NPCS.values())if(Math.abs(n.x-x)<.6&&Math.abs(n.y-y)<.6){busy=true;break}if(busy)continue;return{x,y}}
  return b.entry?{x:b.entry.x,y:b.entry.y}:{x:b.x+b.w/2,y:b.y+b.h/2}}
/* ---- Wegfindung: A* auf feinem Hilfsraster (0,25), Zellen werden nur bei Bedarf geprüft ---- */
const PCELL=.25;const PASS=new Map();
function passCell(cx,cy){const k=cx*100000+cy;let v=PASS.get(k);if(v===undefined){v=!circleHits(cx*PCELL+PCELL/2,cy*PCELL+PCELL/2,.13)?1:0;if(PASS.size>300000)PASS.clear();PASS.set(k,v)}return v===1}
function pathDoorOpen(){PASS.clear()}
function findPath(sx,sy,gx,gy,maxN){const scx=Math.floor(sx/PCELL),scy=Math.floor(sy/PCELL),gcx=Math.floor(gx/PCELL),gcy=Math.floor(gy/PCELL);
  const g=new Map(),from=new Map();const open=[];const h=(x,y)=>Math.hypot(x-gcx,y-gcy);
  const push=(i,f)=>{open.push([f,i]);let c=open.length-1;while(c>0){const p=(c-1)>>1;if(open[p][0]<=open[c][0])break;[open[p],open[c]]=[open[c],open[p]];c=p}};
  const pop=()=>{const top=open[0],last=open.pop();if(open.length){open[0]=last;let c=0;for(;;){const l=c*2+1,r=l+1;let m=c;if(l<open.length&&open[l][0]<open[m][0])m=l;if(r<open.length&&open[r][0]<open[m][0])m=r;if(m===c)break;[open[m],open[c]]=[open[c],open[m]];c=m}}return top};
  const key=(x,y)=>x*100000+y;const s=key(scx,scy);g.set(s,0);from.set(s,-1);push(s,h(scx,scy));let n=0,best=s,bh=1e9;
  const N8=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  while(open.length&&n++<(maxN||4000)){const[,i]=pop();const x=Math.floor(i/100000),y=i%100000;const hh=h(x,y);if(hh<bh){bh=hh;best=i}if(x===gcx&&y===gcy){best=i;break}
    const gi=g.get(i);for(const[dx,dy,c]of N8){const nx=x+dx,ny=y+dy;if(!passCell(nx,ny))continue;if(dx&&dy&&(!passCell(x+dx,y)||!passCell(x,y+dy)))continue;const j=key(nx,ny);const ng=gi+c;if(g.has(j)&&g.get(j)<=ng)continue;g.set(j,ng);from.set(j,i);push(j,ng+h(nx,ny))}}
  if(bh>4)return null;const Pth=[];let c=best;while(c>=0){Pth.push({x:Math.floor(c/100000)*PCELL+PCELL/2,y:(c%100000)*PCELL+PCELL/2});c=from.get(c)}Pth.reverse();
  // glätten: Punkte überspringen, solange freie Linie
  const out=[Pth[0]];let k=0;while(k<Pth.length-1){let j=Math.min(Pth.length-1,k+12);while(j>k+1&&!clearLine(Pth[k].x,Pth[k].y,Pth[j].x,Pth[j].y))j--;out.push(Pth[j]);k=j}return out}
function clearLine(x1,y1,x2,y2){const d=Math.hypot(x2-x1,y2-y1);if(d<.01)return true;const r=raycast(x1,y1,(x2-x1)/d,(y2-y1)/d,d,0);if(r.hit)return false;
  const nx=-(y2-y1)/d*.18,ny=(x2-x1)/d*.18;return!raycast(x1+nx,y1+ny,(x2-x1)/d,(y2-y1)/d,d,0).hit&&!raycast(x1-nx,y1-ny,(x2-x1)/d,(y2-y1)/d,d,0).hit}
/* ---- Fahrzeug gegen Welt ---- */
function carHitsWorld(x,y,a){const ca=Math.cos(a),sa=Math.sin(a);const hl=1.1,hw=.53;const R=1.25;let hit=false;
  eachSeg(x-R,y-R,x+R,y+R,i=>{if(!segActive(i,0))return;
    // Segment in Fahrzeugkoordinaten, Liang-Barsky gegen Rechteck
    let x0=(SX1[i]-x)*ca+(SY1[i]-y)*sa,y0=-(SX1[i]-x)*sa+(SY1[i]-y)*ca,x1=(SX2[i]-x)*ca+(SY2[i]-y)*sa,y1=-(SX2[i]-x)*sa+(SY2[i]-y)*ca;
    const dx=x1-x0,dy=y1-y0;let t0=0,t1=1;const pq=[[-dx,x0+hl],[dx,hl-x0],[-dy,y0+hw],[dy,hw-y0]];
    for(const[p,q]of pq){if(Math.abs(p)<1e-9){if(q<0)return}else{const r=q/p;if(p<0){if(r>t1)return;if(r>t0)t0=r}else{if(r<t0)return;if(r<t1)t1=r}}}
    hit=true;return false});
  if(hit)return true;eachTree(x-R,y-R,x+R,y+R,i=>{const dx=TRX[i]-x,dy=TRY[i]-y;const lx=dx*ca+dy*sa,ly=-dx*sa+dy*ca;if(Math.abs(lx)<hl+TREE_R&&Math.abs(ly)<hw+TREE_R)hit=true});return hit}
// Wegpunkte entlang einer Kante mit seitlichem Versatz (rechts positiv)
function edgeWps(e,dir,off){const key=dir+':'+off.toFixed(2);if(e.wp[key])return e.wp[key];const P=dir>0?e.pts:[...e.pts].reverse();const out=[];
  for(let k=0;k<P.length;k++){const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;out.push([P[k][0]-dy*off,P[k][1]+dx*off])}
  e.wp[key]=out;return out}
function edgeEnd(e,dir){return dir>0?e.b:e.a}
function edgeStartDir(e,dir){const P=dir>0?e.pts:[...e.pts].reverse();return Math.atan2(P[1][1]-P[0][1],P[1][0]-P[0][0])}
function edgeEndDir(e,dir){const P=dir>0?e.pts:[...e.pts].reverse();const n=P.length;return Math.atan2(P[n-1][1]-P[n-2][1],P[n-1][0]-P[n-2][0])}
const CLS_SPEED=[7.5,7,6.5,4.2,1.5,2.5,5,0,0,0];
