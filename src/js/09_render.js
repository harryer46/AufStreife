/* ===================== GRAFIK ===================== */
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const fogC=document.createElement('canvas'),fctx=fogC.getContext('2d');
let VW=0,VH=0,DPR=1;
function resize(){DPR=Math.min(2,devicePixelRatio||1);VW=innerWidth;VH=innerHeight;cv.width=VW*DPR;cv.height=VH*DPR;cv.style.width=VW+'px';cv.style.height=VH+'px';fogC.width=Math.ceil(VW/2);fogC.height=Math.ceil(VH/2)}
addEventListener('resize',resize);resize();
// Karte in Kacheln (Chunks) zeichnen und zwischenspeichern – die Stadt ist zu groß für ein Bild
const TP=12,CH=64;const CHUNKS=new Map();let CHUNK_T=0;
const KCOL={station:'#9aa3b5',gas:'#c9b48a',bank:'#d8d4cc',bar:'#8a5a3a',kiosk:'#c9b48a',shop:'#c9c4b2',store:'#c4b49a',cafe:'#a8764e',house:'#b08a62',apart:'#a7a299',office:'#9fa6ad',school:'#b5a88a',church:'#bdb3a0',hospital:'#c9d1d6',hotel:'#b9a58c'};
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;r=clamp(r*f|0,0,255);g=clamp(g*f|0,0,255);b=clamp(b*f|0,0,255);return'#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1)}
function renderChunk(cx,cy){const cvs=document.createElement('canvas');cvs.width=cvs.height=CH*TP;const c=cvs.getContext('2d');const x0=cx*CH,y0=cy*CH;
  for(let y=y0;y<y0+CH;y++)for(let x=x0;x<x0+CH;x++){if(!inMap(x,y)){c.fillStyle='#14161c';c.fillRect((x-x0)*TP,(y-y0)*TP,TP,TP);continue}
    const i=ti(x,y),t=TILE[i],X=(x-x0)*TP,Y=(y-y0)*TP;const h=((x*73856093)^(y*19349663))>>>0;
    if(t===T.GRASS||t===T.TREE||t===T.BUSH){c.fillStyle=(h%5)?'#4a7a3a':'#467536';c.fillRect(X,Y,TP,TP);c.fillStyle=(h&8)?'#5a8c45':'#3f6b31';c.fillRect(X+(h%10),Y+((h>>4)%10),2,2)}
    else if(t===T.ROAD){c.fillStyle=(h%7)?'#3b3e45':'#3f4249';c.fillRect(X,Y,TP,TP)}
    else if(t===T.WALK){c.fillStyle='#9a9ca3';c.fillRect(X,Y,TP,TP);c.fillStyle='#8a8c93';c.fillRect(X,Y,TP,1);c.fillRect(X,Y,1,TP)}
    else if(t===T.HOF){c.fillStyle=(h%9)?'#7d7a72':'#77746c';c.fillRect(X,Y,TP,TP)}
    else if(t===T.PARK){c.fillStyle='#4a4d55';c.fillRect(X,Y,TP,TP);if(x%3===0){c.fillStyle='#bdbdbd';c.fillRect(X,Y,1,TP)}}
    else if(t===T.WATER){c.fillStyle=(h%6)?'#2f6fb0':'#3a7cc0';c.fillRect(X,Y,TP,TP)}
    else if(t===T.RAIL){c.fillStyle='#6b5d50';c.fillRect(X,Y,TP,TP);c.fillStyle='#4a3f35';c.fillRect(X,Y+2,TP,2);c.fillRect(X,Y+8,TP,2)}
    else if(t===T.FLOOR||t===T.DOOR||t===T.FURN||t===T.COUNTER||t===T.BOARD){const b=BLDS[BLD[i]];const col=(b&&KCOL[b.kind])||'#a7a299';c.fillStyle=((x+y)&1)?col:shade(col,.94);c.fillRect(X,Y,TP,TP)}
    else if(t===T.WALL||t===T.WIN){const b=BLDS[BLD[i]];c.fillStyle=b&&b.kind==='solid'?'#3a3530':'#23262f';c.fillRect(X,Y,TP,TP);if(b&&b.kind==='solid'&&(h%4)===0){c.fillStyle='#433d37';c.fillRect(X+2,Y+2,TP-4,TP-4)}}
    else if(t===T.FENCE){c.fillStyle='#4a4d55';c.fillRect(X,Y,TP,TP)}
    if(t===T.WIN){c.fillStyle='#8fd3ff';const hz=tget(x-1,y)===T.WALL||tget(x+1,y)===T.WALL||tget(x-1,y)===T.WIN||tget(x+1,y)===T.WIN;if(hz)c.fillRect(X+1,Y+4,TP-2,4);else c.fillRect(X+4,Y+1,4,TP-2)}
    if(t===T.TREE){c.fillStyle='#2f5a26';c.beginPath();c.arc(X+6,Y+6,7,0,7);c.fill();c.fillStyle='#3d7232';c.beginPath();c.arc(X+4,Y+4,4,0,7);c.fill()}
    if(t===T.BUSH){c.fillStyle='#3a6a2e';c.beginPath();c.arc(X+6,Y+7,4,0,7);c.fill()}
    if(t===T.FURN){const b=BLDS[BLD[i]];const sh=b&&(b.kind==='shop'||b.kind==='kiosk'||b.kind==='store');c.fillStyle=sh?'#c7c2b5':'#6b4a2e';c.fillRect(X+2,Y+2,TP-4,TP-4);if(sh){c.fillStyle=['#e74c3c','#f1c40f','#3498db','#2ecc71'][(x+y)%4];c.fillRect(X+3,Y+3,6,2)}}
  }
  // Mittellinien auf zweispurigen Straßen
  c.strokeStyle='#d9d9d9';c.lineWidth=1.5;c.setLineDash([TP*1.2,TP*1.2]);
  for(const e of edgesNear(x0+CH/2,y0+CH/2,CH)){if(!e.car||e.ow||e.cls>3)continue;c.beginPath();e.pts.forEach((p,k)=>{const X=(p[0]-x0)*TP,Y=(p[1]-y0)*TP;k?c.lineTo(X,Y):c.moveTo(X,Y)});c.stroke()}
  c.setLineDash([]);return cvs}
