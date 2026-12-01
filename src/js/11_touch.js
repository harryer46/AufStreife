/* ===================== TOUCH-STEUERUNG (Handy) ===================== */
function touchWanted(){return SET.touch==null?matchMedia('(pointer:coarse)').matches:SET.touch}
function applyTouch(){const on=touchWanted();INPUT.touch=on;$('#touch').hidden=!on;document.body.classList.toggle('touchui',on)}
(function(){const T=$('#touch');const L={id:null,ox:0,oy:0},Rr={id:null,ox:0,oy:0};
  const knobL=$('#tjl'),knobR=$('#tjr');
  function setKnob(el,ox,oy,dx,dy){el.style.display='block';el.style.left=(ox-50)+'px';el.style.top=(oy-50)+'px';el.firstElementChild.style.transform=`translate(${dx}px,${dy}px)`}
  T.addEventListener('touchstart',e=>{for(const t of e.changedTouches){if(t.target.closest('.tb'))continue;
      if(t.clientX<innerWidth*.45&&L.id==null){L.id=t.identifier;L.ox=t.clientX;L.oy=t.clientY;setKnob(knobL,L.ox,L.oy,0,0)}
      else if(t.clientX>=innerWidth*.45&&Rr.id==null){Rr.id=t.identifier;INPUT.aimIdle=false;Rr.ox=t.clientX;Rr.oy=t.clientY;setKnob(knobR,Rr.ox,Rr.oy,0,0)}}e.preventDefault()},{passive:false});
  T.addEventListener('touchmove',e=>{for(const t of e.changedTouches){
      if(t.identifier===L.id){let dx=t.clientX-L.ox,dy=t.clientY-L.oy;const d=Math.hypot(dx,dy);if(d>45){dx*=45/d;dy*=45/d}INPUT.mx=dx/45;INPUT.my=dy/45;setKnob(knobL,L.ox,L.oy,dx,dy)}
      if(t.identifier===Rr.id){let dx=t.clientX-Rr.ox,dy=t.clientY-Rr.oy;const d=Math.hypot(dx,dy);if(d>8)INPUT.aim=Math.atan2(dy,dx);if(d>45){dx*=45/d;dy*=45/d}INPUT.fire=d>32;setKnob(knobR,Rr.ox,Rr.oy,dx,dy)}}e.preventDefault()},{passive:false});
  const end=e=>{for(const t of e.changedTouches){if(t.identifier===L.id){L.id=null;INPUT.mx=INPUT.my=0;knobL.style.display='none'}if(t.identifier===Rr.id){Rr.id=null;INPUT.fire=false;INPUT.aimIdle=true;knobR.style.display='none'}}};
  T.addEventListener('touchend',end);T.addEventListener('touchcancel',end);
  const btn=(id,down,up)=>{const b=$(id);b.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();b.classList.add('on');down&&down()},{passive:false});
    b.addEventListener('touchend',e=>{e.preventDefault();b.classList.remove('on');up&&up()});b.addEventListener('touchcancel',()=>{b.classList.remove('on');up&&up()})};
  btn('#tbE',()=>INPUT.act=true,()=>INPUT.act=false);btn('#tbF',()=>{if(myCar())toggleSiren();else yell()});btn('#tbR',reload);btn('#tbQ',kickDoor);btn('#tbG',throwFlash);
  btn('#tbW',()=>{const L=P.slots.filter(Boolean);const i=L.indexOf(P.w);switchW(L[(i+1)%L.length])});
})();
