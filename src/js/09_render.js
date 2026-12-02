/* ===================== GRAFIK ===================== */
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const fogC=document.createElement('canvas'),fctx=fogC.getContext('2d');
let VW=0,VH=0,DPR=1;
// Grafikqualität: 0 niedrig · 1 mittel · 2 hoch (Auto passt sich an die Bildrate an)
const QS={dpr:[1,1.5,2],bmax:[24,40,60],px:[10e6,20e6,34e6],rays:[110,170,240],det:[0,1,1]};
let QL=(navigator.hardwareConcurrency||4)<=4||matchMedia('(pointer:coarse)').matches?1:2;
function setQuality(l,why){l=clamp(l,0,2);if(l===QL)return;QL=l;ZB_CUR=0;resize();if(why)toast('Grafik: '+['Niedrig','Mittel','Hoch'][QL]+' '+why,2500)}
function resize(){DPR=Math.min(QS.dpr[QL],devicePixelRatio||1);VW=innerWidth;VH=innerHeight;cv.width=VW*DPR;cv.height=VH*DPR;cv.style.width=VW+'px';cv.style.height=VH+'px';}
addEventListener('resize',resize);resize();
// Karte in Quadraten (Chunks) als Vektorgrafik in Bildschirmauflösung zeichnen und zwischenspeichern
const CHU=16;const CHUNKS=new Map();let CHUNK_T=0,CH_BUDGET=0;let FG=null;
const KCOL={station:'#9aa3b5',gas:'#c9b48a',bank:'#d8d4cc',bar:'#8a5a3a',kiosk:'#c9b48a',shop:'#c9c4b2',store:'#c4b49a',cafe:'#a8764e',house:'#b08a62',apart:'#a7a299',office:'#9fa6ad',school:'#b5a88a',church:'#bdb3a0',hospital:'#c9d1d6',hotel:'#b9a58c',solid:'#4b453e'};
const ACOL=['#4a7a3a','#2f6fb0','#6b5d50','#4a4d55','#a8a49a','#3f6b31'];
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;r=clamp(r*f|0,0,255);g=clamp(g*f|0,0,255);b=clamp(b*f|0,0,255);return'#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1)}
function buildFeatureGrid(){FG=new Map();const add=(bb,kind,i)=>{for(let cy=Math.floor(bb[1]/CHU);cy<=Math.floor(bb[3]/CHU);cy++)for(let cx=Math.floor(bb[0]/CHU);cx<=Math.floor(bb[2]/CHU);cx++){const k=cx+','+cy;let f=FG.get(k);if(!f)FG.set(k,f={a:[],r:[],l:[],b:[],u:[]});f[kind].push(i)}};
  AREAS.forEach((a,i)=>add(a.bb,'a',i));ROADS.forEach((r,i)=>add([r.bb[0]-r.hw-1,r.bb[1]-r.hw-1,r.bb[2]+r.hw+1,r.bb[3]+r.hw+1],'r',i));RAILS.forEach((r,i)=>add(r.bb,'l',i));
  for(let i=1;i<BLDS.length;i++){const b=BLDS[i];add([b.x,b.y,b.x+b.w,b.y+b.h],'b',i)}FURN.forEach((f,i)=>add([f.x-1,f.y-1,f.x+1,f.y+1],'u',i))}