function getChunk(cx,cy){const k=cx+','+cy;let ch=CHUNKS.get(k);if(!ch){ch={c:renderChunk(cx,cy)};CHUNKS.set(k,ch);if(CHUNKS.size>28){let old=null,ot=1e18;for(const[kk,v]of CHUNKS)if(v.t<ot){ot=v.t;old=kk}CHUNKS.delete(old)}}ch.t=++CHUNK_T;return ch.c}
let MINI=null;
function buildMini(){MINI=document.createElement('canvas');MINI.width=MW;MINI.height=MH;const c=MINI.getContext('2d');const img=c.createImageData(MW,MH);const C={};
  C[T.ROAD]=[70,74,82];C[T.WALK]=[125,127,133];C[T.PARK]=[80,84,92];C[T.WALL]=[38,40,48];C[T.WIN]=[38,40,48];C[T.HOF]=[105,102,96];C[T.WATER]=[47,111,176];C[T.RAIL]=[95,85,75];C[T.TREE]=[40,85,35];C[T.GRASS]=[70,112,56];C[T.BUSH]=[60,100,50];
  for(let i=0;i<MW*MH;i++){const t=TILE[i];const col=C[t]||[150,140,120];img.data[i*4]=col[0];img.data[i*4+1]=col[1];img.data[i*4+2]=col[2];img.data[i*4+3]=255}c.putImageData(img,0,0)}


