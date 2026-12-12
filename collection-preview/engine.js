// Collection data only. No account keys are stored in snapshots.
export const TYPES=['skins','dyes'];
const id=x=>Number.isSafeInteger(x)&&x>0;
const time=x=>Number.isSafeInteger(x)&&x>=0;
const text=(x,max=200)=>typeof x==='string'&&x.length>0&&x.length<=max;
export function ids(value){
  if(!Array.isArray(value)||value.length>100000||!value.every(id))throw Error('Ungültige ID-Liste.');
  return [...new Set(value)].sort((a,b)=>a-b);
}
const accountId=x=>text(x)&&/^[a-zA-Z0-9-]+$/.test(x);
export const empty=()=>({version:1,accounts:[]});
function snapshot(x){
  if(x==null)return null;
  if(!time(x.at))throw Error('Ungültiger Abrufzeitpunkt.');
  return {at:x.at,ids:ids(x.ids)};
}
export function normalizeState(x){
  if(!x||x.version!==1||!Array.isArray(x.accounts)||x.accounts.length>20)throw Error('Unbekanntes Sammlungsformat.');
  const seen=new Set();
  return {version:1,accounts:x.accounts.map(a=>{
    if(!a||!accountId(a.id)||!text(a.name)||seen.has(a.id))throw Error('Ungültiges oder doppeltes Konto.');
    seen.add(a.id);
    return {id:a.id,name:a.name,skins:snapshot(a.skins),dyes:snapshot(a.dyes)};
  })};
}
export function loadState(storage,key){
  const raw=storage.getItem(key);return raw===null?empty():normalizeState(JSON.parse(raw));
}
export function saveState(storage,key,state){storage.setItem(key,JSON.stringify(normalizeState(state)))}
export function mergeAccount(state,account,results,at=Date.now()){
  const copy=normalizeState(state);
  if(!accountId(account?.id)||!text(account?.name))throw Error('Kontokennung fehlt.');
  let a=copy.accounts.find(x=>x.id===account.id);
  if(!a){if(copy.accounts.length>=20)throw Error('Maximal 20 Sammlungsprofile.');a={id:account.id,name:account.name,skins:null,dyes:null};copy.accounts.push(a)}
  a.name=account.name;
  for(const kind of TYPES)if(results[kind]?.ok===true)a[kind]={at,ids:ids(results[kind].value)};
  return copy;
}
export async function syncAccount(request,state,now=()=>Date.now()){
  // Identity and every following request use the same immutable in-memory key.
  const a=await request('/v2/account');
  if(!accountId(a?.id)||!text(a?.name))throw Error('Kontokennung fehlt.');
  const results={};
  await Promise.all(TYPES.map(async kind=>{
    try{results[kind]={ok:true,value:ids(await request('/v2/account/'+kind))}}
    catch{results[kind]={ok:false}}
  }));
  return {state:mergeAccount(state,a,results,now()),accountId:a.id,failed:TYPES.filter(k=>!results[k].ok)};
}
const safeIcon=x=>typeof x==='string'&&/^https:\/\/render\.guildwars2\.com\/[A-Za-z0-9/_.-]+$/.test(x)?x:'';
const rgb=x=>Array.isArray(x)&&x.length===3&&x.every(v=>Number.isInteger(v)&&v>=0&&v<=255)?x:null;
export function catalogItem(x,kind){
  if(!x||!id(x.id)||!text(x.name,500))throw Error('Ungültiger Katalogeintrag.');
  if(kind==='dyes')return {id:x.id,name:x.name,kind:'dyes',type:'Dye',subtype:'',weight:'',icon:'',rgb:rgb(x.base_rgb),rarity:''};
  return {id:x.id,name:x.name,kind:'skins',type:typeof x.type==='string'?x.type:'Other',subtype:typeof x.details?.type==='string'?x.details.type:'',weight:typeof x.details?.weight_class==='string'?x.details.weight_class:'',icon:safeIcon(x.icon),rgb:null,rarity:typeof x.rarity==='string'?x.rarity:''};
}
export async function loadCatalog(request,kind,progress=()=>{},batchSize=150){
  if(!TYPES.includes(kind)||!Number.isInteger(batchSize)||batchSize<1||batchSize>200)throw Error('Ungültiger Katalog.');
  const endpoint=kind==='dyes'?'colors':'skins',all=ids(await request('/v2/'+endpoint,0)),items=new Map();
  const missing=new Set(all);
  progress(0,all.length);
  for(let i=0;i<all.length;i+=batchSize){
    const part=all.slice(i,i+batchSize),expected=new Set(part);
    try{
      const data=await request('/v2/'+endpoint+'?ids='+part.join(','),0);
      if(!Array.isArray(data))throw Error('Ungültiger Katalog.');
      for(const row of data){
        try{const item=catalogItem(row,kind);if(expected.has(item.id)){items.set(item.id,item);missing.delete(item.id)}}catch{}
      }
    }catch{}
    progress(Math.min(i+batchSize,all.length),all.length);
  }
  return {items:[...items.values()],total:all.length,missing:missing.size,at:Date.now()};
}
export function categoryOf(item){
  if(item.kind==='dyes')return 'dyes';
  if(item.type==='Weapon')return 'weapons';
  if(item.type==='Armor')return 'armor';
  if(item.type==='Back')return 'back';
  return 'other';
}
export function rowsFor(catalog,account,filters={}){
  const owned=new Set(account?.[filters.kind==='dyes'?'dyes':'skins']?.ids||[]),known=!!account?.[filters.kind==='dyes'?'dyes':'skins'];
  const query=(filters.query||'').trim().toLocaleLowerCase('de-DE');
  return (catalog?.items||[]).filter(x=>!filters.category||categoryOf(x)===filters.category)
    .filter(x=>!filters.weight||x.weight===filters.weight).filter(x=>!filters.subtype||x.subtype===filters.subtype)
    .map(x=>({...x,status:known?(owned.has(x.id)?'owned':'missing'):'unknown'}))
    .filter(x=>(!filters.status||x.status===filters.status)&&(!query||x.name.toLocaleLowerCase('de-DE').includes(query)||String(x.id)===query))
    .sort((a,b)=>a.name.localeCompare(b.name,'de')||a.id-b.id);
}
export function statsFor(catalog,account,category){
  const kind=category==='dyes'?'dyes':'skins',rows=rowsFor(catalog,account,{kind,category});
  return {total:rows.length,owned:account?.[kind]?rows.filter(x=>x.status==='owned').length:null,incomplete:!catalog||catalog.missing>0};
}

export async function cachedCatalog(request,kind,progress=()=>{},storage=null,{force=false,now=Date.now()}={}){
 if(!TYPES.includes(kind))throw Error('Ungültiger Katalog.');
 const key='nightcrow.public.catalog.v1.'+kind;
 if(!force&&storage)try{
  const c=JSON.parse(storage.getItem(key)||'null');
  if(c&&Number.isFinite(c.at)&&now>=c.at&&now-c.at<86400000&&c.missing===0&&Array.isArray(c.items)&&c.items.length===c.total&&c.items.every(x=>x.kind===kind&&id(x.id)&&text(x.name,500)&&typeof x.type==='string'&&typeof x.subtype==='string'&&typeof x.weight==='string'&&typeof x.rarity==='string'&&(x.icon===''||safeIcon(x.icon)===x.icon)&&(x.rgb===null||rgb(x.rgb)!==null))&&new Set(c.items.map(x=>x.id)).size===c.items.length){progress(c.total,c.total);return c}
 }catch{}
 const c=await loadCatalog(request,kind,progress);
 if(c.missing===0&&storage)try{storage.setItem(key,JSON.stringify(c))}catch{}
 return c;
}
