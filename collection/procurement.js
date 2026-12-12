// Item IDs are not skin IDs. Only explicit item-to-skin links are accepted.
const id=x=>Number.isSafeInteger(x)&&x>0;
const unique=a=>[...new Set(a)];
export function missingSkins(group,account){
 const snap=account?.skins,owned=new Set(snap?.ids||[]),map=new Map();
 for(const e of group?.entries||[])if(e.mapping?.kind==='skins'&&id(e.mapping.id)&&!owned.has(e.mapping.id))map.set(e.mapping.id,{id:e.mapping.id,name:e.mapping.name,status:snap?'missing':'unknown'});
 return [...map.values()];
}
export function parseItemIds(value){
 const parts=String(value||'').trim().split(/[\s,;]+/).filter(Boolean);
 if(parts.length>200||parts.some(x=>!/^\d+$/.test(x)||!id(Number(x))))throw Error('Bitte maximal 200 gültige Gegenstands-IDs eingeben.');
 return unique(parts.map(Number));
}
export function itemSkins(item){
 const out=[];
 if(id(item?.default_skin))out.push(item.default_skin);
 if(Array.isArray(item?.details?.skins))out.push(...item.details.skins.filter(id));
 return unique(out);
}
export function candidatesFor(skins,items,prices){
 const lookup=new Map(prices.filter(p=>id(p?.id)).map(p=>[p.id,p]));
 const wanted=new Set(skins.map(s=>s.id)),bySkin=new Map(skins.map(s=>[s.id,[]]));
 for(const item of items){
  if(!id(item?.id)||typeof item.name!=='string')continue;
  const matches=itemSkins(item).filter(x=>wanted.has(x));
  if(!matches.length)continue;
  const p=lookup.get(item.id);
  const sell=id(p?.sells?.unit_price)&&id(p?.sells?.quantity)?p.sells.unit_price:null;
  const buy=id(p?.buys?.unit_price)&&id(p?.buys?.quantity)?p.buys.unit_price:null;
  const c={id:item.id,name:item.name,sell,buy,skins:matches};
  for(const sid of matches){const list=bySkin.get(sid);if(!list.some(x=>x.id===item.id))list.push(c)}
 }
 return skins.map(s=>({...s,options:bySkin.get(s.id).sort((a,b)=>(a.sell??Infinity)-(b.sell??Infinity)||a.id-b.id)}));
}
export function coin(value){
 if(!Number.isSafeInteger(value)||value<0)return '–';
 return Math.floor(value/10000)+' G '+Math.floor(value%10000/100)+' S '+value%100+' K';
}
export async function inspectItems(request,ids,endpoint){
 const records=[];let failed=0;
 // Small batches and individual fallback preserve valid records when an ID is absent.
 for(let i=0;i<ids.length;i+=40){
  const batch=ids.slice(i,i+40),wanted=new Set(batch);
  try{
   const data=await request(endpoint+'?ids='+batch.join(','),0);
   if(!Array.isArray(data))throw Error();
   const found=new Set();
   for(const x of data)if(wanted.has(x?.id)){records.push(x);found.add(x.id)}
   failed+=batch.length-found.size;
  }catch{failed+=batch.length}
 }
 return {records,failed};
}
export async function procurement(request,group,account,manualIds=[]){
 const skins=missingSkins(group,account);
 let ids=[...manualIds],achievementError=false;
 const m=/^ach(\d+)[wa]$/.exec(group.id||'');
 if(m){
  try{const a=await request('/v2/achievements/'+m[1],0);ids.push(...(a.bits||[]).filter(x=>x.type==='Item'&&id(x.id)).map(x=>x.id))}
  catch{achievementError=true}
 }
 ids=unique(ids.filter(id));const capped=ids.length>400;ids=ids.slice(0,400);
 const details=await inspectItems(request,ids,'/v2/items');
 const wanted=new Set(skins.map(s=>s.id));
 const matches=details.records.filter(x=>itemSkins(x).some(s=>wanted.has(s)));
 const prices=await inspectItems(request,unique(matches.map(x=>x.id)),'/v2/commerce/prices');
 return {rows:candidatesFor(skins,matches,prices.records),itemErrors:details.failed,priceUnknown:prices.failed,achievementError,capped,checked:ids.length,at:Date.now()};
}