function screenToWorld(sx,sy){return{x:CAM.x+(sx-VW/2)/CAM.z,y:CAM.y+(sy-VH/2)/CAM.z}}
function updateCam(dt){const minD=Math.min(VW,VH);const c=myCar();const want=c?minD/34:minD/22;CAM.z=lerp(CAM.z||want,want,Math.min(1,dt*2.5));
  let tx=P.x,ty=P.y;if(c){tx+=Math.cos(c.a)*c.v*.35;ty+=Math.sin(c.a)*c.v*.35}else if(!INPUT.touch&&MOUSE.in){const w=screenToWorld(MOUSE.x,MOUSE.y);tx+=clamp(w.x-P.x,-6,6)*.18;ty+=clamp(w.y-P.y,-6,6)*.18}
  CAM.x=lerp(CAM.x,tx,Math.min(1,dt*8));CAM.y=lerp(CAM.y,ty,Math.min(1,dt*8));CAM.shake=Math.max(0,CAM.shake-dt*1.5)}

let VISPOLY=[];
function computeVis(){const R=P.car?36:22;const N=300;const ox=P.x,oy=P.y;const pts=[];for(let i=0;i<N;i++){const a=i/N*Math.PI*2;const dx=Math.cos(a),dy=Math.sin(a);const r=raycast(ox,oy,dx,dy,R,opaqueAt);const d=r.hit?r.d+.12:r.d;pts.push(ox+dx*d,oy+dy*d)}VISPOLY=pts}
function canSee(x,y){if(dist(P.x,P.y,x,y)>(P.car?36:22))return false;return los(P.x,P.y,x,y)}

