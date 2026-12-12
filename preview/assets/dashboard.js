// Pure account metrics; unknown data must remain unknown, not zero.
export const NAV_GROUPS=[['Konto',[['ov','Übersicht'],['chr','Charakter'],['wv','Magierverlies']]],['Planung',[['rot','Rotation'],['map','Karten'],['fs','Freischaltungen']]],['Ausrüstung & Wissen',[['bld','Builds'],['tpl','Vorlagen'],['hw','Handwerk']]],['System',[['set','Protokoll & Sync']]]];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const ratio=(done,total)=>finite(done)&&finite(total)?{done,total}:null;
export function accountMetrics(state){
  const chars=Object.values(state.chars||{}),mounts=state.mounts,masteries=state.msd;
  const levels=Array.isArray(masteries)?ratio(masteries.reduce((n,m)=>n+m.h,0),masteries.reduce((n,m)=>n+m.t,0)):null;
  const vault=state.wv?.daily,objectives=vault?.objectives;
  const daily=Array.isArray(objectives)?ratio(objectives.filter(o=>o.claimed||o.progress_current>=o.progress_complete).length,objectives.length):null;
  const known=chars.filter(c=>finite(c.fr)&&finite(c.sl));
  return {characters:chars.length,maxLevel:chars.filter(c=>c.lvl===80).length,builds:(state.builds||[]).length,masteries:levels,mounts:mounts?ratio(mounts.have.length,mounts.have.length+mounts.miss.length):null,daily,dailyStale:!!state.wve?.daily,bags:known.length?ratio(known.reduce((n,c)=>n+c.fr,0),known.reduce((n,c)=>n+c.sl,0)):null,bagCharacters:known.length,worldboss:state.day?ratio(state.day.wb.length,state.day.wn):null};
}
export function searchHub(query,state,limit=12){
  const q=String(query||'').trim().toLocaleLowerCase('de-DE');if(!q)return [];
  const sections=NAV_GROUPS.flatMap(([,items])=>items.map(([tab,label])=>({tab,label,type:'Bereich'})));
  const chars=Object.entries(state.chars||{}).map(([name,c])=>({tab:'chr',label:name,character:name,type:'Charakter',extra:c.prof||''}));
  return [...sections,...chars].filter(x=>(x.label+' '+(x.extra||'')).toLocaleLowerCase('de-DE').includes(q)).slice(0,limit);
}
export function syncSummary(state){
  const info=state.syncInfo;
  if(info)return {state:info.errors?'partial':'ok',text:info.errors?'Letzter Abruf teilweise fehlgeschlagen ('+info.errors+' Fehler)':'Letzter Abruf erfolgreich',at:info.at};
  return {state:'unknown',text:state.acc?.t?'Letzter Abruf – Ergebnis nicht dokumentiert':'Noch nicht synchronisiert',at:state.acc?.t||null};
}
