/* ===================== ZUSTAND ===================== */
const SAVE_KEY='polsim-v1';
const SET={vol:.6,tts:true,yellTts:true,touch:null};
let ME=null; // Profil {name,color,load}
const WEAP={
  pistol:{n:'P30 Pistole',dmg:34,rof:.22,mag:15,spare:60,spr:.035,rng:26,rel:1.4,auto:false,pel:1},
  mp5:{n:'MP5',dmg:24,rof:.085,mag:30,spare:120,spr:.05,rng:30,rel:2.2,auto:true,pel:1},
  shot:{n:'Mehrzweckgewehr',dmg:15,rof:.75,mag:6,spare:30,spr:.16,rng:14,rel:2.6,auto:false,pel:8},
  taser:{n:'Taser',dmg:0,rof:.6,mag:1,spare:5,spr:.02,rng:6.5,rel:1.6,auto:false,pel:1},
  talk:{n:'Sprechen',tool:'talk'},fist:{n:'Fäuste',melee:1,dmg:7,rng:.75,rof:.45,stun:.22},baton:{n:'Schlagstock',melee:1,dmg:14,rng:.95,rof:.6,stun:.45},cuffs:{n:'Handschellen',tool:'cuffs'}
};
const VESTS={light:{n:'Leichte Weste',arm:30,spd:1},heavy:{n:'Schwere Schutzweste',arm:70,spd:.86}};
const PRIMS={mp5:'MP5',shot:'Mehrzweckgewehr',none:'keine'};
function defaultLoad(){return{prim:'mp5',vest:'light',flash:2,taser:true}}
// lokaler Polizist
const P={x:0,y:0,a:0,vx:0,vy:0,stam:1,sneak:false,hp:100,arm:30,st:'ok',w:'pistol',slots:[],ammo:{},flash:2,car:null,cool:0,relT:0,downT:0,yellT:0,kickT:0,act:null,spdMul:1,flashT:0,hurtT:0,bubble:null};
const PEERS=new Map(); // andere Spieler
const CARS=new Map(),NPCS=new Map();
const DECALS=[],FX=[];
let M=null; // Schicht-/Einsatzstatus (vom Host)
let MYID='me',MYJT=Date.now();
const CAM={x:0,y:0,z:34,shake:0,zm:1};
const RADIO=[]; // Funkprotokoll
let LASTRADIO=0;
function load(){try{const s=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(s){ME={name:cleanName(s.name),color:validColor(s.color),load:Object.assign(defaultLoad(),s.load||{})};Object.assign(SET,s.set||{})}}catch(e){}}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({name:ME&&ME.name,color:ME&&ME.color,load:ME&&ME.load,set:SET}))}catch(e){}}
// Zahlentasten: 1 Sprechen · 2 Fäuste · 3 Schlagstock · 4 Handschellen · 5 Taser · 6 Pistole · 7 Langwaffe
function equip(){const L=ME.load;P.slots=['talk','fist','baton','cuffs',L.taser?'taser':null,'pistol',L.prim!=='none'?L.prim:null];
  P.ammo={};for(const w of P.slots)if(w)P.ammo[w]=WEAP[w].mag?[WEAP[w].mag,WEAP[w].spare]:[1,0];P.w='talk';P.flash=L.flash;const v=VESTS[L.vest]||VESTS.light;P.arm=v.arm;P.spdMul=v.spd;P.hp=100;P.st='ok'}
// Polizeiwagen (feste IDs), Fahrzeuge allgemein
function mkCar(id,k,x,y,a,col){const c={id,k,x,y,a,v:0,sir:false,hp:100,col:col||'#ddd',tx:x,ty:y,ta:a,lastT:0,steer:0};CARS.set(id,c);return c}
function initPoliceCars(){STATIONS.forEach((st,si)=>st.cars.forEach((s,k)=>mkCar('p'+si+'_'+k,'pol',s.x,s.y,s.a)))}
function carOccupants(id){const o=[];if(P.car&&P.car.id===id)o[P.car.seat]=MYID;for(const p of PEERS.values())if(p.car&&p.car.id===id&&p.st!=='gone')o[p.car.seat]=p.id;return o}
function myCar(){return P.car?CARS.get(P.car.id):null}
function amDriver(){return P.car&&P.car.seat===0}