function pathRing(c,pts){c.moveTo(pts[0],pts[1]);for(let k=2;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1]);c.closePath()}
function pathLine(c,pts){c.moveTo(pts[0],pts[1]);for(let k=2;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1])}
function hh(x,y){return(((x|0)*73856093)^((y|0)*19349663))>>>0}
function renderChunk(cx,cy,s){const cvs=document.createElement('canvas');cvs.width=cvs.height=CHU*s;const c=cvs.getContext('2d');const x0=cx*CHU,y0=cy*CHU;
  c.setTransform(s,0,0,s,-x0*s,-y0*s);c.fillStyle='#7d7a72';c.fillRect(x0,y0,CHU,CHU);
  if(x0+CHU>MW||y0+CHU>MH){c.fillStyle='#14161c';if(x0+CHU>MW)c.fillRect(MW,y0,CHU,CHU);if(y0+CHU>MH)c.fillRect(x0,MH,CHU,CHU)}
  const F=FG.get(cx+','+cy)||{a:[],r:[],l:[],b:[],u:[]};c.lineJoin='round';c.lineCap='round';
  const DET=QS.det[QL];
  // Pflaster-Fugen auf Höfen/Plätzen
  if(DET){c.strokeStyle='rgba(0,0,0,.07)';c.lineWidth=.03;c.beginPath();for(let k=0;k<=CHU;k+=.75){c.moveTo(x0+k,y0);c.lineTo(x0+k,y0+CHU);c.moveTo(x0,y0+k);c.lineTo(x0+CHU,y0+k)}c.stroke()}
  for(const i of F.a){const A=AREAS[i];c.fillStyle=ACOL[A.ty]||'#4a7a3a';c.beginPath();for(const r of A.rings)pathRing(c,r);c.fill('evenodd');
    if(!DET){}else if(A.ty===0||A.ty===5){c.save();c.clip('evenodd');for(let gx=Math.floor(x0);gx<x0+CHU;gx+=1.3)for(let gy=Math.floor(y0);gy<y0+CHU;gy+=1.3){const h=hh(gx*3|0,gy*3|0);c.fillStyle=h%3===0?'rgba(255,255,255,.05)':h%3===1?'rgba(0,0,0,.07)':'rgba(90,140,60,.18)';c.beginPath();c.arc(gx+(h%10)/10,gy+((h>>4)%10)/10,.35+(h%7)/14,0,7);c.fill();
      if(h%23===0){c.fillStyle=['#e8e05a','#f5f5f5','#d96bb0'][h%3];c.beginPath();c.arc(gx+.4,gy+.6,.06,0,7);c.fill()}}c.restore()}
    else if(A.ty===1){c.save();c.clip('evenodd');c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=.06;for(let gy=Math.floor(y0);gy<y0+CHU;gy+=.9){c.beginPath();for(let gx=x0;gx<=x0+CHU;gx+=.5)c.lineTo(gx,gy+Math.sin(gx*1.7+gy)*.12);c.stroke()}c.restore()}
    else if(A.ty===3){c.save();c.clip('evenodd');c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=.06;for(let gx=Math.floor(x0);gx<x0+CHU;gx+=1.25){c.beginPath();c.moveTo(gx,y0);c.lineTo(gx,y0+CHU);c.stroke()}c.restore()}}
  const R=F.r.map(i=>ROADS[i]);
  for(const r of R){if(r.cls>=7){c.strokeStyle=r.cls===9?'#a9a59c':'#a39f96';c.lineWidth=r.cls===9?r.hw*2:1;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  for(const r of R){if(r.cls<7&&r.cls!==5){c.strokeStyle='#9a9ca3';c.lineWidth=r.hw*2+2;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  for(const r of R){if(r.cls<7&&r.cls!==5){c.strokeStyle='#c8c8c4';c.lineWidth=r.hw*2+.25;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  for(const r of R){if(r.cls<7){c.strokeStyle='#3b3e45';c.lineWidth=r.hw*2;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  // Asphalt-Flicken, Gullydeckel, Randlinien
  if(DET)for(const r of R){if(r.cls>=7)continue;const P2=r.pts;for(let k=2;k<P2.length;k+=2){const ax=P2[k-2],ay=P2[k-1],bx=P2[k],by=P2[k+1];const L=Math.hypot(bx-ax,by-ay);if(L<.1)continue;const nx=-(by-ay)/L,ny=(bx-ax)/L;
      for(let t=0;t<L;t+=4){const h=hh((ax+t)*7|0,(ay+t)*11|0);const px=ax+(bx-ax)*t/L,py=ay+(by-ay)*t/L;if(px<x0-2||py<y0-2||px>x0+CHU+2||py>y0+CHU+2)continue;
        if(h%5===0){c.fillStyle='rgba(0,0,0,.12)';const o=((h>>3)%100)/100*r.hw*1.6-r.hw*.8;c.beginPath();c.ellipse(px+nx*o,py+ny*o,.5+(h%4)*.2,.25+(h%3)*.1,Math.atan2(ny,nx),0,7);c.fill()}
        if(h%9===1){const o=r.hw*.55*((h&1)?1:-1);c.fillStyle='#2c2e33';c.beginPath();c.arc(px+nx*o,py+ny*o,.22,0,7);c.fill();c.strokeStyle='#55585e';c.lineWidth=.04;c.stroke()}}}
    if(r.cls<=1){c.strokeStyle='rgba(230,230,230,.7)';c.lineWidth=.06;for(const sd of[-1,1]){c.beginPath();for(let k=0;k<P2.length;k+=2){const a=Math.max(0,k-2),b=Math.min(P2.length-2,k+2);const dx=P2[b]-P2[a],dy=P2[b+1]-P2[a+1];const l=Math.hypot(dx,dy)||1;const X=P2[k]-dy/l*(r.hw-.25)*sd,Y=P2[k+1]+dx/l*(r.hw-.25)*sd;k?c.lineTo(X,Y):c.moveTo(X,Y)}c.stroke()}}}
  c.strokeStyle='#d9d9d9';c.lineWidth=.08;c.setLineDash([1.2,1.2]);
  for(const e of edgesNear(x0+CHU/2,y0+CHU/2,CHU)){if(!e.car||e.ow||e.cls>3)continue;c.beginPath();e.pts.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke()}c.setLineDash([]);
  drawZebrasChunk(c,x0,y0);
  if(F.l.length){c.strokeStyle='#3a332c';c.lineWidth=.75;c.beginPath();for(const i of F.l)pathLine(c,RAILS[i].pts);c.stroke();c.strokeStyle='#9a9a9a';c.lineWidth=.08;c.beginPath();for(const i of F.l)pathLine(c,RAILS[i].pts);c.stroke()}
  c.fillStyle='rgba(0,0,0,.22)';for(const i of F.b){const b=BLDS[i];const o=b.kind==='solid'?.55:.35;c.save();c.translate(o,o*1.2);c.beginPath();pathRing(c,b.rings[0]);c.fill();c.restore()}
  for(const i of F.b){const b=BLDS[i];const col=KCOL[b.kind]||'#a7a299';c.fillStyle=col;c.beginPath();for(const r of b.rings)pathRing(c,r);c.fill('evenodd');const h=hh(i,7);
    if(!DET)continue;c.save();c.clip('evenodd');
    if(b.kind==='solid'){const roof=['#4b453e','#5a3b33','#3f4449','#54504a'][h%4];c.fillStyle=roof;c.fill('evenodd');c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=.06;const horiz=b.w>b.h;
      for(let k=0;k<(horiz?b.h:b.w);k+=.35){c.beginPath();if(horiz){c.moveTo(b.x,b.y+k);c.lineTo(b.x+b.w,b.y+k)}else{c.moveTo(b.x+k,b.y);c.lineTo(b.x+k,b.y+b.h)}c.stroke()}
      c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=.12;c.beginPath();if(horiz){c.moveTo(b.x,b.y+b.h/2);c.lineTo(b.x+b.w,b.y+b.h/2)}else{c.moveTo(b.x+b.w/2,b.y);c.lineTo(b.x+b.w/2,b.y+b.h)}c.stroke()}
    else if(['house','apart','bar','cafe','hotel'].includes(b.kind)){c.strokeStyle='rgba(0,0,0,.08)';c.lineWidth=.03;const ang=(h%2)?0:Math.PI/2;for(let k=-Math.max(b.w,b.h);k<Math.max(b.w,b.h)*1.5;k+=.3){c.beginPath();if(ang){c.moveTo(b.x+k,b.y);c.lineTo(b.x+k,b.y+b.h)}else{c.moveTo(b.x,b.y+k);c.lineTo(b.x+b.w,b.y+k)}c.stroke()}}
    else{c.strokeStyle='rgba(0,0,0,.07)';c.lineWidth=.03;for(let k=0;k<Math.max(b.w,b.h)+1;k+=.8){c.beginPath();c.moveTo(b.x+k,b.y);c.lineTo(b.x+k,b.y+b.h);c.moveTo(b.x,b.y+k);c.lineTo(b.x+b.w,b.y+k);c.stroke()}}
    c.restore()}
  c.fillStyle='#6b4a2e';for(const i of F.u){const f=FURN[i];const sh=BLDS[f.b]&&['shop','kiosk','store'].includes(BLDS[f.b].kind);c.fillStyle=sh?'#c7c2b5':'#6b4a2e';c.beginPath();c.moveTo(f.c[0][0],f.c[0][1]);for(let k=1;k<4;k++)c.lineTo(f.c[k][0],f.c[k][1]);c.closePath();c.fill()}
  // Bäume
  eachTree(x0-2,y0-2,x0+CHU+2,y0+CHU+2,i=>{const h=hh(i,3);const r=.5+(h%6)*.08;const x=TRX[i],y=TRY[i];c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.arc(x+.3,y+.4,r,0,7);c.fill();
    const g=['#2f5a26','#355f2a','#2a5230','#3b6526'][h%4];c.fillStyle=g;for(let k=0;k<5;k++){const a=k*1.26+h;c.beginPath();c.arc(x+Math.cos(a)*r*.45,y+Math.sin(a)*r*.45,r*.62,0,7);c.fill()}
    c.fillStyle='rgba(255,255,255,.08)';c.beginPath();c.arc(x-r*.25,y-r*.3,r*.45,0,7);c.fill()});
  // Straßenlaternen, Bänke, Mülleimer an Gehwegen
  if(DET)for(const r of R){if(r.cls>=5)continue;const P2=r.pts;let acc=0;for(let k=2;k<P2.length;k+=2){const ax=P2[k-2],ay=P2[k-1],bx=P2[k],by=P2[k+1];const L=Math.hypot(bx-ax,by-ay);if(L<.1)continue;const nx=-(by-ay)/L,ny=(bx-ax)/L;
      for(let t=(12-acc%12)%12;t<L;t+=12){const px=ax+(bx-ax)*t/L,py=ay+(by-ay)*t/L;if(px<x0-3||py<y0-3||px>x0+CHU+3||py>y0+CHU+3)continue;const h=hh(px*5|0,py*5|0);const sd=(h&1)?1:-1;const lx=px+nx*(r.hw+.75)*sd,ly=py+ny*(r.hw+.75)*sd;
        if(buildingAt(lx,ly))continue;c.fillStyle='rgba(255,230,150,.10)';c.beginPath();c.arc(lx,ly,1.3,0,7);c.fill();c.fillStyle='#2b2d31';c.beginPath();c.arc(lx,ly,.12,0,7);c.fill();c.fillStyle='#f3e3a0';c.beginPath();c.arc(lx-nx*.25*sd,ly-ny*.25*sd,.08,0,7);c.fill();
        if(h%4===0){const bx2=lx+(bx-ax)/L*1.5,by2=ly+(by-ay)/L*1.5;c.save();c.translate(bx2,by2);c.rotate(Math.atan2(by-ay,bx-ax));c.fillStyle='#6b4a2e';c.fillRect(-.4,-.12,.8,.24);c.fillStyle='#3a2a1a';c.fillRect(-.4,.06,.8,.06);c.restore()}
        else if(h%4===1){c.fillStyle='#3d4a3a';c.beginPath();c.arc(lx+(bx-ax)/L*.8,ly+(by-ay)/L*.8,.14,0,7);c.fill()}}acc+=L}}
  // Wände & Fenster
  c.lineCap='square';const W0=[],W1=[];eachSeg(x0-.5,y0-.5,x0+CHU+.5,y0+CHU+.5,i=>{if(STY[i]===0)W0.push(i);else if(STY[i]===1)W1.push(i)});
  c.strokeStyle='#1b1e26';c.lineWidth=.17;c.beginPath();for(const i of W0){c.moveTo(SX1[i],SY1[i]);c.lineTo(SX2[i],SY2[i])}c.stroke();
  c.lineCap='butt';c.strokeStyle='#8fd3ff';c.lineWidth=.12;c.beginPath();for(const i of W1){c.moveTo(SX1[i],SY1[i]);c.lineTo(SX2[i],SY2[i])}c.stroke();
  return cvs}
// Maßstabsstufe mit Hysterese (kein Hin- und Herspringen beim Gas geben/Bremsen)
const ZBS=[8,12,16,24,32,40,48,60];let ZB_CUR=0;
function zBucket(z){const zz=Math.min(z*DPR,QS.bmax[QL]);let want=60;for(const b of ZBS)if(b>=zz*.9){want=b;break}
  if(ZB_CUR&&ZB_CUR<=QS.bmax[QL]+1&&ZB_CUR>=zz*.85&&ZB_CUR<=zz*1.7)return ZB_CUR;ZB_CUR=want;return want}
let CHPX=0,CH_FRAME=0;
// Cache je (Stück, Stufe); Einträge, die in diesem Bild benutzt wurden, werden nie verworfen
function getChunk(cx,cy,s){const k=cx+','+cy;let e=CHUNKS.get(k);if(!e){e={};CHUNKS.set(k,e)}e.t=++CHUNK_T;
  if(!e[s]&&CH_BUDGET>0){CH_BUDGET--;e[s]=renderChunk(cx,cy,s);CHPX+=e[s].width*e[s].height;
    while(CHPX>QS.px[QL]){let old=null,ot=1e18;for(const[kk,v]of CHUNKS)if(v.t<ot&&v.t<CH_FRAME&&kk!==k){ot=v.t;old=kk}
      if(!old){// nur noch Sichtbares: überzählige Stufen der sichtbaren Stücke abbauen
        let freed=false;for(const[kk,v]of CHUNKS)for(const q in v)if(q!=='t'&&+q!==s&&(kk!==k||+q!==s)&&Object.keys(v).length>2){CHPX-=v[q].width*v[q].height;delete v[q];freed=true;break}
        if(!freed)break;continue}
      const v=CHUNKS.get(old);for(const q in v)if(q!=='t')CHPX-=v[q].width*v[q].height;CHUNKS.delete(old)}}
  if(e[s])return e[s];let best=null;for(const q in e)if(q!=='t'){const d=(+q>=s?0:1000)+Math.abs(+q-s);if(best==null||d<best.d)best={q:+q,d}}return best?e[best.q]:null}
let MINI=null;const MS=.5;
// Karte (vektoriell) in beliebigem Maßstab; Minikarte als Kacheln, große Karte als ganzes Bild
function paintMap(c,x0,y0,x1,y1,detail){c.fillStyle='#69665f';c.fillRect(x0,y0,x1-x0,y1-y0);const inb=bb=>bb[2]>=x0&&bb[0]<=x1&&bb[3]>=y0&&bb[1]<=y1;
  for(const A of AREAS){if(!inb(A.bb))continue;c.fillStyle=ACOL[A.ty];c.beginPath();for(const r of A.rings)pathRing(c,r);c.fill('evenodd')}
  c.lineJoin='round';c.lineCap='round';
  if(detail){for(const r of ROADS){if(r.cls<7||!inb(r.bb))continue;c.strokeStyle='#8f8b82';c.lineWidth=r.cls===9?r.hw*2:.8;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  for(const r of ROADS){if(r.cls>=7||!inb(r.bb))continue;c.strokeStyle='#3e4148';c.lineWidth=r.hw*2+(detail?1.5:1);c.beginPath();pathLine(c,r.pts);c.stroke()}
  if(detail){c.strokeStyle='#33363c';for(const r of ROADS){if(r.cls>=7||!inb(r.bb))continue;c.lineWidth=r.hw*2;c.beginPath();pathLine(c,r.pts);c.stroke()}}
  for(let i=1;i<BLDS.length;i++){const b=BLDS[i];if(b.x>x1||b.y>y1||b.x+b.w<x0||b.y+b.h<y0)continue;c.fillStyle=b.kind==='solid'?'#3b3631':b.kind==='station'?'#5d86d6':'#b8ab92';c.beginPath();for(const r of b.rings)pathRing(c,r);c.fill('evenodd');if(detail){c.strokeStyle='#2a2622';c.lineWidth=.3;c.stroke()}}
  if(detail){c.fillStyle='#2f5a26';for(let i=0;i<NTREE;i++){if(TRX[i]<x0||TRX[i]>x1||TRY[i]<y0||TRY[i]>y1)continue;c.beginPath();c.arc(TRX[i],TRY[i],.6,0,7);c.fill()}}}
function buildMini(){MINI=document.createElement('canvas');MINI.width=Math.ceil(MW*MS);MINI.height=Math.ceil(MH*MS);const c=MINI.getContext('2d');c.setTransform(MS,0,0,MS,0,0);paintMap(c,0,0,MW,MH,false)}
const MCHU=64,MCH=new Map();let MCH_T=0,MCH_PX=0,MCH_FRAME=0;
function miniFrame(){MCH_FRAME=MCH_T+1}
function miniChunk(cx,cy,s){const k=cx+','+cy+','+s;let e=MCH.get(k);if(e){e.t=++MCH_T;return e.c}if(MINI_BUDGET<=0)return null;MINI_BUDGET--;
  const cv2=document.createElement('canvas');cv2.width=cv2.height=Math.ceil(MCHU*s);const c=cv2.getContext('2d');c.setTransform(s,0,0,s,-cx*MCHU*s,-cy*MCHU*s);paintMap(c,cx*MCHU,cy*MCHU,(cx+1)*MCHU,(cy+1)*MCHU,true);
  MCH.set(k,{c:cv2,t:++MCH_T});MCH_PX+=cv2.width*cv2.height;const lim=MAPVW.open?48e6:12e6;
  while(MCH_PX>lim){let old=null,ot=1e18;for(const[kk,v]of MCH)if(v.t<ot&&v.t<MCH_FRAME){ot=v.t;old=kk}if(!old)break;const v=MCH.get(old);MCH_PX-=v.c.width*v.c.height;MCH.delete(old)}return cv2}
// Ersatz für fehlende Kachel: nächstgröbere/feinere vorhandene Stufe, sonst Übersichtsbild
function miniAny(cx,cy,s){for(const q of[s/2,s*2,s/4,s*4,s/8]){const e=MCH.get(cx+','+cy+','+q);if(e){e.t=++MCH_T;return e.c}}return null}
let MINI_BUDGET=1;let BIG=null;
function bigMapImage(W,H){const s=Math.min(W/MW,H/MH)*1.0;const key=W+'x'+H;if(BIG&&BIG.key===key)return BIG;const cv2=document.createElement('canvas');cv2.width=Math.ceil(MW*s);cv2.height=Math.ceil(MH*s);const c=cv2.getContext('2d');c.setTransform(s,0,0,s,0,0);paintMap(c,0,0,MW,MH,s>.8);BIG={key,c:cv2,s};return BIG}
function screenToWorld(sx,sy){return{x:CAM.x+(sx-VW/2)/CAM.z,y:CAM.y+(sy-VH/2)/CAM.z}}
function updateCam(dt){const minD=Math.min(VW,VH);const c=myCar();const want=(c?minD/(14+Math.min(10,Math.abs(c.v)*.8)):minD/9)*CAM.zm;CAM.z=lerp(CAM.z||want,want,Math.min(1,dt*2.5));
  let tx=P.x,ty=P.y;if(c){tx+=Math.cos(c.a)*c.v*.35;ty+=Math.sin(c.a)*c.v*.35}else if(!INPUT.touch&&MOUSE.in){const w=screenToWorld(MOUSE.x,MOUSE.y);tx+=clamp(w.x-P.x,-6,6)*.18;ty+=clamp(w.y-P.y,-6,6)*.18}
  CAM.x=lerp(CAM.x,tx,Math.min(1,dt*8));CAM.y=lerp(CAM.y,ty,Math.min(1,dt*8));CAM.shake=Math.max(0,CAM.shake-dt*1.5)}

let VISPOLY=[];
// Sichtpolygon als Vektor: Sichtkegel nach vorn (wie Door Kickers) + kleiner Nahbereich rundum.
// Strahlen genau an die Ecken sichtblockierender Wände (±ε) und an die Kegelränder.
const VIS_ANG=new Float64Array(8192);let VIS_N=0,VIS_MS=0;
const FOV_FOOT=1.92,VIS_NEAR=1.6;   // ~110°, 3,2 m Nahbereich
function visParams(car){return car?{fov:7,R:36,rn:36}:{fov:FOV_FOOT,R:22,rn:VIS_NEAR}}
function visPoly(ox,oy,a,V,NC){const{fov,R,rn}=V;const full=fov>6.2,h=fov/2;let n=0;const A=VIS_ANG;const E=1e-4;
  const wrap=x=>x>Math.PI?x-2*Math.PI:x<-Math.PI?x+2*Math.PI:x;
  if(full){for(let i=0;i<NC;i++)A[n++]=i/NC*Math.PI*2-Math.PI}
  else{for(let i=0;i<=NC;i++)A[n++]=wrap(a-h+i/NC*fov);for(let i=0;i<32;i++)A[n++]=i/32*Math.PI*2-Math.PI;for(const b of[a-h,a+h]){A[n++]=wrap(b-E);A[n++]=wrap(b+E)}}
  const R2=R*R,rn2=(rn+.6)*(rn+.6);
  eachSeg(ox-R,oy-R,ox+R,oy+R,i=>{if(!segActive(i,1))return;
    for(let e=0;e<2;e++){const x=e?SX2[i]:SX1[i],y=e?SY2[i]:SY1[i];const dx=x-ox,dy=y-oy;const d2=dx*dx+dy*dy;if(d2>R2)continue;const g=Math.atan2(dy,dx);
      if(!full&&d2>rn2&&Math.abs(angDiff(a,g))>h+.01)continue;if(n>8180)return false;A[n++]=wrap(g-E);A[n++]=g;A[n++]=wrap(g+E)}});
  const S=A.subarray(0,n).sort();const pts=new Float32Array(n*2);let m=0,la=-9;
  for(let k=0;k<n;k++){const g=S[k];if(g-la<2e-5)continue;la=g;const dx=Math.cos(g),dy=Math.sin(g);const rr=full||Math.abs(angDiff(a,g))<=h?R:rn;const r=raycast(ox,oy,dx,dy,rr,1);const d=r.hit?r.d+.06:r.d;pts[m++]=ox+dx*d;pts[m++]=oy+dy*d}
  return pts.subarray(0,m)}
function computeVis(){const t0=performance.now();const N=QS.rays[QL];
  VISPOLY=visPoly(P.x,P.y,P.a,visParams(P.car),N);VIS_N=VISPOLY.length>>1;
  // Sicht der Kollegen in der Nähe (geteiltes Lagebild)
  for(const p of PEERS.values()){p.vis=null;if(!p.seen||!validPeer(p)||p.st==='down'||Math.abs(p.dx-CAM.x)>60||Math.abs(p.dy-CAM.y)>45)continue;p.vis=visPoly(p.dx,p.dy,p.da,visParams(p.car),N>>1)}
  VIS_MS=VIS_MS*.9+(performance.now()-t0)*.1}
function seesFrom(ox,oy,a,car,x,y){const V=visParams(car);const d=dist(ox,oy,x,y);if(d>V.R)return false;if(d>V.rn+.3&&Math.abs(angDiff(a,Math.atan2(y-oy,x-ox)))>V.fov/2+.03)return false;return los(ox,oy,x,y)}
function canSee(x,y){if(seesFrom(P.x,P.y,P.a,P.car,x,y))return true;for(const p of PEERS.values())if(p.vis&&seesFrom(p.dx,p.dy,p.da,p.car,x,y))return true;return false}

function W2S(x,y){return[(x-CAM.x)*CAM.z+VW/2,(y-CAM.y)*CAM.z+VH/2]}
function draw(){
  const z=CAM.z;ctx.setTransform(DPR,0,0,DPR,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#14161c';ctx.fillRect(0,0,VW,VH);
  const sh=CAM.shake>0?(Math.random()-.5)*CAM.shake*12:0,sh2=CAM.shake>0?(Math.random()-.5)*CAM.shake*12:0;
  const x0=CAM.x-VW/2/z,y0=CAM.y-VH/2/z;
  ctx.save();ctx.translate(sh,sh2);
  ctx.setTransform(DPR,0,0,DPR,sh*DPR,sh2*DPR);
  {const zb=zBucket(z);CH_BUDGET=2;CH_FRAME=CHUNK_T+1;ctx.imageSmoothingEnabled=true;
  for(let cy=Math.floor(y0/CHU);cy<=Math.floor((y0+VH/z)/CHU);cy++)for(let cx=Math.floor(x0/CHU);cx<=Math.floor((x0+VW/z)/CHU);cx++){if(cx<0||cy<0||cx*CHU>=MW||cy*CHU>=MH)continue;
    const X=Math.floor((cx*CHU-x0)*z),Y=Math.floor((cy*CHU-y0)*z),S=Math.ceil(CHU*z)+1;const im=getChunk(cx,cy,zb);
    if(im)ctx.drawImage(im,X,Y,S,S);else if(MINI)ctx.drawImage(MINI,cx*CHU*MS,cy*CHU*MS,CHU*MS,CHU*MS,X,Y,S,S)}}
  ctx.setTransform(DPR*z,0,0,DPR*z,(VW/2-CAM.x*z+sh)*DPR,(VH/2-CAM.y*z+sh2)*DPR);
  const inView=(x,y,m)=>x>x0-m&&y>y0-m&&x<x0+VW/z+m&&y<y0+VH/z+m;
  // Decals
  for(const d of DECALS){if(!inView(d.x,d.y,1))continue;if(d.k==='b'){ctx.fillStyle='#7a1010aa';ctx.beginPath();ctx.ellipse(d.x,d.y,d.r,d.r*.7,d.a,0,7);ctx.fill()}else if(d.k==='gun'){ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);ctx.fillStyle='#111';ctx.fillRect(-.15,-.05,.3,.1);ctx.restore()}}
  // Türen
  ctx.lineCap='butt';doorsNear(CAM.x,CAM.y,Math.max(VW,VH)/z/2+2,d=>{const ox=Math.cos(d.a0),oy=Math.sin(d.a0);
    if(d.broken){ctx.strokeStyle='#5a3a1e';ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(d.x-oy*.3-ox*.2,d.y+ox*.3-oy*.2);ctx.lineTo(d.x-oy*.4+ox*.3,d.y+ox*.4+oy*.3);ctx.stroke();return}
    ctx.strokeStyle=d.locked?'#7a2f1f':'#9a6a33';ctx.lineWidth=.1;ctx.beginPath();ctx.moveTo(d.hx,d.hy);
    if(d.open){ctx.lineTo(d.hx-oy*d.len,d.hy+ox*d.len)}else ctx.lineTo(d.ex,d.ey);ctx.stroke()});
  drawSignals(inView);drawFires(inView);drawNavWorld();
  // Waffenkammer & Dienstplan
  for(const o of OBJS){if(!inView(o.x,o.y,2))continue;if(o.k==='armory'){ctx.fillStyle='#4a3a2a';ctx.fillRect(o.x-1.2,o.y-.75,2.4,.5);ctx.fillStyle='#222';for(let k=0;k<4;k++)ctx.fillRect(o.x-1+k*.55,o.y-.68,.35,.12)}else{ctx.fillStyle='#8a6a40';ctx.fillRect(o.x-.7,o.y-.9,1.4,.6);ctx.fillStyle='#eee';ctx.fillRect(o.x-.55,o.y-.8,.4,.35);ctx.fillRect(o.x+.05,o.y-.8,.45,.4)}}
  // Einsatzmarker
  const op=objPos();if(op){const t=now()/400;ctx.strokeStyle=`rgba(255,80,80,${.5+.3*Math.sin(t)})`;ctx.lineWidth=.12;ctx.beginPath();ctx.arc(op.x,op.y,1.2+.25*Math.sin(t),0,7);ctx.stroke()}
  // Fahrzeuge
  for(const c of CARS.values())if(inView(c.x,c.y,3))drawCar(c);
  // NPCs (nur in Sicht)
  for(const n of NPCS.values()){if(n.st==='gone'||!inView(n.x,n.y,2))continue;n.vis=canSee(n.x,n.y)||heliSees(n);if(n.vis)n.seenT=now();if(!n.vis)continue;drawNpc(n)}
  // Mitspieler
  for(const p of PEERS.values()){if(!p.seen||p.car||!validPeer(p))continue;drawPerson(p.dx,p.dy,p.da,{cop:1,ring:p.color,st:p.st==='down'||now()-(p.tklT||0)<1100?'dead':'ok',wp:p.w,walk:p.walk})}
  if(!P.car)drawPerson(P.x,P.y,P.a,{cop:1,ring:ME.color,st:P.st==='down'||P.tkl?'dead':'ok',wp:P.w,me:1});
  drawHelis();
  // Effekte
  const tn=now();for(let i=FX.length-1;i>=0;i--){const f=FX[i];const k=(tn-f.t0)/f.dur;if(k>=1){FX.splice(i,1);continue}drawFx(f,k)}
  ctx.restore();
  // Nebel (Sichtlinie)
  drawFog(x0,y0,z);
  ctx.setTransform(DPR*z,0,0,DPR*z,(VW/2-CAM.x*z)*DPR,(VH/2-CAM.y*z)*DPR);drawTransportHeli();ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  drawLabels(op);
  // Bildschirmeffekte
  if(P.hurtT>0){ctx.fillStyle=`rgba(200,0,0,${P.hurtT*.5})`;ctx.fillRect(0,0,VW,VH)}
  if(P.hp<35&&P.st==='ok'){const g=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.3,VW/2,VH/2,Math.max(VW,VH)*.7);g.addColorStop(0,'rgba(120,0,0,0)');g.addColorStop(1,`rgba(140,0,0,${.35+.1*Math.sin(tn/300)})`);ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH)}
  if(P.flashT>0){ctx.fillStyle=`rgba(255,255,255,${clamp(P.flashT/1.5,0,1)})`;ctx.fillRect(0,0,VW,VH)}
  if(P.st==='down'){ctx.fillStyle='rgba(40,0,0,.45)';ctx.fillRect(0,0,VW,VH)}
}
// Sichtnebel: wird nur bei neuem Sichtfeld (20×/s) neu gezeichnet, dazwischen mit der Kamera verschoben
const FOGM=1.3,FOGS=1/3;let FOG={x:0,y:0,z:1,ok:false};
function renderFog(){}
function drawFog(x0,y0,z){if(!VISPOLY.length)return;if(fogC.width!==cv.width||fogC.height!==cv.height){fogC.width=cv.width;fogC.height=cv.height}
  const f=fctx;f.setTransform(1,0,0,1,0,0);f.globalCompositeOperation='source-over';f.clearRect(0,0,fogC.width,fogC.height);f.fillStyle='rgba(6,8,14,.74)';f.fillRect(0,0,fogC.width,fogC.height);
  f.globalCompositeOperation='destination-out';f.setTransform(DPR*z,0,0,DPR*z,(VW/2-CAM.x*z)*DPR,(VH/2-CAM.y*z)*DPR);
  const cut=(V,ox,oy,car)=>{const R=visParams(car).R;const g=f.createRadialGradient(ox,oy,R*.55,ox,oy,R);g.addColorStop(0,'#000');g.addColorStop(1,'rgba(0,0,0,0)');f.fillStyle=g;
    f.beginPath();f.moveTo(V[0],V[1]);for(let i=2;i<V.length;i+=2)f.lineTo(V[i],V[i+1]);f.closePath();f.fill()};
  cut(VISPOLY,P.x,P.y,P.car);for(const p of PEERS.values())if(p.vis&&p.vis.length)cut(p.vis,p.dx,p.dy,p.car);
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(fogC,0,0);ctx.setTransform(DPR,0,0,DPR,0,0)}
function drawCar(c){if(c.k==='heli')return;if(c.k==='rtw'||c.k==='fw'||c.k==='sek'||c.sekv)return drawBigCar(c);ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);const L=2.2,Wd=1.05;
  ctx.fillStyle='#0006';ctx.fillRect(-L/2+.08,-Wd/2+.1,L,Wd);
  ctx.fillStyle='#111';for(const[x,y]of[[.62,-.55],[.62,.43],[-.75,-.55],[-.75,.43]])ctx.fillRect(x,y,.38,.12);
  const pol=c.k==='pol'||c.k==='npol';ctx.fillStyle=pol?'#e9ecef':c.col||'#888';ctx.fillRect(-L/2,-Wd/2,L,Wd);
  if(pol){ctx.fillStyle='#1d4fa8';ctx.fillRect(-L/2,-Wd/2,L,.16);ctx.fillRect(-L/2,Wd/2-.16,L,.16);ctx.fillStyle='#2a6be0';ctx.fillRect(-.2,-Wd/2,.7,.16);ctx.fillRect(-.2,Wd/2-.16,.7,.16)}
  ctx.fillStyle='#1b2433';ctx.fillRect(.35,-Wd/2+.12,.32,Wd-.24);ctx.fillRect(-.85,-Wd/2+.14,.22,Wd-.28);
  ctx.fillStyle=pol?'#d4d8dd':shade(c.col||'#888888',.85);ctx.fillRect(-.6,-Wd/2+.12,.93,Wd-.24);
  ctx.fillStyle='#fff6c0';ctx.fillRect(L/2-.08,-Wd/2+.08,.08,.2);ctx.fillRect(L/2-.08,Wd/2-.28,.08,.2);ctx.fillStyle=(c.v<.3&&c.k==='civ')?'#ff3030':'#b01010';ctx.fillRect(-L/2,-Wd/2+.08,.06,.2);ctx.fillRect(-L/2,Wd/2-.28,.06,.2);
  if(pol)lightbar(c,-.15);
  if(c.k==='sus'&&c.hp<60){ctx.fillStyle='rgba(60,60,60,.6)';ctx.beginPath();ctx.arc(.9+Math.random()*.2,Math.random()*.2-.1,.25,0,7);ctx.fill()}
  ctx.restore()}
function lightbar(c,x){const on=c.sir&&(Math.floor(now()/160)%2);ctx.fillStyle=c.sir?(on?'#3aa0ff':'#0a2a80'):'#3a4a6a';ctx.fillRect(x-.1,-.36,.2,.34);ctx.fillStyle=c.sir?(!on?'#3aa0ff':'#0a2a80'):'#3a4a6a';ctx.fillRect(x-.1,.02,.2,.34);
  if(c.sir){ctx.fillStyle=on?'rgba(60,140,255,.22)':'rgba(60,140,255,.07)';ctx.beginPath();ctx.arc(x,0,2.2,0,7);ctx.fill()}}
function drawBigCar(c){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);const L=c.k==='fw'?3.3:c.k==='rtw'?2.7:2.5,Wd=c.k==='fw'?1.25:1.15;
  ctx.fillStyle='#0006';ctx.fillRect(-L/2+.1,-Wd/2+.12,L,Wd);
  ctx.fillStyle=c.k==='fw'?'#c0221b':c.k==='rtw'?'#f2f2f2':'#1d2026';ctx.fillRect(-L/2,-Wd/2,L,Wd);
  ctx.fillStyle='#1b2433';ctx.fillRect(L/2-.6,-Wd/2+.1,.3,Wd-.2);
  if(c.k==='rtw'){ctx.fillStyle='#e8a317';ctx.fillRect(-L/2,-Wd/2,L,.14);ctx.fillRect(-L/2,Wd/2-.14,L,.14);ctx.fillStyle='#d62828';ctx.fillRect(-.3,-.08,.6,.16);ctx.fillRect(-.08,-.3,.16,.6)}
  if(c.k==='fw'){ctx.fillStyle='#ddd';ctx.fillRect(-L/2+.2,-.18,L-.9,.36);ctx.fillStyle='#999';for(let k=0;k<6;k++)ctx.fillRect(-L/2+.3+k*.35,-.18,.05,.36)}
  if(c.k==='sek'){ctx.fillStyle='#2b3038';ctx.fillRect(-L/2+.2,-Wd/2+.15,L-.9,Wd-.3)}
  lightbar(c,L/2-.75);ctx.restore()}
function heliSees(n){if(n.k!=='sus')return false;for(const c of CARS.values())if(c.k==='heli'&&Math.abs(c.x-n.x)<9&&Math.abs(c.y-n.y)<9)return true;return false}
function drawHelis(){for(const c of CARS.values()){if(c.k!=='heli'||c.tr)continue;const t=now();
  ctx.fillStyle='rgba(255,255,200,.10)';ctx.beginPath();ctx.arc(c.x+1.5,c.y+1.5,7,0,7);ctx.fill();
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(c.x+1.4,c.y+1.6,1.4,.6,c.a,0,7);ctx.fill();
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);ctx.fillStyle='#1d4fa8';ctx.beginPath();ctx.ellipse(.2,0,1,.5,0,0,7);ctx.fill();ctx.fillRect(-1.9,-.1,1.4,.2);ctx.fillStyle='#e9ecef';ctx.fillRect(-.2,-.5,.6,1);ctx.fillStyle='#1b2433';ctx.beginPath();ctx.ellipse(.75,0,.3,.35,0,0,7);ctx.fill();
  ctx.rotate(t/40);ctx.strokeStyle='rgba(30,30,30,.55)';ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(2,0);ctx.moveTo(0,-2);ctx.lineTo(0,2);ctx.stroke();ctx.restore()}}
function drawNpc(n){const cl=CLOTH[n.cl]||'#666',sk=SKINS[n.sk]||'#e0b090';
  if(n.k==='cop'||n.k==='sek')return drawPerson(n.x,n.y,n.a,{cop:1,sek:n.k==='sek',st:n.st==='fight'?'ok':n.st,wp:n.wp});
  if(n.k==='med'||n.k==='ff'){drawPerson(n.x,n.y,n.a,{body:n.k==='med'?'#d62828':'#1f2a44',skin:sk,st:n.st==='treat'?'cower':'ok',wp:'none',vest:n.k==='med'?'#f2f2f2':'#f1c40f'});
    if(n.st==='spray'){ctx.strokeStyle='rgba(140,200,255,.6)';ctx.lineWidth=.12;ctx.beginPath();ctx.moveTo(n.x,n.y);const r=2.4;ctx.quadraticCurveTo(n.x+Math.cos(n.a)*r*.5,n.y+Math.sin(n.a)*r*.5-.4,n.x+Math.cos(n.a)*r,n.y+Math.sin(n.a)*r);ctx.stroke()}return}
  drawPerson(n.x,n.y,n.a,{body:cl,skin:sk,st:n.st==='down'?'dead':n.st,wp:n.wp,k:n.k})}
function drawPerson(x,y,a,o){ctx.save();ctx.translate(x,y);ctx.scale(.62,.62);const st=o.st;
  if(st==='dead'){ctx.rotate(a);ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(.05,.05,.5,.24,0,0,7);ctx.fill();ctx.fillStyle=o.cop?'#1e3a6e':o.body;ctx.beginPath();ctx.ellipse(0,0,.45,.2,0,0,7);ctx.fill();ctx.fillStyle=o.cop?'#14284d':o.skin;ctx.beginPath();ctx.arc(.45,0,.14,0,7);ctx.fill();
    if(o.ring){ctx.strokeStyle=o.ring;ctx.lineWidth=.05;ctx.beginPath();ctx.arc(0,0,.55,0,7);ctx.stroke()}ctx.restore();return}
  const kneel=st==='surr'||st==='cuffed'||st==='cower'||st==='hostage'||st==='secured';const s=kneel?.82:1;
  if(o.ring){ctx.strokeStyle=o.ring;ctx.lineWidth=.05;ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(0,0,.42,0,7);ctx.stroke();ctx.globalAlpha=1}
  ctx.fillStyle='#0004';ctx.beginPath();ctx.ellipse(.05,.06,.34*s,.3*s,0,0,7);ctx.fill();
  ctx.rotate(a);
  // Waffe
  if(!kneel&&st!=='stun'&&o.wp&&o.wp!=='none'){ctx.fillStyle='#111';const len=o.wp==='g36'?.62:o.wp==='mp5'||o.wp==='rifle'?.55:o.wp==='shot'?.6:o.wp==='knife'?.25:.35;ctx.fillRect(.15,.04,len,.08);if(o.wp==='taser'){ctx.fillStyle='#f1c40f';ctx.fillRect(.15,.04,.25,.08)}if(o.wp==='knife'){ctx.fillStyle='#ccc';ctx.fillRect(.3,.05,.18,.05)}
    ctx.fillStyle=o.cop?'#1e3a6e':o.body;ctx.beginPath();ctx.arc(.2,.1,.08,0,7);ctx.fill()}
  // Körper
  ctx.fillStyle=o.sek?'#16181d':o.cop?'#22407a':o.body;ctx.beginPath();ctx.ellipse(0,0,.2*s,.32*s,0,0,7);ctx.fill();
  if(o.vest){ctx.fillStyle=o.vest;ctx.fillRect(-.05,-.28*s,.06,.56*s)}
  if(o.cop){ctx.fillStyle=o.sek?'#2a2e36':'#2b3345';ctx.beginPath();ctx.ellipse(-.02,0,.15,.26,0,0,7);ctx.fill();ctx.fillStyle='#d8dde6';ctx.fillRect(-.12,-.07,.04,.14)}
  // Hände hoch / Handschellen
  if(st==='surr'||st==='cower'){ctx.fillStyle=o.skin||'#e0b090';ctx.beginPath();ctx.arc(.05,-.24,.07,0,7);ctx.arc(.05,.24,.07,0,7);ctx.fill()}
  if(st==='cuffed'||st==='hostage'||st==='secured'){ctx.fillStyle=st==='cuffed'?'#c0c6d0':'#d9b36a';ctx.fillRect(-.24,-.06,.08,.12)}
  // Kopf
  ctx.fillStyle=o.sek?'#0d0e11':o.cop?'#14284d':o.skin;ctx.beginPath();ctx.arc(.02,0,.15*s,0,7);ctx.fill();
  if(o.cop){ctx.fillStyle='#e8c33a';ctx.fillRect(.12,-.05,.04,.1)}else{ctx.fillStyle='#2a1d14aa';ctx.beginPath();ctx.arc(-.03,0,.12*s,Math.PI/2,Math.PI*1.5);ctx.fill()}
  ctx.restore();
  if(st==='stun'){ctx.fillStyle='#ffe066';const t=now()/150;for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(x+Math.cos(t+k*2.1)*.2,y-.3+Math.sin(t+k*2.1)*.05,.035,0,7);ctx.fill()}}
}
function drawFx(f,k){
  if(f.k==='tr'){ctx.strokeStyle=`rgba(255,230,150,${1-k})`;ctx.lineWidth=.05;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x2,f.y2);ctx.stroke()}
  else if(f.k==='taser'){ctx.strokeStyle=`rgba(120,200,255,${1-k})`;ctx.lineWidth=.03;ctx.beginPath();ctx.moveTo(f.x,f.y);const n=6;for(let i=1;i<=n;i++){const t=i/n;ctx.lineTo(lerp(f.x,f.x2,t)+(i<n?(Math.random()-.5)*.15:0),lerp(f.y,f.y2,t)+(i<n?(Math.random()-.5)*.15:0))}ctx.stroke()}
  else if(f.k==='muz'){ctx.fillStyle=`rgba(255,220,120,${1-k})`;ctx.beginPath();ctx.arc(f.x,f.y,.18,0,7);ctx.fill()}
  else if(f.k==='spark'){ctx.fillStyle=`rgba(255,240,180,${1-k})`;for(let i=0;i<3;i++){ctx.fillRect(f.x+(Math.random()-.5)*.3,f.y+(Math.random()-.5)*.3,.06,.06)}}
  else if(f.k==='gren'){const x=lerp(f.x,f.x2,k),y=lerp(f.y,f.y2,k)-Math.sin(k*Math.PI)*.8;ctx.fillStyle='#2d3a2d';ctx.beginPath();ctx.arc(x,y,.1+Math.sin(k*Math.PI)*.05,0,7);ctx.fill()}
  else if(f.k==='dust'){ctx.fillStyle=`rgba(190,180,160,${.45*(1-k)})`;for(let i=0;i<5;i++){const aa=i*1.26+f.x;ctx.beginPath();ctx.arc(f.x+Math.cos(aa)*(.2+k*.6),f.y+Math.sin(aa)*(.2+k*.6),.12+k*.15,0,7);ctx.fill()}}
  else if(f.k==='swing'){ctx.strokeStyle=`rgba(255,255,255,${.6*(1-k)})`;ctx.lineWidth=.05;ctx.beginPath();ctx.arc(f.x,f.y,f.r,f.a-.7+k*.6,f.a+.1+k*.6);ctx.stroke()}
  else if(f.k==='flash'){ctx.fillStyle=`rgba(255,255,240,${(1-k)*.8})`;ctx.beginPath();ctx.arc(f.x,f.y,1+k*5,0,7);ctx.fill()}}
function drawLabels(op){ctx.textAlign='center';ctx.font='15px VT323, monospace';const z=CAM.z;
  // Gebäudenamen in Sicht
  for(const b of NAMED){if(Math.abs(b.entry.x-CAM.x)*z>VW/2+80||Math.abs(b.entry.y-CAM.y)*z>VH/2+30)continue;const[sx,sy]=W2S(b.entry.x,b.entry.y-(b.kind==='station'?0:.2));if(sx<-80||sy<-20||sx>VW+80||sy>VH+20)continue;ctx.fillStyle='#000a';const t=b.name;const w=ctx.measureText(t).width+8;ctx.fillRect(sx-w/2,sy-z*.9-13,w,15);ctx.fillStyle=b.kind==='station'?'#7fb4ff':'#e9e6dc';ctx.fillText(t,sx,sy-z*.9-2)}
  const bub=(x,y,t,off)=>{const[sx,sy]=W2S(x,y);ctx.font='15px VT323, monospace';const w=Math.min(ctx.measureText(t).width,220)+12,h=18,bx=sx-w/2,by=sy-z*(off||1)-h-8;
    ctx.fillStyle='#f4f1e8';ctx.strokeStyle='#14161c';ctx.lineWidth=2;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(bx,by,w,h,6);else ctx.rect(bx,by,w,h);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(sx-5,by+h-1);ctx.lineTo(sx,by+h+7);ctx.lineTo(sx+4,by+h-1);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(sx-5,by+h);ctx.lineTo(sx,by+h+7);ctx.lineTo(sx+4,by+h);ctx.stroke();
    ctx.fillStyle='#14161c';ctx.textAlign='center';ctx.fillText(t,sx,by+h-4,220)};
  const lab=(x,y,t,col,off)=>{const[sx,sy]=W2S(x,y);ctx.font='16px VT323, monospace';const w=ctx.measureText(t).width+6;ctx.fillStyle='#000b';ctx.fillRect(sx-w/2,sy-z*(off||.75)-14,w,16);ctx.fillStyle=col;ctx.fillText(t,sx,sy-z*(off||.75)-1)};
  for(const p of PEERS.values()){if(!p.seen||!validPeer(p))continue;if(p.car)continue;lab(p.dx,p.dy,(p.id===hostId()?'★ ':'')+p.name+(p.st==='down'?' ✚':''),p.color);if(p.bubble&&p.bubble.until>now())bub(p.dx,p.dy,p.bubble.t,1.2)}
  if(P.bubble&&P.bubble.until>now()&&!P.car)bub(P.x,P.y,P.bubble.t,1.2);
  for(const c of CARS.values()){if(c.k!=='pol')continue;const occ=carOccupants(c.id).filter(Boolean);if(!occ.length)continue;const names=occ.map(id=>id===MYID?ME.name:(PEERS.get(id)||{}).name||'?');lab(c.x,c.y,names.join(', '),'#9cc8ff',1.1)}
  for(const n of NPCS.values()){if(!n.vis)continue;let t=null,col='#fff';if(n.st==='surr'){t='ergibt sich';col='#ffe066'}else if(n.st==='cuffed'){t='festgenommen';col='#7fdc8a'}else if(n.st==='hostage'){t='Geisel';col='#ffb36b'}else if(n.st==='free'){t='befreit';col='#7fdc8a'}else if(n.st==='secured'){t='gesichert';col='#7fdc8a'}else if(n.st==='fight'&&n.k==='sus'){t='!';col='#ff5252'}else if(n.st==='cower'&&n.k==='civ'){t='Zivilist';col='#ccc'}else if(n.st==='down'){t='verletzt';col='#ff8080'}
    if(n.k==='sus'&&n.id[0]==='a'&&!['cuffed','dead'].includes(n.st)){t=(ROLE_LABEL[n.r]||'Verdächtig')+(n.st==='surr'?' – ergibt sich':'');col='#ffcb3d'}
    if(t&&(isMis(n)||n.id[0]==='a'||n.st==='down'))lab(n.x,n.y,t,col,.7);if(n.bubble&&n.bubble.until>now())bub(n.x,n.y,n.bubble.t,.9)}
  // Pfeil zum Einsatzort
  if(op){const[sx,sy]=W2S(op.x,op.y);const m=40;if(sx<m||sy<m||sx>VW-m||sy>VH-m){const a=Math.atan2(sy-VH/2,sx-VW/2);const r=Math.min(VW,VH)/2-50;const ax=VW/2+Math.cos(a)*r,ay=VH/2+Math.sin(a)*r;
    ctx.save();ctx.translate(ax,ay);ctx.rotate(a);ctx.fillStyle='#ff5252';ctx.beginPath();ctx.moveTo(16,0);ctx.lineTo(-8,-10);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle='#fff';ctx.font='16px VT323, monospace';ctx.fillText(Math.round(dist(P.x,P.y,op.x,op.y)*2)+' m',ax-Math.cos(a)*26,ay-Math.sin(a)*26+5)}}
}
function drawMini(c2,W,H,big){const g=c2.getContext('2d');g.imageSmoothingEnabled=false;g.clearRect(0,0,W,H);let s,ox,oy;
  if(big){s=Math.min(W/MW,H/MH);ox=(W-MW*s)/2;oy=(H-MH*s)/2}else{s=2*DPR;ox=W/2-P.x*s;oy=H/2-P.y*s}
  if(big){const B=bigMapImage(W,H);g.drawImage(B.c,ox,oy,MW*s,MH*s)}
  else{g.fillStyle='#14161c';g.fillRect(0,0,W,H);MINI_BUDGET=1;miniFrame();const vx0=P.x-W/2/s,vy0=P.y-H/2/s;
    for(let cy=Math.floor(vy0/MCHU);cy<=Math.floor((vy0+H/s)/MCHU);cy++)for(let cx=Math.floor(vx0/MCHU);cx<=Math.floor((vx0+W/s)/MCHU);cx++){if(cx<0||cy<0||cx*MCHU>MW||cy*MCHU>MH)continue;const im=miniChunk(cx,cy,s)||miniAny(cx,cy,s);const X=ox+cx*MCHU*s,Y=oy+cy*MCHU*s;
      if(im)g.drawImage(im,Math.floor(X),Math.floor(Y));else if(MINI)g.drawImage(MINI,cx*MCHU*MS,cy*MCHU*MS,MCHU*MS,MCHU*MS,X,Y,MCHU*s,MCHU*s)}}
  for(const st of STATIONS){g.fillStyle=st===myStation()?'#3a7bff':'#7fa8ff';g.fillRect(ox+st.entry.x*s-4,oy+st.entry.y*s-4,8,8);if(big){g.fillStyle='#fff';g.font='12px VT323, monospace';g.fillText(st.short,ox+st.entry.x*s+6,oy+st.entry.y*s+4)}}
  if(big){g.fillStyle='#ffffffaa';g.font='12px VT323, monospace';g.fillText('© OpenStreetMap-Mitwirkende',6,H-6)}
  for(const c of CARS.values()){if(c.k==='pol'){g.fillStyle='#8fb8ff';g.fillRect(ox+c.x*s-2,oy+c.y*s-2,4,4)}else if(c.k==='sus'&&c.flee){g.fillStyle='#ff3b3b';g.fillRect(ox+c.x*s-3,oy+c.y*s-3,6,6)}}
  for(const v of incList()){g.fillStyle='#ffcb3d';g.fillRect(ox+v.x*s-3,oy+v.y*s-3,6,6)}
  for(const c of callsList()){if(c.st==='erledigt')continue;g.strokeStyle=c.p===1?'#ff3b3b':c.p===2?'#ff9f1a':'#ffd84d';g.lineWidth=2;g.strokeRect(ox+c.x*s-5,oy+c.y*s-5,10,10)}
  for(const c of CARS.values()){const col=c.k==='npol'?'#8fb8ff':c.k==='rtw'?'#ffffff':c.k==='fw'?'#ff4b3b':c.k==='sek'?'#222':c.k==='heli'?'#33e0ff':null;if(col){g.fillStyle=col;g.fillRect(ox+c.x*s-3,oy+c.y*s-3,6,6)}}
  if(big){g.fillStyle='#ffffff55';for(const n of NPCS.values()){if(n.k==='amb')g.fillRect(ox+n.x*s,oy+n.y*s,1.5,1.5)}}
  drawNavMini(g,ox,oy,s,2*DPR);
  const op=objPos();if(op){const t=now()/300;g.strokeStyle='#ff4040';g.lineWidth=2;g.beginPath();g.arc(ox+op.x*s,oy+op.y*s,5+2*Math.sin(t),0,7);g.stroke()}
  for(const p of PEERS.values()){if(!p.seen||!validPeer(p))continue;g.fillStyle=p.color;g.beginPath();g.arc(ox+p.dx*s,oy+p.dy*s,3,0,7);g.fill()}
  g.fillStyle='#fff';g.beginPath();g.arc(ox+P.x*s,oy+P.y*s,3.5,0,7);g.fill();g.strokeStyle=ME.color;g.lineWidth=1.5;g.stroke();
  g.strokeStyle='#fff';g.beginPath();g.moveTo(ox+P.x*s,oy+P.y*s);g.lineTo(ox+(P.x+Math.cos(P.a)*4)*s,oy+(P.y+Math.sin(P.a)*4)*s);g.stroke()}
