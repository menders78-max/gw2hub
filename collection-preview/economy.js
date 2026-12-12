// Read-only, per-account, transient resource snapshot.
import {materialMap,ingredients} from './crafting.js';
import {inspectItems} from './procurement.js';
const id=x=>Number.isSafeInteger(x)&&x>0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
const list=x=>{if(!Array.isArray(x))throw Error('Liste fehlt');return x};
export function walletMap(raw){
 const m=new Map();for(const x of list(raw)){if(!id(x?.id)||!count(x.value)||m.has(x.id))throw Error('Geldbörse unlesbar');m.set(x.id,x.value)}return m;
}
export function transferableStock(raw){
 const rows=list(raw).filter(x=>x!==null);
 if(!rows.every(x=>id(x?.id)&&count(x.count)))throw Error('Inventar unlesbar');
 return materialMap(rows.filter(x=>x.binding==null||x.binding==='Account'));
}
export function bagStock(raw){
 return transferableStock(list(raw?.bags).flatMap(b=>b===null?[]:list(b.inventory)));
}
export function craftingList(raw){
 return list(raw?.crafting).map(x=>{
  if(typeof x?.discipline!=='string'||!count(x.rating)||typeof x.active!=='boolean')throw Error('Berufsangaben unlesbar');
  return {discipline:x.discipline,rating:x.rating,active:x.active};
 });
}
export function recipeIds(raw){if(!list(raw).every(id))throw Error('Rezeptliste unlesbar');return new Set(raw)}
function combined(maps){
 const out=new Map();for(const m of maps)for(const [k,v] of m){const n=(out.get(k)||0)+v;if(!count(n))throw Error('Bestand zu groß');out.set(k,n)}return out;
}
export async function loadEconomy(request,expected,{maxChars=40,onProgress=()=>{},now=()=>Date.now()}={}){
 const account=await request('/v2/account');
 if(!expected||account?.id!==expected)throw Error('API-Key gehört nicht zum gewählten Konto.');
 const failed=[],safe=async(label,fn)=>{try{return await fn()}catch{failed.push(label);return null}};
 const [wallet,materials,bank,shared,recipes,names]=await Promise.all([
  safe('Geldbörse',async()=>walletMap(await request('/v2/account/wallet'))),
  safe('Materiallager',async()=>materialMap(await request('/v2/account/materials'))),
  safe('Bank',async()=>transferableStock(await request('/v2/account/bank'))),
  safe('Gemeinsame Inventarplätze',async()=>transferableStock(await request('/v2/account/inventory'))),
  safe('Rezeptfreischaltungen',async()=>recipeIds(await request('/v2/account/recipes'))),
  safe('Charakterliste',async()=>{const a=list(await request('/v2/characters'));if(!a.every(n=>typeof n==='string'&&n.length>0&&n.length<=100))throw Error();return [...new Set(a)]})
 ]);
 const selected=(names||[]).slice(0,maxChars),chars=new Array(selected.length);let next=0,finished=0;
 if(names&&names.length>maxChars)failed.push('Charakterlimit ('+maxChars+')');
 await Promise.all(Array.from({length:Math.min(3,selected.length)},async()=>{
  while(next<selected.length){const i=next++,name=selected[i],path='/v2/characters/'+encodeURIComponent(name);
   const [bags,crafting]=await Promise.all([safe('Taschen: '+name,async()=>bagStock(await request(path+'/inventory'))),safe('Berufe: '+name,async()=>craftingList(await request(path+'/crafting')))]);
   chars[i]={name,bags,crafting};onProgress(++finished,selected.length);
  }
 }));
 const completeStock=materials!==null&&bank!==null&&shared!==null&&names!==null&&names.length===selected.length&&chars.every(c=>c.bags!==null);
 const sources=[['Materiallager',materials],['Bank',bank],['Gemeinsame Plätze',shared],...chars.map(c=>['Taschen: '+c.name,c.bags])];
 const stock=combined(sources.map(x=>x[1]).filter(x=>x!==null));
 const currencies=wallet?await inspectItems(request,[...wallet.keys()],'/v2/currencies').catch(()=>({records:[]})):{records:[]};
 const currencyNames=new Map(currencies.records.filter(x=>id(x?.id)&&typeof x.name==='string').map(x=>[x.id,x.name]));
 return {accountId:expected,at:now(),wallet,currencyNames,materials,recipes,chars,sources,stock,completeStock,failed};
}
export function recipeReadiness(recipe,economy){
 if(!economy)return {unlock:'unknown',active:[],inactive:[],partial:true};
 const active=[],inactive=[];
 const disciplines=Array.isArray(recipe.disciplines)?recipe.disciplines:[];
 if(count(recipe.rating))for(const c of economy.chars)for(const x of c.crafting||[]){
  if(disciplines.includes(x.discipline)&&x.rating>=recipe.rating)(x.active?active:inactive).push({name:c.name,discipline:x.discipline,rating:x.rating});
 }
 const flags=Array.isArray(recipe.flags)?recipe.flags:[];
 const unlock=economy.recipes?.has(recipe.id)?'listed':flags.includes('AutoLearned')?'auto':economy.recipes!==null&&flags.includes('LearnedFromItem')?'notListed':'unknown';
 return {unlock,active,inactive,partial:economy.failed.some(s=>s==='Charakterliste'||s.startsWith('Berufe:')||s.startsWith('Charakterlimit'))};
}
export function currencyRequirements(recipe,economy){
 const rows=(recipe.currencyIngredients||[]).map(x=>{
  const have=economy?.wallet?.get(x.id)??null;
  return {id:x.id,name:economy?.currencyNames?.get(x.id)||'Währung #'+x.id,count:x.count,have,covered:have===null?null:have>=x.count};
 });
 return rows;
}
