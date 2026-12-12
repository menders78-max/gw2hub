import {backupData} from './backup.js';

export const SCHEMA_VERSION=1;
const pm=t=>t.split('\n').map(l=>l.trim()).filter(Boolean).map((l,i)=>{const a=l.split('|').map(x=>x.trim());const [r,n,p]=a.length>1?a:['Sonstige',a[0],2];return{id:'m'+Date.now()+i,r,n,p:+p||2,a:''}});
const SEED=`Kerntyria|Königintal|3
Kerntyria|Kessex-Hügel|2
Kerntyria|Gendarran-Felder|2
Heart of Thorns|Verworrene Tiefen|2
Path of Fire|Kristalloase|2
Path of Fire|Wüstenhochland|2
Path of Fire|Elon-Flusslande|2
Path of Fire|Die Verwüstung|2
End of Dragons|Provinz Seitung|2
End of Dragons|Echovald-Wildnis|2
End of Dragons|Drachenende|2`;
const KEYS='1 Autoangriff · 2–5 Waffenfertigkeiten · 6 Heilung · 7–9 Hilfsfertigkeiten · 0 Elite';
const B=(id,name,prof,weapons,keys,notes)=>({id,name,prof,weapons,gear:'',keys,notes});
export const defaultState=()=>({v:SCHEMA_VERSION,key:'',chars:{},maps:pm(SEED),builds:[
B('b1','Elementarmagier – Solo Open World','Elementarmagier','Zepter / Kriegshorn (fest)',KEYS+'\nAttunements F1–F4 wechseln, Zepter je nach Element.','Einfach & robust: wenige Tasten, nichts anderes tauschen.'),
B('b2','Waldläufer – Langbogen + Ungezähmter','Waldläufer · Ungezähmter','Langbogen (fest)',KEYS+'\nF1 Entfesseln, F2–F4 Tierfertigkeiten.','Fester Fernkampf-Build für Karten ohne Nahkampfstress.'),
B('b3','Power-Schnelligkeits-Ungezähmter','Waldläufer · Ungezähmter','Hammer / Speer (fest)',KEYS+'\nF1 Entfesseln; Hammer 2–5 und Speer-Fertigkeiten als Burst.','Power-Variante mit Schnelligkeit für Kartenwechsel.')],log:[],acc:{},rotAll:false});

export {pm,B};

/** Browser storage: production retains historical keys; preview is isolated. */
export function createStorage(local,session,{preview=false}={}){
  const key=preview?'gw2hb.preview':'gw2hb',sessionKey=key+'.sessionKey';
  const save=state=>local.setItem(key,JSON.stringify(backupData(state)));
  const setKey=value=>{try{if(value)session.setItem(sessionKey,value);else session.removeItem(sessionKey)}catch(e){}};
  function load(){
    let state;try{state=JSON.parse(local.getItem(key))}catch(e){}
    state=state||defaultState();
    if(state.key){try{session.setItem(sessionKey,state.key);save(state)}catch(e){console.warn('API-Key-Migration nicht gespeichert.')}}
    try{state.key=session.getItem(sessionKey)||state.key||''}catch(e){state.key=state.key||''}
    return state;
  }
  return {load,save,setKey};
}