function W2S(x,y){return[(x-CAM.x)*CAM.z+VW/2,(y-CAM.y)*CAM.z+VH/2]}
function draw(){
  const z=CAM.z;ctx.setTransform(DPR,0,0,DPR,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#14161c';ctx.fillRect(0,0,VW,VH);
  const sh=CAM.shake>0?(Math.random()-.5)*CAM.shake*12:0,sh2=CAM.shake>0?(Math.random()-.5)*CAM.shake*12:0;
  const x0=CAM.x-VW/2/z,y0=CAM.y-VH/2/z;
  ctx.save();ctx.translate(sh,sh2);
  ctx.setTransform(DPR,0,0,DPR,sh*DPR,sh2*DPR);
  for(let cy=Math.floor(y0/CH);cy<=Math.floor((y0+VH/z)/CH);cy++)for(let cx=Math.floor(x0/CH);cx<=Math.floor((x0+VW/z)/CH);cx++){if(cx<0||cy<0||cx*CH>=MW||cy*CH>=MH)continue;
    ctx.drawImage(getChunk(cx,cy),Math.floor((cx*CH-x0)*z),Math.floor((cy*CH-y0)*z),Math.ceil(CH*z)+1,Math.ceil(CH*z)+1)}
  ctx.setTransform(DPR*z,0,0,DPR*z,(VW/2-CAM.x*z+sh)*DPR,(VH/2-CAM.y*z+sh2)*DPR);
  const inView=(x,y,m)=>x>x0-m&&y>y0-m&&x<x0+VW/z+m&&y<y0+VH/z+m;
  // Decals
  for(const d of DECALS){if(!inView(d.x,d.y,1))continue;if(d.k==='b'){ctx.fillStyle='#7a1010aa';ctx.beginPath();ctx.ellipse(d.x,d.y,d.r,d.r*.7,d.a,0,7);ctx.fill()}else if(d.k==='gun'){ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.a);ctx.fillStyle='#111';ctx.fillRect(-.15,-.05,.3,.1);ctx.restore()}}
  // Türen
  for(const d of DOORS){if(!inView(d.x,d.y,2))continue;const horiz=tget(d.x-1,d.y)===T.WALL||tget(d.x+1,d.y)===T.WALL||tget(d.x-1,d.y)===T.WIN||tget(d.x+1,d.y)===T.WIN;
    if(d.broken){ctx.fillStyle='#5a3a1e';ctx.save();ctx.translate(d.x+.5,d.y+.5);ctx.rotate(.5);ctx.fillRect(-.45,-.08,.9,.16);ctx.restore();continue}
    ctx.fillStyle=d.locked?'#7a2f1f':'#8a5a2b';
    if(!d.open){if(horiz)ctx.fillRect(d.x,d.y+.38,1,.24);else ctx.fillRect(d.x+.38,d.y,.24,1);ctx.fillStyle='#e0c060';if(horiz)ctx.fillRect(d.x+.78,d.y+.45,.08,.1);else ctx.fillRect(d.x+.45,d.y+.78,.1,.08)}
    else{if(horiz)ctx.fillRect(d.x,d.y-.0,.14,1);else ctx.fillRect(d.x,d.y,1,.14)}}
  // Waffenkammer & Dienstplan
  for(const o of OBJS){if(!inView(o.x,o.y,2))continue;if(o.k==='armory'){ctx.fillStyle='#4a3a2a';ctx.fillRect(o.x-1.2,o.y-.75,2.4,.5);ctx.fillStyle='#222';for(let k=0;k<4;k++)ctx.fillRect(o.x-1+k*.55,o.y-.68,.35,.12)}else{ctx.fillStyle='#8a6a40';ctx.fillRect(o.x-.7,o.y-.9,1.4,.6);ctx.fillStyle='#eee';ctx.fillRect(o.x-.55,o.y-.8,.4,.35);ctx.fillRect(o.x+.05,o.y-.8,.45,.4)}}
  // Einsatzmarker
  const op=objPos();if(op){const t=now()/400;ctx.strokeStyle=`rgba(255,80,80,${.5+.3*Math.sin(t)})`;ctx.lineWidth=.12;ctx.beginPath();ctx.arc(op.x,op.y,1.2+.25*Math.sin(t),0,7);ctx.stroke()}
  // Fahrzeuge
  for(const c of CARS.values())if(inView(c.x,c.y,3))drawCar(c);
  // NPCs (nur in Sicht)
  for(const n of NPCS.values()){if(n.st==='gone'||!inView(n.x,n.y,2))continue;n.vis=canSee(n.x,n.y);if(n.vis)n.seenT=now();if(!n.vis)continue;drawNpc(n)}
  // Mitspieler
  for(const p of PEERS.values()){if(!p.seen||p.car||!validPeer(p))continue;drawPerson(p.dx,p.dy,p.da,{cop:1,ring:p.color,st:p.st==='down'?'dead':'ok',wp:p.w,walk:p.walk})}
  if(!P.car)drawPerson(P.x,P.y,P.a,{cop:1,ring:ME.color,st:P.st==='down'?'dead':'ok',wp:P.w,me:1});
  // Effekte
  const tn=now();for(let i=FX.length-1;i>=0;i--){const f=FX[i];const k=(tn-f.t0)/f.dur;if(k>=1){FX.splice(i,1);continue}drawFx(f,k)}
  ctx.restore();
  // Nebel (Sichtlinie)
  drawFog(x0,y0,z);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  drawLabels(op);
  // Bildschirmeffekte
  if(P.hurtT>0){ctx.fillStyle=`rgba(200,0,0,${P.hurtT*.5})`;ctx.fillRect(0,0,VW,VH)}
  if(P.hp<35&&P.st==='ok'){const g=ctx.createRadialGradient(VW/2,VH/2,Math.min(VW,VH)*.3,VW/2,VH/2,Math.max(VW,VH)*.7);g.addColorStop(0,'rgba(120,0,0,0)');g.addColorStop(1,`rgba(140,0,0,${.35+.1*Math.sin(tn/300)})`);ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH)}
  if(P.flashT>0){ctx.fillStyle=`rgba(255,255,255,${clamp(P.flashT/1.5,0,1)})`;ctx.fillRect(0,0,VW,VH)}
  if(P.st==='down'){ctx.fillStyle='rgba(40,0,0,.45)';ctx.fillRect(0,0,VW,VH)}
}
function drawFog(x0,y0,z){const fw=fogC.width,fh=fogC.height,s=fw/VW;fctx.setTransform(1,0,0,1,0,0);fctx.globalCompositeOperation='source-over';fctx.clearRect(0,0,fw,fh);fctx.fillStyle='rgba(6,8,14,.72)';fctx.fillRect(0,0,fw,fh);
  fctx.globalCompositeOperation='destination-out';fctx.beginPath();const V=VISPOLY;for(let i=0;i<V.length;i+=2){const sx=(V[i]-x0)*z*s,sy=(V[i+1]-y0)*z*s;if(i)fctx.lineTo(sx,sy);else fctx.moveTo(sx,sy)}fctx.closePath();
  const cx=(P.x-x0)*z*s,cy=(P.y-y0)*z*s,R=(P.car?36:22)*z*s;const g=fctx.createRadialGradient(cx,cy,R*.55,cx,cy,R);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');fctx.fillStyle=g;fctx.fill();
  fctx.globalCompositeOperation='source-over';ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(fogC,0,0,cv.width,cv.height);ctx.imageSmoothingEnabled=false}
