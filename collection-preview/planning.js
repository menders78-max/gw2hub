// Local plans are scoped to a verified account and environment, never shared with guests.
const id=n=>Number.isSafeInteger(n)&&n>0;
const text=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n;
export function planKey(env,account){if(!/^[A-Za-z0-9-]+$/.test(account||''))throw Error('Konto wählen');return 'nightcrow.collection.plan.'+(env==='preview'?'preview':'production')+'.'+account+'.v1'}
export const emptyPlan=()=>({version:1,favorites:[],shopping:[],budget:null});
export function normalizePlan(p){
 if(!p||p.version!==1||!Array.isArray(p.favorites)||p.favorites.length>5000||!Array.isArray(p.shopping)||p.shopping.length>10000||!(p.budget===null||Number.isSafeInteger(p.budget)&&p.budget>=0&&p.budget<=1e12))throw Error('Ungültiger Plan');
 if(!p.favorites.every(s=>text(s,1800)))throw Error('Ungültige Favoriten');
 const seen=new Set(),shopping=p.shopping.map(s=>{
  if(!id(s?.id)||!text(s.name,500)||seen.has(s.id))throw Error('Ungültige Einkaufsliste');seen.add(s.id);
  let quote=null;if(s.quote!=null){const q=s.quote;if(!id(q.item)||!text(q.name,500)||!id(q.price)||!Number.isSafeInteger(q.at)||q.at<0)throw Error('Ungültiger Preis');quote={item:q.item,name:q.name,price:q.price,at:q.at}}
  return {id:s.id,name:s.name,quote};
 });
 return {version:1,favorites:[...new Set(p.favorites)],shopping,budget:p.budget};
}
export function groupKey(g,priv=false){return JSON.stringify([priv?'private':'public',g.source,g.name,priv||/^ach\d+[wa]$/.test(g.id)?g.id:''])}
export function progress(g,a){
 const seen=new Map(),unmapped=[];
 for(const e of g.entries||[]){if(e.mapping&&['skins','dyes'].includes(e.mapping.kind)&&id(e.mapping.id)){seen.set(e.mapping.kind+':'+e.mapping.id,e.mapping)}else unmapped.push(e)}
 let owned=0,missing=0,unknown=unmapped.length;
 const sets={skins:a?.skins?new Set(a.skins.ids):null,dyes:a?.dyes?new Set(a.dyes.ids):null};
 for(const m of seen.values()){const s=sets[m.kind];if(!s)unknown++;else if(s.has(m.id))owned++;else missing++}
 return {owned,missing,unknown,total:seen.size+unmapped.length};
}
export function rankGroups(groups,a,p,{sort='name',only='all',priv=false}={}){
 const rows=groups.map(g=>({g,s:progress(g,a),fav:p.favorites.includes(groupKey(g,priv))}));
 return rows.filter(x=>only==='favorites'?x.fav:only==='near'?x.s.missing>0&&x.s.missing<=3&&x.s.unknown===0:only==='open'?x.s.missing>0:only==='complete'?x.s.total>0&&x.s.owned===x.s.total:true)
 .sort((a,b)=>{if(sort==='missing'){const rank=x=>x.s.unknown?2:x.s.missing?0:1;const d=rank(a)-rank(b)||a.s.missing-b.s.missing;if(d)return d}if(sort==='progress'){const d=(b.s.owned/(b.s.total||1))-(a.s.owned/(a.s.total||1));if(d)return d}return a.g.name.localeCompare(b.g.name,'de')}).map(x=>x.g);
}
export function addShopping(p,rows){const next=normalizePlan(p),seen=new Set(next.shopping.map(s=>s.id));for(const s of rows){if(s.status!=='missing'||!id(s.id)||seen.has(s.id))continue;seen.add(s.id);next.shopping.push({id:s.id,name:s.name,quote:null})}return normalizePlan(next)}
export function shoppingSummary(p,a,now=Date.now()){
 const owned=a?.skins?new Set(a.skins.ids):null;const rows=p.shopping.map(s=>({...s,status:!owned?'unknown':owned.has(s.id)?'owned':'missing'}));
 const open=rows.filter(s=>s.status==='missing'),quoted=open.filter(s=>s.quote),sum=quoted.reduce((n,s)=>n+s.quote.price,0),duplicateItems=new Set(quoted.map(s=>s.quote.item)).size<quoted.length;
 return {rows,open:open.length,unknown:rows.filter(s=>s.status==='unknown').length,unpriced:open.length-quoted.length,sum,stale:quoted.filter(s=>now-s.quote.at>3600000||now<s.quote.at).length,duplicateItems,budget:p.budget,over:p.budget!==null&&sum>p.budget};
}
export function goldBudget(value){if(String(value).trim()==='')return null;const t=String(value).trim().replace(',','.');if(!/^\d{1,8}(?:\.\d{1,4})?$/.test(t))throw Error('Goldbetrag ungültig');const n=Math.round(Number(t)*10000);if(n>1e12)throw Error('Budget zu groß');return n}
