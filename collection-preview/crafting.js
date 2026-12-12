import {itemSkins,inspectItems} from './procurement.js';
const id=x=>Number.isSafeInteger(x)&&x>0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
export function beginScan(ids){if(!Array.isArray(ids)||!ids.length||!ids.every(id))throw Error('Ungültiger Gegenstandskatalog');return {ids:[...new Set(ids)].sort((a,b)=>a-b),cursor:0,failed:0,matches:[]}}
export async function scanNext(request,scan,wanted,limit=1000,progress=()=>{}){
 const target=new Set(wanted),end=Math.min(scan.ids.length,scan.cursor+limit),matches=new Set(scan.matches);let failed=scan.failed;
 for(let i=scan.cursor;i<end;i+=100){
  const batch=scan.ids.slice(i,Math.min(end,i+100)),r=await inspectItems(request,batch,'/v2/items');failed+=r.failed;
  for(const item of r.records)if(itemSkins(item).some(s=>target.has(s)))matches.add(item.id);
  progress(Math.min(i+100,end),scan.ids.length);
 }
 return {...scan,cursor:end,failed,matches:[...matches]};
}
export function materialMap(rows){
 if(!Array.isArray(rows)||!rows.every(x=>id(x?.id)&&count(x.count)))throw Error('Materiallager unlesbar');
 const m=new Map();for(const x of rows){const n=(m.get(x.id)||0)+x.count;if(!count(n))throw Error('Materialmenge ungültig');m.set(x.id,n)}return m;
}
export async function accountMaterials(request,expected){
 const a=await request('/v2/account');if(!expected||a.id!==expected)throw Error('API-Key gehört nicht zum gewählten Konto.');
 return {stock:materialMap(await request('/v2/account/materials')),at:Date.now()};
}
export function ingredients(recipe){
 if(!Array.isArray(recipe?.ingredients)||!recipe.ingredients.length||!id(recipe.output_item_count))throw Error('Rezept unvollständig');
 const m=new Map();
 for(const x of recipe.ingredients){
  const type=x.type??'Item',key=x.id??x.item_id;
  if(!['Item','Currency','GuildUpgrade'].includes(type))throw Error('Unbekannter Zutatentyp');
  if(!id(key)||!id(x.count))throw Error('Zutat unvollständig');
  const k=type+':'+key,prev=m.get(k),n=(prev?.count||0)+x.count;if(!id(n))throw Error('Zutatenmenge ungültig');m.set(k,{type,id:key,count:n});
 }
 return [...m.values()];
}
export function estimateRecipe(recipe,details,prices,stock=null){
 const names=new Map(details.map(x=>[x.id,x.name])),market=new Map(prices.map(x=>[x.id,x]));
 const rows=ingredients(recipe).map(x=>{
  const p=x.type==='Item'?market.get(x.id)?.sells:null,unit=id(p?.unit_price)&&id(p?.quantity)?p.unit_price:null;
  const have=x.type==='Item'&&stock!==null?(stock.get(x.id)||0):null,need=have===null?null:Math.max(0,x.count-have);
  return {...x,name:x.type==='Item'?names.get(x.id)||'Gegenstand #'+x.id:x.type+' #'+x.id,have,need,unit,full:x.type==='Item'&&unit!==null&&p.quantity>=x.count&&count(unit*x.count)?unit*x.count:null,cash:need===0?0:need!==null&&unit!==null&&p.quantity>=need&&count(unit*need)?unit*need:null};
 });
 const total=key=>{if(rows.some(x=>x[key]===null))return null;const sum=rows.reduce((n,x)=>n+x[key],0);return count(sum)?sum:null};
 const extra=Array.isArray(recipe.guild_ingredients)&&recipe.guild_ingredients.length>0;
 return {rows,full:extra?null:total('full'),cash:extra||stock===null?null:total('cash'),extra,output:recipe.output_item_count};
}
export async function recipesFor(request,item,stock=null){
 if(!id(item))throw Error('Ungültiger Gegenstand');
 const all=await request('/v2/recipes/search?output='+item,0);if(!Array.isArray(all)||!all.every(id))throw Error('Rezeptliste unlesbar');
 const ids=[...new Set(all)],r=await inspectItems(request,ids.slice(0,20),'/v2/recipes');
 const valid=[];let invalid=0;
 for(const recipe of r.records){try{if(recipe.output_item_id!==item)throw Error();ingredients(recipe);valid.push(recipe)}catch{invalid++}}
 const materials=[...new Set(valid.flatMap(recipe=>ingredients(recipe).filter(x=>x.type==='Item').map(x=>x.id)))];
 const [d,p]=await Promise.all([inspectItems(request,materials,'/v2/items'),inspectItems(request,materials,'/v2/commerce/prices')]);
 return {recipes:valid.map(recipe=>({id:recipe.id,disciplines:Array.isArray(recipe.disciplines)?recipe.disciplines:[],rating:recipe.min_rating,flags:Array.isArray(recipe.flags)?recipe.flags:[],currencyIngredients:ingredients(recipe).filter(x=>x.type==='Currency'),estimate:estimateRecipe(recipe,d.records,p.records,stock)})),total:ids.length,missing:r.failed+invalid,limited:ids.length>20,at:Date.now()};
}