function drawCar(c){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);const L=2.2,Wd=1.05;
  ctx.fillStyle='#0006';ctx.fillRect(-L/2+.08,-Wd/2+.1,L,Wd);
  ctx.fillStyle='#111';for(const[x,y]of[[.62,-.55],[.62,.43],[-.75,-.55],[-.75,.43]])ctx.fillRect(x,y,.38,.12);
  const pol=c.k==='pol';ctx.fillStyle=pol?'#e9ecef':c.col||'#888';ctx.fillRect(-L/2,-Wd/2,L,Wd);
  if(pol){ctx.fillStyle='#1d4fa8';ctx.fillRect(-L/2,-Wd/2,L,.16);ctx.fillRect(-L/2,Wd/2-.16,L,.16);ctx.fillStyle='#2a6be0';ctx.fillRect(-.2,-Wd/2,.7,.16);ctx.fillRect(-.2,Wd/2-.16,.7,.16)}
  ctx.fillStyle='#1b2433';ctx.fillRect(.35,-Wd/2+.12,.32,Wd-.24);ctx.fillRect(-.85,-Wd/2+.14,.22,Wd-.28);
  ctx.fillStyle=pol?'#d4d8dd':shade(c.col||'#888888',.85);ctx.fillRect(-.6,-Wd/2+.12,.93,Wd-.24);
  ctx.fillStyle='#fff6c0';ctx.fillRect(L/2-.08,-Wd/2+.08,.08,.2);ctx.fillRect(L/2-.08,Wd/2-.28,.08,.2);ctx.fillStyle='#b01010';ctx.fillRect(-L/2,-Wd/2+.08,.06,.2);ctx.fillRect(-L/2,Wd/2-.28,.06,.2);
  if(pol){const on=c.sir&&(Math.floor(now()/160)%2);ctx.fillStyle=c.sir?(on?'#3aa0ff':'#0a2a80'):'#3a4a6a';ctx.fillRect(-.25,-.36,.2,.34);ctx.fillStyle=c.sir?(!on?'#3aa0ff':'#0a2a80'):'#3a4a6a';ctx.fillRect(-.25,.02,.2,.34);
    if(c.sir){ctx.fillStyle=on?'rgba(60,140,255,.25)':'rgba(60,140,255,.08)';ctx.beginPath();ctx.arc(-.15,0,2.2,0,7);ctx.fill()}
    ctx.save();ctx.rotate(Math.PI/2);ctx.fillStyle='#1d4fa8';ctx.font='bold .2px monospace';ctx.textAlign='center';ctx.restore()}
  if(c.k==='sus'&&c.hp<60){ctx.fillStyle='rgba(60,60,60,.6)';ctx.beginPath();ctx.arc(.9+Math.random()*.2,Math.random()*.2-.1,.25,0,7);ctx.fill()}
  ctx.restore()}
