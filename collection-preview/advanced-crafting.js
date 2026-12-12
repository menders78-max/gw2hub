// Bounded deterministic recipe expansion; not a global cost optimizer.
import {ingredients} from './crafting.js';
import {inspectItems} from './procurement.js';
import {recipeReadiness} from './economy.js';
const pos=n=>Number.isSafeInteger(n)&&n>0;
const qty=n=>Number.isSafeInteger(n)&&n>=0;
const add=(m,k,n)=>{const v=(m.get(k)||0)+n;if(!qty(v))throw Error('Mengenlimit');m.set(k,v)};
export async function recipeGraph(request,root,{maxItems=45,maxDepth=5,maxRecipes=5,rootRecipe=null,progress=()=>{}}={}){
 if(!pos(root))throw Error('Gegenstands-ID ungültig');
 const queue=[{id:root,depth:0}],seen=new Set(),recipes=new Map(),issues=[];
 while(queue.length&&seen.size<maxItems){
  const node=queue.shift();if(seen.has(node.id))continue;seen.add(node.id);
  if(node.depth>maxDepth){issues.push('Tiefenlimit bei #'+node.id);continue}
  try{
   const ids=await request('/v2/recipes/search?output='+node.id,0);
   if(!Array.isArray(ids)||!ids.every(pos))throw Error();
   const unique=[...new Set(ids)].sort((a,b)=>a-b);
   if(unique.length>maxRecipes)issues.push('Rezeptlimit bei #'+node.id);
   const selected=unique.slice(0,maxRecipes);if(node.id===root&&rootRecipe!==null&&unique.includes(rootRecipe)&&!selected.includes(rootRecipe))selected.push(rootRecipe);
   const r=await inspectItems(request,selected,'/v2/recipes');
   if(r.failed)issues.push('Rezeptdetails fehlen bei #'+node.id);
   const valid=[];
   for(const x of r.records){try{if(!pos(x.id)||x.output_item_id!==node.id)throw Error();const ins=ingredients(x);valid.push(x);for(const y of ins)if(y.type==='Item'&&!seen.has(y.id))queue.push({id:y.id,depth:node.depth+1})}catch{issues.push('Rezept nicht auswertbar bei #'+node.id)}}
   recipes.set(node.id,valid.sort((a,b)=>a.id-b.id));
  }catch{issues.push('Rezeptsuche fehlgeschlagen bei #'+node.id)}
  progress(seen.size,maxItems);
 }
 if(queue.some(x=>!seen.has(x.id)))issues.push('Gegenstandslimit erreicht');
 const ids=[...new Set([root,...seen,...[...recipes.values()].flatMap(rs=>rs.flatMap(r=>ingredients(r).filter(x=>x.type==='Item').map(x=>x.id)))])];
 const [details,prices]=await Promise.all([inspectItems(request,ids,'/v2/items'),inspectItems(request,ids,'/v2/commerce/prices')]);
 return {recipes,prices:new Map(prices.records.map(p=>[p.id,p])),names:new Map(details.records.map(p=>[p.id,p.name])),issues,at:Date.now()};
}
export function expandPlan(graph,root,{amount=1,stock=null,economy=null,strategy='craft',rootRecipe=null,maxDepth=8,maxSteps=500}={}){
 if(!pos(root)||!pos(amount)||amount>100)throw Error('Menge 1–100 erforderlich');
 const remaining=new Map(stock||[]),used=new Map(),buy=new Map(),currency=new Map(),unresolved=new Map(),made=[],warnings=new Set();
 let steps=0;
 function requireItem(item,need,path=[],force=false){
  if(!pos(need))throw Error('Ungültiger Bedarf');
  if(++steps>maxSteps||path.length>maxDepth){add(unresolved,item,need);warnings.add('Berechnungslimit');return}
  // Existing target items are not used in the explicit manufacture scenario.
  if(!force){const take=Math.min(remaining.get(item)||0,need);if(take){remaining.set(item,(remaining.get(item)||0)-take);add(used,item,take);need-=take}if(!need)return}
  if(path.includes(item)){add(unresolved,item,need);warnings.add('Rezeptzyklus');return}
  const market=graph.prices.get(item)?.sells,already=buy.get(item)||0;
  const purchasable=pos(market?.unit_price)&&pos(market?.quantity)&&market.quantity>=already+need;
  const candidates=(graph.recipes.get(item)||[]).filter(r=>!force||rootRecipe===null||r.id===rootRecipe);
  // One explicit recipe per output: prefer confirmed active profession + listed/auto.
  const sorted=[...candidates].sort((a,b)=>{const score=r=>{const x=recipeReadiness({...r,rating:r.min_rating},economy);return Number(x.active.length>0&&['listed','auto'].includes(x.unlock))};return score(b)-score(a)||a.id-b.id});
  const r=sorted[0];
  if(!force&&purchasable&&(strategy==='buy'||!r)){add(buy,item,need);return}
  if(!r){add(unresolved,item,need);warnings.add('Keine nutzbare Bezugsoption');return}
  const batches=Math.ceil(need/r.output_item_count),output=batches*r.output_item_count;
  if(!pos(batches)||!pos(output)){add(unresolved,item,need);warnings.add('Mengenlimit');return}
  const readiness=recipeReadiness({...r,rating:r.min_rating},economy);
  if(!readiness.active.length||!['listed','auto'].includes(readiness.unlock))warnings.add('Herstellungsvoraussetzungen nicht vollständig bestätigt');
  if(r.guild_ingredients?.length)warnings.add('Zusätzliche Gildenzutaten nicht bewertet');
  if(r.flags?.includes('DailyCraft'))warnings.add('Tageslimit prüfen');
  for(const x of ingredients(r)){const n=x.count*batches;if(!pos(n))throw Error('Mengenlimit');if(x.type==='Item')requireItem(x.id,n,[...path,item]);else if(x.type==='Currency')add(currency,x.id,n);else warnings.add('Gilden-/Sonderzutaten nicht bewertet')}
  made.push({item,recipe:r.id,batches,output,need,readiness});
  if(output>need)add(remaining,item,output-need);
 }
 requireItem(root,amount,[],true);
 const purchases=[...buy].map(([id,count])=>{const p=graph.prices.get(id)?.sells;return {id,count,unit:p.unit_price,cost:p.unit_price*count}});
 const total=purchases.reduce((n,x)=>n+x.cost,0);
 if(!qty(total))warnings.add('Preis-/Mengenlimit');
 const currencies=[...currency].map(([id,count])=>{const have=economy?.wallet?.get(id)??null;return {id,count,have,covered:have===null?null:have>=count}});
 if(currencies.some(x=>x.covered!==true))warnings.add('Währungsbedarf nicht bestätigt');
 if(currencies.length)warnings.add('Währungen nicht in Gold bewertet');
 if(stock===null)warnings.add('Kein Bestand geladen; ohne eigene Materialien kalkuliert');
 return {made,purchases,used:[...used].map(([id,count])=>({id,count})),unresolved:[...unresolved].map(([id,count])=>({id,count})),currencies,warnings:[...warnings],knownGold:qty(total)?total:null,completeGold:unresolved.size===0&&currency.size===0&&!warnings.has('Zusätzliche Gildenzutaten nicht bewertet')&&!warnings.has('Gilden-/Sonderzutaten nicht bewertet')&&qty(total)?total:null};
}
