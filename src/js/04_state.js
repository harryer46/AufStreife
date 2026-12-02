/* ===================== ZUSTAND ===================== */
const SAVE_KEY='polsim-v1';
const SET={vol:.6,tts:true,yellTts:true,touch:null};
let ME=null; // Profil {name,color,load}
const WEAP={
  pistol:{n:'P30 Pistole',dmg:34,rof:.22,mag:15,spare:60,spr:.035,rng:26,rel:1.4,auto:false,pel:1},
  mp5:{n:'MP5',dmg:24,rof:.085,mag:30,spare:120,spr:.05,rng:30,rel:2.2,auto:true,pel:1},
  shot:{n:'Mehrzweckgewehr',dmg:15,rof:.75,mag:6,spare:30,spr:.16,rng:14,rel:2.6,auto:false,pel:8},
  mp7:{n:'MP7',dmg:21,rof:.07,mag:40,spare:160,spr:.045,rng:30,rel:2,auto:true,pel:1},
  g28:{n:'G28 Präzisionsgewehr',dmg:70,rof:.5,mag:10,spare:50,spr:.006,rng:60,rel:2.8,auto:false,pel:1},
  glock:{n:'Glock 17',dmg:32,rof:.18,mag:17,spare:68,spr:.038,rng:25,rel:1.3,auto:false,pel:1},
  g36:{n:'G36 Sturmgewehr',dmg:32,rof:.1,mag:30,spare:150,spr:.028,rng:40,rel:2.4,auto:true,pel:1},
  taser:{n:'Taser',dmg:0,rof:.6,mag:1,spare:5,spr:.02,rng:6.5,rel:1.6,auto:false,pel:1},
  talk:{n:'Sprechen',tool:'talk'},fist:{n:'Fäuste',melee:1,dmg:7,rng:.75,rof:.45,stun:.22},baton:{n:'Schlagstock',melee:1,dmg:14,rng:.95,rof:.6,stun:.45},cuffs:{n:'Handschellen',tool:'cuffs'}
};
const VESTS={none:{n:'Keine',arm:0,spd:1.04},light:{n:'Unterziehschutzweste (SK1)',arm:30,spd:1},ueber:{n:'Überziehschutzweste (SK1+)',arm:45,spd:.97},heavy:{n:'Ballistische Schutzweste (SK4)',arm:70,spd:.88},
  plate:{n:'Plattenträger SK4',arm:90,spd:.93,sek:1},sek:{n:'SEK-Vollschutz',arm:115,spd:.86,sek:1}};
const HELMS={none:{n:'Kein Helm',arm:0,spd:1},helm:{n:'Ballistischer Helm',arm:15,spd:.99},sekhelm:{n:'SEK-Helm mit Visier',arm:25,spd:.98,sek:1}};
const SECS={pistol:'P30',glock:'Glock 17'};
const PRIM_SEK={g36:1,g28:1};
const PRIMS={g36:'G36',g28:'G28',mp7:'MP7',mp5:'MP5',shot:'Mehrzweckgewehr',none:'keine'};
function defaultLoad(){return{prim:'mp5',sec:'pistol',vest:'light',helm:'none',flash:2,taser:true,unit:'streife'}}
function isSek(){return ME&&ME.load&&ME.load.unit==='sek'}
function unitOf(id){if(id===MYID)return ME.load.unit||'streife';const p=PEERS.get(id);return p&&p.ld&&p.ld[4]==='sek'?'sek':'streife'}
function sekPlayers(){return copList().filter(c=>unitOf(c.id)==='sek').length}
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
function equip(){const L=ME.load;if(!PRIMS[L.prim])L.prim='mp5';if(!VESTS[L.vest])L.vest='light';if(!HELMS[L.helm])L.helm='none';if(!SECS[L.sec])L.sec='pistol';
  if(L.unit!=='sek'){if(PRIM_SEK[L.prim])L.prim='mp5';if(VESTS[L.vest].sek)L.vest='heavy';if(HELMS[L.helm].sek)L.helm='helm';L.flash=Math.min(L.flash,3)}P.slots=['talk','fist','baton','cuffs',L.taser?'taser':null,L.sec||'pistol',L.prim!=='none'?L.prim:null];
  P.ammo={};for(const w of P.slots)if(w)P.ammo[w]=WEAP[w].mag?[WEAP[w].mag,WEAP[w].spare]:[1,0];P.w='talk';P.flash=L.flash;const v=VESTS[L.vest]||VESTS.light,hm=HELMS[L.helm]||HELMS.none;P.arm=v.arm+hm.arm;P.armMax=Math.max(1,P.arm);P.spdMul=v.spd*hm.spd;P.hp=100;P.st='ok'}
// Polizeiwagen (feste IDs), Fahrzeuge allgemein
function mkCar(id,k,x,y,a,col){const c={id,k,x,y,a,v:0,sir:false,hp:100,col:col||'#ddd',tx:x,ty:y,ta:a,lastT:0,steer:0};CARS.set(id,c);return c}
function initPoliceCars(){STATIONS.forEach((st,si)=>st.cars.forEach((s,k)=>{const c=mkCar('p'+si+'_'+k,'pol',s.x,s.y,s.a);if(st.sek)c.sekv=1}))}
function carOccupants(id){const o=[];if(P.car&&P.car.id===id)o[P.car.seat]=MYID;for(const p of PEERS.values())if(p.car&&p.car.id===id&&p.st!=='gone')o[p.car.seat]=p.id;return o}
function myCar(){return P.car?CARS.get(P.car.id):null}
function amDriver(){return P.car&&P.car.seat===0}