function drawNpc(n){const cl=CLOTH[n.cl]||'#666',sk=SKINS[n.sk]||'#e0b090';drawPerson(n.x,n.y,n.a,{body:cl,skin:sk,st:n.st,wp:n.wp,k:n.k})}
function drawPerson(x,y,a,o){ctx.save();ctx.translate(x,y);const st=o.st;
  if(st==='dead'){ctx.rotate(a);ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(.05,.05,.5,.24,0,0,7);ctx.fill();ctx.fillStyle=o.cop?'#1e3a6e':o.body;ctx.beginPath();ctx.ellipse(0,0,.45,.2,0,0,7);ctx.fill();ctx.fillStyle=o.cop?'#14284d':o.skin;ctx.beginPath();ctx.arc(.45,0,.14,0,7);ctx.fill();
    if(o.ring){ctx.strokeStyle=o.ring;ctx.lineWidth=.05;ctx.beginPath();ctx.arc(0,0,.55,0,7);ctx.stroke()}ctx.restore();return}
  const kneel=st==='surr'||st==='cuffed'||st==='cower'||st==='hostage'||st==='secured';const s=kneel?.82:1;
  if(o.ring){ctx.strokeStyle=o.ring;ctx.lineWidth=.05;ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(0,0,.42,0,7);ctx.stroke();ctx.globalAlpha=1}
  ctx.fillStyle='#0004';ctx.beginPath();ctx.ellipse(.05,.06,.34*s,.3*s,0,0,7);ctx.fill();
  ctx.rotate(a);
  // Waffe
  if(!kneel&&st!=='stun'&&o.wp&&o.wp!=='none'){ctx.fillStyle='#111';const len=o.wp==='mp5'||o.wp==='rifle'?.55:o.wp==='shot'?.6:o.wp==='knife'?.25:.35;ctx.fillRect(.15,.04,len,.08);if(o.wp==='taser'){ctx.fillStyle='#f1c40f';ctx.fillRect(.15,.04,.25,.08)}if(o.wp==='knife'){ctx.fillStyle='#ccc';ctx.fillRect(.3,.05,.18,.05)}
    ctx.fillStyle=o.cop?'#1e3a6e':o.body;ctx.beginPath();ctx.arc(.2,.1,.08,0,7);ctx.fill()}
  // Körper
  ctx.fillStyle=o.cop?'#22407a':o.body;ctx.beginPath();ctx.ellipse(0,0,.2*s,.32*s,0,0,7);ctx.fill();
  if(o.cop){ctx.fillStyle='#2b3345';ctx.beginPath();ctx.ellipse(-.02,0,.15,.26,0,0,7);ctx.fill();ctx.fillStyle='#d8dde6';ctx.fillRect(-.12,-.07,.04,.14)}
  // Hände hoch / Handschellen
  if(st==='surr'||st==='cower'){ctx.fillStyle=o.skin||'#e0b090';ctx.beginPath();ctx.arc(.05,-.24,.07,0,7);ctx.arc(.05,.24,.07,0,7);ctx.fill()}
  if(st==='cuffed'||st==='hostage'||st==='secured'){ctx.fillStyle=st==='cuffed'?'#c0c6d0':'#d9b36a';ctx.fillRect(-.24,-.06,.08,.12)}
  // Kopf
  ctx.fillStyle=o.cop?'#14284d':o.skin;ctx.beginPath();ctx.arc(.02,0,.15*s,0,7);ctx.fill();
  if(o.cop){ctx.fillStyle='#e8c33a';ctx.fillRect(.12,-.05,.04,.1)}else{ctx.fillStyle='#2a1d14aa';ctx.beginPath();ctx.arc(-.03,0,.12*s,Math.PI/2,Math.PI*1.5);ctx.fill()}
  ctx.restore();
  if(st==='stun'){ctx.fillStyle='#ffe066';const t=now()/150;for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(x+Math.cos(t+k*2.1)*.3,y-.45+Math.sin(t+k*2.1)*.08,.05,0,7);ctx.fill()}}
}
function drawFx(f,k){
  if(f.k==='tr'){ctx.strokeStyle=`rgba(255,230,150,${1-k})`;ctx.lineWidth=.05;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x2,f.y2);ctx.stroke()}
  else if(f.k==='taser'){ctx.strokeStyle=`rgba(120,200,255,${1-k})`;ctx.lineWidth=.03;ctx.beginPath();ctx.moveTo(f.x,f.y);const n=6;for(let i=1;i<=n;i++){const t=i/n;ctx.lineTo(lerp(f.x,f.x2,t)+(i<n?(Math.random()-.5)*.15:0),lerp(f.y,f.y2,t)+(i<n?(Math.random()-.5)*.15:0))}ctx.stroke()}
  else if(f.k==='muz'){ctx.fillStyle=`rgba(255,220,120,${1-k})`;ctx.beginPath();ctx.arc(f.x,f.y,.18,0,7);ctx.fill()}
  else if(f.k==='spark'){ctx.fillStyle=`rgba(255,240,180,${1-k})`;for(let i=0;i<3;i++){ctx.fillRect(f.x+(Math.random()-.5)*.3,f.y+(Math.random()-.5)*.3,.06,.06)}}
  else if(f.k==='gren'){const x=lerp(f.x,f.x2,k),y=lerp(f.y,f.y2,k)-Math.sin(k*Math.PI)*.8;ctx.fillStyle='#2d3a2d';ctx.beginPath();ctx.arc(x,y,.1+Math.sin(k*Math.PI)*.05,0,7);ctx.fill()}
  else if(f.k==='flash'){ctx.fillStyle=`rgba(255,255,240,${(1-k)*.8})`;ctx.beginPath();ctx.arc(f.x,f.y,1+k*5,0,7);ctx.fill()}}
