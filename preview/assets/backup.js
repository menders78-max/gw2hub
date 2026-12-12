const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const safeName=k=>typeof k==='string'&&k.length>0&&k.length<=200&&!['__proto__','prototype','constructor'].includes(k)&&!own(Object.prototype,k);
const str=x=>typeof x==='string';
const num=x=>typeof x==='number'&&Number.isFinite(x);
const safeId=x=>str(x)&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const arr=(x,f,max=20000)=>Array.isArray(x)&&x.length<=max&&x.every(f);
const opt=(o,k,f)=>o[k]==null||f(o[k]);
const fields=(o,keys,f)=>keys.every(k=>opt(o,k,f));
const count=x=>Number.isSafeInteger(x)&&x>=0;
const bounded=(x,min,max)=>num(x)&&x>=min&&x<=max;
const safeImage=x=>str(x)&&(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x)||/^https:\/\/render\.guildwars2\.com\/[A-Za-z0-9/_.-]+$/.test(x));
function backupData(state){
  const copy={...state};delete copy.key;return copy;
}
function parseBackup(raw){
  if(typeof raw!=='string'||raw.length>8*1024*1024)throw Error('Datei zu groß.');
  const x=JSON.parse(raw);
  if(!plain(x)||x.v!==1||!plain(x.chars)||!plain(x.acc)||!Array.isArray(x.maps)||!Array.isArray(x.builds)||!Array.isArray(x.log))throw Error('Unbekanntes Sicherungsformat.');
  const validPlanner=p=>plain(p)&&fields(p,['favorite','li'],v=>typeof v==='boolean')&&opt(p,'role',v=>['Nicht zugeordnet','Main','Twink','Handwerker','Farmcharakter'].includes(v))&&fields(p,['solo','group'],v=>['Nicht bewertet','Weniger geeignet','Geeignet','Sehr geeignet'].includes(v))&&opt(p,'notes',v=>str(v)&&v.length<=4000);
  const checkedSlots=['Helm','Shoulders','Coat','Gloves','Leggings','Boots','Backpack','Accessory1','Accessory2','Amulet','Ring1','Ring2'];
  const validEquipment=e=>plain(e)&&e.total===checkedSlots.length&&count(e.filled)&&arr(e.missing,k=>checkedSlots.includes(k),12)&&new Set(e.missing).size===e.missing.length&&e.filled+e.missing.length===e.total;
  const validChar=c=>plain(c)&&arr(c.done,safeId)&&opt(c,'pets',a=>arr(a,x=>str(x)&&/^ncpet[1-9][0-9]*$/.test(x),500))&&fields(c,['mounts','unl','build','prof','cr','lm','tn','gn','gu'],str)&&fields(c,['lvl','dt','fr','sl','ti','es','age'],count)&&opt(c,'eliteName',str)&&opt(c,'planner',validPlanner)&&opt(c,'equipmentCheck',validEquipment)&&opt(c,'wc',v=>bounded(v,0,100))&&fields(c,['eq','bt','wp'],a=>arr(a,str))&&opt(c,'wid',a=>arr(a,count))&&opt(c,'cf',a=>arr(a,z=>plain(z)&&safeName(z.discipline)&&count(z.rating)&&opt(z,'active',v=>typeof v==='boolean')))&&fields(c,['av','pic'],v=>v===''||safeImage(v));
  if(Object.keys(x.chars).length>500||!Object.entries(x.chars).every(([k,c])=>safeName(k)&&!k.includes('|')&&validChar(c)))throw Error('Ungültige Charakterdaten.');
  if(!arr(x.maps,m=>plain(m)&&safeId(m.id)&&str(m.n)&&str(m.r)&&[1,2,3].includes(m.p)&&str(m.a))||new Set(x.maps.map(m=>m.id)).size!==x.maps.length)throw Error('Ungültige Kartenliste.');
  if(!arr(x.builds,b=>plain(b)&&safeId(b.id)&&['name','prof','weapons','gear','keys','notes'].every(k=>str(b[k])))||new Set(x.builds.map(b=>b.id)).size!==x.builds.length)throw Error('Ungültige Builds.');
  if(!arr(x.log,l=>plain(l)&&num(l.t)&&str(l.m),10000)||!fields(x.acc,['gold','aa','ap','apb','raw','off','t'],num)||!opt(x.acc,'name',str))throw Error('Ungültige Kontodaten.');
  if(!opt(x,'hist',a=>arr(a,h=>plain(h)&&num(h.t)&&fields(h,['g','a','p'],num),10000))||!opt(x,'mounts',m=>plain(m)&&arr(m.have,str)&&arr(m.miss,str))||!opt(x,'ms',a=>arr(a,str))||!opt(x,'msd',a=>arr(a,m=>plain(m)&&str(m.n)&&safeName(m.r||'Sonstige')&&count(m.h)&&count(m.t)&&m.h<=m.t&&m.t<=1000&&opt(m,'levels',a=>arr(a,l=>plain(l)&&str(l.n)&&count(l.p),1000)&&a.length===m.t))))throw Error('Ungültige Fortschrittsdaten.');
  if(!opt(x,'day',d=>plain(d)&&arr(d.wb,str)&&arr(d.mc,str)&&count(d.wn)&&count(d.mn)))throw Error('Ungültige Tagesdaten.');
  if(!opt(x,'syncInfo',v=>plain(v)&&count(v.at)&&count(v.errors)))throw Error('Ungültiger Synchronisierungsstatus.');
  const vaultKeys=['daily','weekly','special'];
  const vaultMap=(v,f)=>plain(v)&&Object.entries(v).every(([k,z])=>vaultKeys.includes(k)&&f(z));
  if(!opt(x,'wv',v=>vaultMap(v,z=>plain(z)&&count(z.meta_progress_current)&&count(z.meta_progress_complete)&&arr(z.objectives||[],o=>plain(o)&&str(o.title)&&count(o.progress_current)&&count(o.progress_complete)&&count(o.acclaim)&&opt(o,'claimed',v=>typeof v==='boolean'))))||!opt(x,'wvt',v=>vaultMap(v,num))||!opt(x,'wve',v=>vaultMap(v,str)))throw Error('Ungültige Magierverliesdaten.');
  if(!opt(x,'rotAll',v=>typeof v==='boolean')||!opt(x,'sort',v=>['api','lm'].includes(v)))throw Error('Ungültige Einstellungen.');
  const scan=o=>{if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Ungültiger Schlüssel.');scan(v)}};
  scan(x);
  return backupData(x);
}

export {backupData,parseBackup,safeName};
