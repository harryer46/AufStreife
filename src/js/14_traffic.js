/* ===================== AMPELN & ZEBRASTREIFEN ===================== */
// Ampeln an Kreuzungen mit Haupt-/Nebenstraßen (≥3 Fahrbahnen), zwei Phasengruppen (Achsen). Zeit vom Host abgeglichen.
const SIGS=new Map();   // Knoten → {ref, off, stopR, x, y}
const ZEBRAS=[];        // {x,y,a,hw,e,dir,node}
let HOST_DT=0;          // Uhrabweichung zum Host (ms)
const SIG_CYCLE=30;
function initTraffic(){
  for(let i=0;i<RN.length;i++){const es=RADJ[i].map(k=>RE[k]).filter(e=>e.car);if(es.length<3)continue;
    const stopR=Math.max(...es.map(e=>e.hw))+1.1;const h=hash32('n'+i);
    if(es.some(e=>e.cls<=2)){const e0=es[0];const ref=e0.a===i?edgeStartDir(e0,1):edgeEndDir(e0,1);SIGS.set(i,{ref,off:h%SIG_CYCLE,stopR,x:RN[i].x,y:RN[i].y,es})}
    else if(h%100<40){for(const e of es){if(e.cls<2||e.cls>4||e.len<stopR+4)continue;const dir=e.b===i?1:-1;const wps=edgeWps(e,dir,0);
        // Punkt auf der Kante im Abstand stopR+0,6 vor dem Knoten
        let need=stopR+.6,k=wps.length-1;let px=wps[k][0],py=wps[k][1],a=edgeEndDir(e,dir);
        while(k>0){const sx=wps[k-1][0],sy=wps[k-1][1];const L=Math.hypot(px-sx,py-sy);if(L>=need){px=px+(sx-px)*need/L;py=py+(sy-py)*need/L;a=Math.atan2(py-sy,px-sx);break}need-=L;px=sx;py=sy;k--}
        ZEBRAS.push({x:px,y:py,a,hw:e.hw,e:e.i,dir,node:i})}}}
  plog('[verkehr] Ampeln',SIGS.size,'Zebrastreifen',ZEBRAS.length)}
function sigTime(){return((Date.now()+HOST_DT)/1000)}
// Zustand für eine Fahrtrichtung th an Knoten: 'g' grün, 'y' gelb, 'r' rot
function sigState(node,th){const S=SIGS.get(node);if(!S)return'g';const grp=Math.abs(Math.sin(th-S.ref))<.7071?0:1;const t=(sigTime()+S.off)%SIG_CYCLE;
  if(grp===0)return t<12?'g':t<14?'y':'r';return t>=15&&t<27?'g':t>=27&&t<29?'y':'r'}
function zebraBusy(z){for(const n of NPCS.values()){if(Math.abs(n.x-z.x)>z.hw+2||Math.abs(n.y-z.y)>z.hw+2)continue;if(n.st==='dead')continue;const dx=n.x-z.x,dy=n.y-z.y;const along=dx*Math.cos(z.a)+dy*Math.sin(z.a),across=-dx*Math.sin(z.a)+dy*Math.cos(z.a);if(Math.abs(along)<1.4&&Math.abs(across)<z.hw+1.2)return true}
  for(const c of copList()){if(c.car)continue;const dx=c.x-z.x,dy=c.y-z.y;const along=dx*Math.cos(z.a)+dy*Math.sin(z.a),across=-dx*Math.sin(z.a)+dy*Math.cos(z.a);if(Math.abs(along)<1.4&&Math.abs(across)<z.hw+1.2)return true}return false}
// Höchstgeschwindigkeit wegen Ampel/Zebrastreifen auf der aktuellen Kante
function trafficLimit(c,E2,dEnd){let lim=1e9;if(c.sir||(c.k==='sus'&&c.flee))return lim;const node=edgeEnd(E2,c.dir);
  const S=SIGS.get(node);if(S){const dStop=dEnd-S.stopR;if(dStop>-.5){const st=sigState(node,edgeEndDir(E2,c.dir));
      if(st==='r'||(st==='y'&&dStop>c.v*c.v/(2*3)+.5))lim=Math.sqrt(2*3*Math.max(0,dStop-.3))}}
  for(const z of ZEBRAS){if(z.e!==E2.i||z.dir!==c.dir)continue;const fx=Math.cos(c.a),fy=Math.sin(c.a);const ahead=(z.x-c.x)*fx+(z.y-c.y)*fy;if(ahead<-.5||ahead>14)continue;if(zebraBusy(z))lim=Math.min(lim,Math.sqrt(2*3*Math.max(0,ahead-1.6)))}
  return lim}
// Fußgänger: an Ampelkreuzungen nur bei Grün in Gehrichtung queren
function pedMayCross(n,node,tx,ty){if(!SIGS.has(node))return true;return sigState(node,Math.atan2(ty-n.y,tx-n.x))==='g'}
function drawSignals(inView){const t=sigTime();for(const[node,S]of SIGS){if(!inView(S.x,S.y,S.stopR+3))continue;
    for(const e of S.es){const dir=e.b===node?1:-1;const th=edgeEndDir(e,dir);const st=sigState(node,th);const fx=Math.cos(th),fy=Math.sin(th);
      const x=S.x-fx*S.stopR+(-fy)*(e.hw+.45),y=S.y-fy*S.stopR+fx*(e.hw+.45);
      ctx.fillStyle='#111';ctx.fillRect(x-.18,y-.18,.36,.36);ctx.fillStyle=st==='g'?'#2ee86b':st==='y'?'#ffcc33':'#ff3b3b';ctx.beginPath();ctx.arc(x,y,.13,0,7);ctx.fill();
      // Haltelinie
      ctx.strokeStyle='#e8e8e8';ctx.lineWidth=.12;ctx.beginPath();const lx=S.x-fx*S.stopR,ly=S.y-fy*S.stopR;const off=e.ow?e.hw:e.hw;ctx.moveTo(lx-fy*0,ly+fx*0);ctx.lineTo(lx-fy*off,ly+fx*off);ctx.stroke()}}}
function drawZebrasChunk(c,x0,y0){c.fillStyle='#e6e6e6';for(const z of ZEBRAS){if(z.x<x0-6||z.y<y0-6||z.x>x0+CHU+6||z.y>y0+CHU+6)continue;const ca=Math.cos(z.a),sa=Math.sin(z.a);
  for(let s=-z.hw+.15;s<=z.hw-.15;s+=.45){const cx=z.x-sa*s,cy=z.y+ca*s;c.save();c.translate(cx,cy);c.rotate(z.a);c.fillRect(-.6,-.12,1.2,.24);c.restore()}}}
