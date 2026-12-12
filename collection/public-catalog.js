// Public data only. Achievement Skin bits are authoritative membership in that achievement,
// not a guarantee of the full cosmetic set. Name patterns are suggestions only.
import {cachedCatalog} from './engine.js';
import {normalizeImport} from './sets.js';
export const WEAPONS={Axe:'Axt',Dagger:'Dolch',Mace:'Streitkolben',Pistol:'Pistole',Scepter:'Zepter',Sword:'Schwert',Focus:'Fokus',Shield:'Schild',Torch:'Fackel',Warhorn:'Kriegshorn',Greatsword:'Großschwert',Hammer:'Hammer',LongBow:'Langbogen',Rifle:'Gewehr',ShortBow:'Kurzbogen',Staff:'Stab',Harpoon:'Speer',Speargun:'Harpunenschleuder',Trident:'Dreizack'};
export const ARMOR={Helm:'Kopf',Shoulders:'Schultern',Coat:'Brust',Gloves:'Handschuhe',Leggings:'Beine',Boots:'Schuhe'};
const weights={Light:'Leicht',Medium:'Mittel',Heavy:'Schwer'};
const num=x=>Number.isSafeInteger(x)&&x>0;
const norm=s=>String(s||'').normalize('NFKC').trim().toLocaleLowerCase('de-DE');
function slot(s){return s.type==='Weapon'?WEAPONS[s.subtype]||s.subtype:[weights[s.weight]||s.weight,ARMOR[s.subtype]||s.subtype].filter(Boolean).join(' · ')}
function entry(s){return {id:'skin'+s.id,name:slot(s)||'Unbekannter Typ',kind:'skins',query:s.name,mark:'',notes:'',manual:'unknown',mapping:{kind:'skins',id:s.id,name:s.name}}}
function group(id,name,source,notes,skins){return {id,name,source,notes,kind:'skins',modes:[],entries:[...new Map(skins.map(s=>[s.id,s])).values()].map(entry)}}
export function inferGroups(skins){
 const buckets=new Map();
 for(const s of skins){
  if(!['Weapon','Armor'].includes(s.type))continue;
  const token=s.type==='Weapon'?WEAPONS[s.subtype]:({Helm:'Helm',Shoulders:'Schultern',Coat:'Brust',Gloves:'Handschuhe',Leggings:'Beinkleid',Boots:'Stiefel'})[s.subtype];
  if(!token)continue;
  // Only an explicit, delimited type suffix/prefix. Do not remove arbitrary words.
  const n=s.name.trim(),lower=norm(n),t=norm(token);
  let stem='';
  for(const sep of ['-',' ']){
   if(lower.endsWith(sep+t))stem=n.slice(0,-(sep+t).length).trim();
   else if(lower.startsWith(t+sep))stem=n.slice((t+sep).length).trim();
  }
  if(stem.length<3)continue;
  const key=JSON.stringify([s.type,s.weight,norm(stem)]),b=buckets.get(key)||{name:stem,type:s.type,weight:s.weight,items:[]};b.items.push(s);buckets.set(key,b);
 }
 return [...buckets.values()].filter(b=>new Set(b.items.map(s=>s.subtype)).size>=3).sort((a,b)=>a.name.localeCompare(b.name,'de')).map((b,i)=>group('suggest'+i,b.name+(b.weight?' · '+(weights[b.weight]||b.weight):''),b.type==='Weapon'?'Waffen – Namensvorschläge':'Rüstungen – Namensvorschläge','Aus Namensmustern abgeleitet; Set-Zugehörigkeit und Vollständigkeit nicht bestätigt.',b.items));
}
export function achievementGroups(skins,achievements){
 const map=new Map(skins.map(s=>[s.id,s])),out=[];
 for(const a of achievements){
  if(!num(a?.id)||typeof a.name!=='string'||!a.name.trim()||!Array.isArray(a.bits))continue;
  const ids=[...new Set(a.bits.filter(b=>b?.type==='Skin'&&num(b.id)).map(b=>b.id))];
  for(const type of ['Weapon','Armor']){
   const members=ids.map(id=>map.get(id)).filter(s=>s?.type===type);
   if(members.length<2)continue;
   out.push(group('ach'+a.id+(type==='Weapon'?'w':'a'),a.name,type==='Weapon'?'Waffen – API-Sammlungen':'Rüstungen – API-Sammlungen','Erfolg #'+a.id+(a.collectionCategory?' · '+a.collectionCategory:'')+' · direkt referenzierte Skin-IDs; andere Erfolgsschritte und nicht geladene Skins nicht enthalten.',members));
  }
 }
 return out;
}
async function batches(request,endpoint,ids,size=100){
 const items=[];let errors=0;
 for(let i=0;i<ids.length;i+=size){
  try{const a=await request(endpoint+'?ids='+ids.slice(i,i+size).join(','),0);if(!Array.isArray(a))throw Error();items.push(...a)}catch{errors++}
 }
 return {items,errors};
}
export async function fetchAchievements(request){
 const root='/v2/achievements/groups',ids=await request(root,0);
 if(!Array.isArray(ids))throw Error('Gruppen nicht verfügbar');
 const g=await batches(request,root,ids.filter(x=>typeof x==='string'&&/^[a-f0-9-]+$/i.test(x)),30);
 const cats=[...new Set(g.items.filter(x=>/^(sammlungen|collections)$/i.test(x.name||'')).flatMap(x=>Array.isArray(x.categories)?x.categories.filter(num):[]))];
 if(!cats.length)throw Error('Sammlungskategorie nicht gefunden');
 const c=await batches(request,'/v2/achievements/categories',cats);
 const a=await batches(request,'/v2/achievements',[...new Set(c.items.flatMap(x=>Array.isArray(x.achievements)?x.achievements.filter(num):[]))]);
 const categories=new Map();for(const cat of c.items)for(const aid of cat.achievements||[]){if(typeof cat.name==='string')categories.set(aid,cat.name)}
 return {items:a.items.map(x=>({...x,collectionCategory:categories.get(x.id)||''})),errors:g.errors+c.errors+a.errors};
}
export async function loadPublicBook(request,progress=()=>{},storage=null,force=false){
 const skinPromise=cachedCatalog(request,'skins',(n,t)=>progress('Skinkatalog: '+n+'/'+t),storage,{force});
 const achPromise=fetchAchievements(request).catch(()=>({items:[],errors:1}));
 const [skins,ach]=await Promise.all([skinPromise,achPromise]);
 if(!skins.items.length)throw Error('Kein Skinkatalog verfügbar');
 const verified=achievementGroups(skins.items,ach.items),suggested=inferGroups(skins.items);
 const book=normalizeImport({format:'nightcrow.collection.import.v1',groups:[...verified,...suggested]});
 return {book,at:Date.now(),missing:skins.missing,errors:ach.errors,verified:verified.length,suggested:suggested.length};
}
export const CACHE_KEY='nightcrow.public-set-catalog.v1';
export function readPublicCache(storage,now=Date.now()){
 try{const x=JSON.parse(storage.getItem(CACHE_KEY)||'null');if(!x||!Number.isFinite(x.at)||now-x.at>86400000||now<x.at||!Number.isInteger(x.verified)||!Number.isInteger(x.suggested))return null;return {...x,book:normalizeImport(x.book)}}catch{return null}
}
export function savePublicCache(storage,result){try{storage.setItem(CACHE_KEY,JSON.stringify(result))}catch{}}
