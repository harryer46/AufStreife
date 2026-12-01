/* =====================================================================
   MULTIPLAYER NETWORK CONFIG  —  wie bei Pocket Peasants
   TURN = Ausweich-Relay für Spieler, die sich nicht direkt verbinden können.
   Option A: Cloudflare-Worker (gleicher wie Pocket Peasants)  ·  Option B: statische Server (Metered)
   ===================================================================== */
const TURN_CONFIG = {
  apiUrl: 'https://pp-turn.harald-dieterichs21.workers.dev/',
  servers: [{
    urls: [
      'stun:stun.relay.metered.ca:80',
      'turn:standard.relay.metered.ca:80',
      'turn:standard.relay.metered.ca:80?transport=tcp',
      'turn:standard.relay.metered.ca:443',
      'turns:standard.relay.metered.ca:443?transport=tcp'
    ],
    username: 'e084faa1be6656e0573d15ac',
    credential: 'U/NOr2hgyY3z41Tf'
  }]
};

/* ===================== VERSION ===================== */
// bei jeder Veröffentlichung erhöhen. Nur Spieler mit gleicher Version sehen sich.
const VERSION='0.3.1';
// Zugangspasswort (fest). Hier liegt nur der Hash. Das Passwort ist zugleich der Schlüssel für den P2P-Raum.
const PW_KEY='polsim_pw',PW_H=3515154591,MAX_ROOM=8;
function pwHash(s){let h=2166136261;s='knast:'+s;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function pwCheck(v){if(!v)return false;if(typeof window!=='undefined'&&window.PW_TEST&&v==='TEST')return true;return pwHash(String(v).trim().toUpperCase())===PW_H}
function pwGet(){try{const v=localStorage.getItem(PW_KEY)||'';return pwCheck(v)?v:''}catch(e){return''}}
function pwOK(){return!!pwGet()}
