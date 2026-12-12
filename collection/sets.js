// Local, account-bound legacy collections. Never infer ownership from formatting.
const str=(x,max=10000)=>typeof x==='string'&&x.length<=max;
const ident=x=>str(x,80)&&/^[A-Za-z0-9_-]+$/.test(x);
const positive=x=>Number.isSafeInteger(x)&&x>0;
const kinds=['skins','dyes','manual'];
const markers=['unknown','done','missing'];
import {MODES} from './qol.js';
export function normalizeImport(raw){
 if(!raw||raw.format!=='nightcrow.collection.import.v1'||!Array.isArray(raw.groups)||raw.groups.length>2000)throw Error('Unbekanntes Importformat.');
 let count=0;const gseen=new Set();
 const groups=raw.groups.map(g=>{
  if(!g||!ident(g.id)||gseen.has(g.id)||!str(g.name,500)||!kinds.includes(g.kind)||!str(g.source,500)||!str(g.notes)||!Array.isArray(g.entries)||g.entries.length>20000)throw Error('Ungültige Gruppe.');
  gseen.add(g.id);const seen=new Set();
  const entries=g.entries.map(e=>{
   if(++count>30000||!e||!ident(e.id)||seen.has(e.id)||!str(e.name,10000)||!str(e.query,1000)||!str(e.mark,2000)||!str(e.notes)||!kinds.includes(e.kind))throw Error('Ungültiger Eintrag.');
   seen.add(e.id);
   const out={id:e.id,name:e.name,query:e.query,mark:e.mark,notes:e.notes,kind:e.kind,manual:markers.includes(e.manual)?e.manual:'unknown'};
   if(e.mapping!=null){if(e.kind==='manual'||!positive(e.mapping.id)||!str(e.mapping.name,500)||e.mapping.kind!==e.kind)throw Error('Ungültige Zuordnung.');out.mapping={kind:e.kind,id:e.mapping.id,name:e.mapping.name}}
   return out;
  });
  return {id:g.id,name:g.name.trim()||entries[0]?.name||'Unbenannte Gruppe',kind:g.kind,source:g.source,notes:g.notes,entries,...(Array.isArray(g.modes)?{modes:[...new Set(g.modes.filter(x=>MODES.includes(x)))]}:{})};
 });
 return {format:'nightcrow.collection.import.v1',groups};
}
export function normalizeName(s,kind){
 let t=String(s||'').normalize('NFKC').toLocaleLowerCase('de-DE').trim().replace(/[\u2010-\u2015]/g,'-');
 if(kind==='dyes')t=t.replace(/(?:[-\s]+farbe)$/,'').trim();
 return t.replace(/\s+/g,' ');
}
export function suggest(entry,items,query=entry.query){
 if(entry.kind==='manual'||!query?.trim())return [];
 const q=normalizeName(query,entry.kind);
 if(!q)return [];
 const options=items.filter(x=>x.kind===entry.kind);
 const exact=options.filter(x=>normalizeName(x.name,entry.kind)===q||String(x.id)===q);
 return (exact.length?exact:options.filter(x=>normalizeName(x.name,entry.kind).includes(q))).slice(0,30);
}
export function entryStatus(entry,account){
 if(entry.mapping){
  const snapshot=account?.[entry.mapping.kind];
  return snapshot?(snapshot.ids.includes(entry.mapping.id)?'owned':'missing'):'unknown';
 }
 return 'unmapped';
}
export function groupStats(group,account){
 const counts={owned:0,missing:0,unknown:0,unmapped:0};
 for(const e of group.entries)counts[entryStatus(e,account)]++;
 return counts;
}
export function storeKey(environment,id){if(!/^[A-Za-z0-9-]+$/.test(id))throw Error('Ungültiges Konto.');return 'nightcrow.collection.sets.'+(environment==='preview'?'preview':'production')+'.'+id+'.v1'}

export function exactProposals(book,kind,items){
 const index=new Map();
 for(const x of items.filter(x=>x.kind===kind)){
  const key=normalizeName(x.name,kind);
  if(!index.has(key))index.set(key,new Map());
  index.get(key).set(x.id,x);
 }
 const proposals=[];let ambiguous=0,unmatched=0;
 for(const g of book.groups)for(const e of g.entries){
  if(e.kind!==kind||e.mapping||!e.query.trim())continue;
  const matches=[...(index.get(normalizeName(e.query,kind))?.values()||[])];
  if(matches.length===1)proposals.push({groupId:g.id,entryId:e.id,source:e.name,item:matches[0]});
  else if(matches.length>1)ambiguous++;else unmatched++;
 }
 return {proposals,ambiguous,unmatched};
}
export function applyProposals(book,proposals){
 const next=normalizeImport(book);
 const groups=new Map(next.groups.map(g=>[g.id,new Map(g.entries.map(e=>[e.id,e]))]));
 for(const p of proposals){
  const e=groups.get(p.groupId)?.get(p.entryId);
  if(e&&!e.mapping&&e.kind===p.item.kind&&normalizeName(e.query,e.kind)===normalizeName(p.item.name,e.kind))e.mapping={kind:e.kind,id:p.item.id,name:p.item.name};
 }
 return normalizeImport(next);
}