function drawLabels(op){ctx.textAlign='center';ctx.font='15px VT323, monospace';const z=CAM.z;
  // Gebäudenamen in Sicht
  for(const b of NAMED){if(Math.abs(b.entry.x-CAM.x)*z>VW/2+80||Math.abs(b.entry.y-CAM.y)*z>VH/2+30)continue;const[sx,sy]=W2S(b.entry.x,b.entry.y-(b.kind==='station'?0:.2));if(sx<-80||sy<-20||sx>VW+80||sy>VH+20)continue;ctx.fillStyle='#000a';const t=b.name;const w=ctx.measureText(t).width+8;ctx.fillRect(sx-w/2,sy-z*.9-13,w,15);ctx.fillStyle=b.kind==='station'?'#7fb4ff':'#e9e6dc';ctx.fillText(t,sx,sy-z*.9-2)}
  const lab=(x,y,t,col,off)=>{const[sx,sy]=W2S(x,y);ctx.font='16px VT323, monospace';const w=ctx.measureText(t).width+6;ctx.fillStyle='#000b';ctx.fillRect(sx-w/2,sy-z*(off||.75)-14,w,16);ctx.fillStyle=col;ctx.fillText(t,sx,sy-z*(off||.75)-1)};
  for(const p of PEERS.values()){if(!p.seen||!validPeer(p))continue;if(p.car)continue;lab(p.dx,p.dy,(p.id===hostId()?'★ ':'')+p.name+(p.st==='down'?' ✚':''),p.color);if(p.bubble&&p.bubble.until>now())lab(p.dx,p.dy,'„'+p.bubble.t+'“','#fff',1.35)}
  if(P.bubble&&P.bubble.until>now()&&!P.car)lab(P.x,P.y,'„'+P.bubble.t+'“','#fff',1.35);
  for(const c of CARS.values()){if(c.k!=='pol')continue;const occ=carOccupants(c.id).filter(Boolean);if(!occ.length)continue;const names=occ.map(id=>id===MYID?ME.name:(PEERS.get(id)||{}).name||'?');lab(c.x,c.y,names.join(', '),'#9cc8ff',1.1)}
  for(const n of NPCS.values()){if(!n.vis)continue;let t=null,col='#fff';if(n.st==='surr'){t='ergibt sich';col='#ffe066'}else if(n.st==='cuffed'){t='festgenommen';col='#7fdc8a'}else if(n.st==='hostage'){t='Geisel';col='#ffb36b'}else if(n.st==='free'){t='befreit';col='#7fdc8a'}else if(n.st==='secured'){t='gesichert';col='#7fdc8a'}else if(n.st==='fight'&&n.k==='sus'){t='!';col='#ff5252'}else if(n.st==='cower'&&n.k==='civ'){t='Zivilist';col='#ccc'}
    if(n.k==='sus'&&n.id[0]==='a'&&!['cuffed','dead'].includes(n.st)){t=(ROLE_LABEL[n.r]||'Verdächtig')+(n.st==='surr'?' – ergibt sich':'');col='#ffcb3d'}
    if(t&&(isMis(n)||n.id[0]==='a'))lab(n.x,n.y,t,col,.7)}
  // Pfeil zum Einsatzort
  if(op){const[sx,sy]=W2S(op.x,op.y);const m=40;if(sx<m||sy<m||sx>VW-m||sy>VH-m){const a=Math.atan2(sy-VH/2,sx-VW/2);const r=Math.min(VW,VH)/2-50;const ax=VW/2+Math.cos(a)*r,ay=VH/2+Math.sin(a)*r;
    ctx.save();ctx.translate(ax,ay);ctx.rotate(a);ctx.fillStyle='#ff5252';ctx.beginPath();ctx.moveTo(16,0);ctx.lineTo(-8,-10);ctx.lineTo(-8,10);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle='#fff';ctx.font='16px VT323, monospace';ctx.fillText(Math.round(dist(P.x,P.y,op.x,op.y)*2)+' m',ax-Math.cos(a)*26,ay-Math.sin(a)*26+5)}}
}
function drawMini(c2,W,H,big){const g=c2.getContext('2d');g.imageSmoothingEnabled=false;g.clearRect(0,0,W,H);let s,ox,oy;
  if(big){s=Math.min(W/MW,H/MH);ox=(W-MW*s)/2;oy=(H-MH*s)/2}else{s=2.2;ox=W/2-P.x*s;oy=H/2-P.y*s}
  if(big)g.drawImage(MINI,ox,oy,MW*s,MH*s);else{const sw=W/s,sh=H/s,sx=P.x-sw/2,sy=P.y-sh/2;g.fillStyle='#14161c';g.fillRect(0,0,W,H);g.drawImage(MINI,sx,sy,sw,sh,0,0,W,H)}
  for(const st of STATIONS){g.fillStyle=st===curStation()?'#3a7bff':'#7fa8ff';g.fillRect(ox+st.entry.x*s-4,oy+st.entry.y*s-4,8,8);if(big){g.fillStyle='#fff';g.font='12px VT323, monospace';g.fillText(st.short,ox+st.entry.x*s+6,oy+st.entry.y*s+4)}}
  if(big){g.fillStyle='#ffffffaa';g.font='12px VT323, monospace';g.fillText('© OpenStreetMap-Mitwirkende',6,H-6)}
  for(const c of CARS.values()){if(c.k==='pol'){g.fillStyle='#8fb8ff';g.fillRect(ox+c.x*s-2,oy+c.y*s-2,4,4)}else if(c.k==='sus'&&c.flee){g.fillStyle='#ff3b3b';g.fillRect(ox+c.x*s-3,oy+c.y*s-3,6,6)}}
  for(const v of incList()){g.fillStyle='#ffcb3d';g.fillRect(ox+v.x*s-3,oy+v.y*s-3,6,6)}
  if(big){g.fillStyle='#ffffff55';for(const n of NPCS.values()){if(n.k==='amb')g.fillRect(ox+n.x*s,oy+n.y*s,1.5,1.5)}}
  const op=objPos();if(op){const t=now()/300;g.strokeStyle='#ff4040';g.lineWidth=2;g.beginPath();g.arc(ox+op.x*s,oy+op.y*s,5+2*Math.sin(t),0,7);g.stroke()}
  for(const p of PEERS.values()){if(!p.seen||!validPeer(p))continue;g.fillStyle=p.color;g.beginPath();g.arc(ox+p.dx*s,oy+p.dy*s,3,0,7);g.fill()}
  g.fillStyle='#fff';g.beginPath();g.arc(ox+P.x*s,oy+P.y*s,3.5,0,7);g.fill();g.strokeStyle=ME.color;g.lineWidth=1.5;g.stroke();
  g.strokeStyle='#fff';g.beginPath();g.moveTo(ox+P.x*s,oy+P.y*s);g.lineTo(ox+(P.x+Math.cos(P.a)*4)*s,oy+(P.y+Math.sin(P.a)*4)*s);g.stroke()}
