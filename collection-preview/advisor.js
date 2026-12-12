// Advisory estimates only: no purchase, no implied full cosmetic set, no shared inventory.
import {groupKey} from './planning.js';
const validId=x=>Number.isSafeInteger(x)&&x>0;
const snapshot=a=>a?.skins&&Array.isArray(a.skins.ids)?new Set(a.skins.ids):null;
export function skinMembers(group){
 const skins=new Map();let unknown=0;
 for(const e of group?.entries||[]){
  const m=e.mapping;
  if(m?.kind==='skins'&&validId(m.id))skins.set(m.id,{id:m.id,name:m.name,status:'missing'});
  else unknown++;
 }
 return {skins:[...skins.values()],unknown};
}
export function buildAdvisor(groups,account,plan,partner=null,{now=Date.now(),privateBook=false,includeSuggestions=false,limit=20,mode='near',maxMissing=3}={}){
 const own=snapshot(account),other=partner&&partner.id!==account?.id?snapshot(partner):null;
 if(!own)return [];
 const quotes=new Map((plan?.shopping||[]).map(s=>[s.id,s.quote]));
 const favorites=new Set(plan?.favorites||[]),budget=plan?.budget??null;
 const rows=[];
 for(const g of groups||[]){
  const suggested=!privateBook&&!/^ach\d+[wa]$/.test(g.id);
  if(suggested&&!includeSuggestions)continue;
  const {skins,unknown}=skinMembers(g),missing=skins.filter(s=>!own.has(s.id));
  if(!missing.length)continue;
  const common=other===null?null:missing.filter(s=>!other.has(s.id));
  const usable=missing.map(s=>quotes.get(s.id)).filter(q=>q&&validId(q.item)&&validId(q.price)&&Number.isSafeInteger(q.at)&&now>=q.at&&now-q.at<=3600000);
  const knownSum=usable.reduce((n,q)=>n+q.price,0),sum=Number.isSafeInteger(knownSum)?knownSum:null;
  const repeated=new Set(usable.map(q=>q.item)).size<usable.length;
  const estimate=unknown===0&&usable.length===missing.length&&!repeated?sum:null;
  const row={group:g,key:groupKey(g,privateBook),suggested,owned:skins.length-missing.length,total:skins.length,unknown,missing,common,quoted:usable.length,sum,estimate,repeated,budget,within:estimate!==null&&budget!==null?estimate<=budget:null,favorite:favorites.has(groupKey(g,privateBook))};
  if(mode==='near'&&(unknown||missing.length>maxMissing))continue;
  if(mode==='budget'&&(row.within!==true||suggested))continue;
  if(mode==='duo'&&(!common||!common.length))continue;
  if(mode==='favorites'&&!row.favorite)continue;
  rows.push(row);
 }
 rows.sort((a,b)=>{
  if(mode==='duo'){const d=b.common.length-a.common.length;if(d)return d}
  if(mode==='budget'){const d=a.estimate-b.estimate;if(d)return d}
  return Number(a.suggested)-Number(b.suggested)||Number(!!a.unknown)-Number(!!b.unknown)||a.missing.length-b.missing.length||Number(b.favorite)-Number(a.favorite)||a.group.name.localeCompare(b.group.name,'de');
 });
 return rows.slice(0,limit);
}
