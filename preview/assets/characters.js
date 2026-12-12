import {PR} from './localization.js';
export const ROLES=['Nicht zugeordnet','Main','Twink','Handwerker','Farmcharakter'];
export const RATINGS=['Nicht bewertet','Weniger geeignet','Geeignet','Sehr geeignet'];
export const SLOTS=['Helm','Shoulders','Coat','Gloves','Leggings','Boots','Backpack','Accessory1','Accessory2','Amulet','Ring1','Ring2'];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const role=c=>ROLES.includes(c.planner?.role)?c.planner.role:ROLES[0];
export function equipmentSummary(template){
  if(!Array.isArray(template?.equipment))return null;
  const occupied=new Set(template.equipment.filter(x=>x&&x.id!=null).map(x=>x.slot));
  return {filled:SLOTS.filter(x=>occupied.has(x)).length,total:SLOTS.length,missing:SLOTS.filter(x=>!occupied.has(x))};
}
export function characterProgress(state,c){
  if(finite(c.wc))return {value:c.wc,source:'Spielwert (manuell)'};
  const maps=state.maps||[];
  if(!maps.length)return {value:null,source:'Keine Kartenliste'};
  const done=new Set(c.done||[]);
  return {value:Math.round(100*maps.filter(m=>done.has(m.id)).length/maps.length),source:'Kartenliste'};
}
export function characterRows(state,filters={}){
  const q=(filters.query||'').trim().toLocaleLowerCase('de-DE');
  const rows=Object.entries(state.chars||{}).map(([name,c])=>({name,c,profession:PR[c.prof]||c.prof||'Unbekannt',elite:c.eliteName||'',role:role(c),favorite:c.planner?.favorite===true,progress:characterProgress(state,c),build:(state.builds||[]).find(b=>b.id===c.build)?.name||''}));
  const list=rows.filter(x=>(!q||[x.name,x.profession,x.elite,x.role,x.build].join(' ').toLocaleLowerCase('de-DE').includes(q))&&(!filters.prof||x.c.prof===filters.prof)&&(!filters.elite||x.elite===filters.elite)&&(!filters.role||x.role===filters.role)&&(!filters.favorites||x.favorite));
  const order=filters.sort||'name', val=x=>order==='level'?x.c.lvl:order==='age'?x.c.age:order==='world'?x.progress.value:null;
  return list.sort((a,b)=>{if(order==='name')return a.name.localeCompare(b.name,'de');const av=val(a),bv=val(b);if(finite(av)&&finite(bv)&&av!==bv)return bv-av;if(finite(av)!==finite(bv))return finite(av)?-1:1;return a.name.localeCompare(b.name,'de')});
}
export function selectedRows(state,names){const rows=characterRows(state);return [...new Set(names)].slice(0,3).map(n=>rows.find(x=>x.name===n)).filter(Boolean)}
export function plannerValue(field,value){
  if(field==='favorite'||field==='li')return value===true;
  if(field==='role'&&ROLES.includes(value))return value;
  if((field==='solo'||field==='group')&&RATINGS.includes(value))return value;
  if(field==='notes'&&typeof value==='string')return value.slice(0,4000);
  throw Error('Ungültige Charaktereinstellung.');
}
const opt=(values,selected)=>values.map(([v,l])=>'<option value="'+E(v)+'"'+(selected===v?' selected':'')+'>'+E(l)+'</option>').join('');
const choices=a=>a.map(x=>[x,x]);
const select=(key,label,values,current)=>'<label>'+E(label)+'<select data-cm-filter="'+key+'">'+opt(values,current)+'</select></label>';
const num=x=>finite(x)?E(x):'–';
const hours=x=>finite(x)?Math.round(x/3600).toLocaleString('de-DE')+' h':'–';
const progress=x=>x.progress.value==null?'–':num(x.progress.value)+' %';
const equip=c=>c.equipmentCheck?num(c.equipmentCheck.filled)+' / '+num(c.equipmentCheck.total):'–';
export function renderManager(state,filters,comparison,profileOpen,selected){
  const all=characterRows(state),rows=characterRows(state,filters),cmp=selectedRows(state,comparison);
  const professions=[...new Map(all.filter(x=>x.c.prof).map(x=>[x.c.prof,x.profession])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'de'));
  const elites=[...new Set(all.filter(x=>!filters.prof||x.c.prof===filters.prof).map(x=>x.elite).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'));
  const cards=rows.map(x=>{const c=x.c,p=c.planner||{},name=E(x.name);return '<article class="card cm-card"><div class="cm-card-head"><div><strong>'+name+'</strong><br><small>'+E(x.profession)+(x.elite?' · '+E(x.elite):'')+'</small></div><button data-cm-favorite="'+name+'" aria-pressed="'+x.favorite+'" aria-label="Favorit: '+name+'">'+(x.favorite?'★':'☆')+'</button></div><div class="cm-stats"><span>Stufe <b>'+num(c.lvl)+'</b></span><span>Spielzeit <b>'+hours(c.age)+'</b></span><span>Weltabschluss <b>'+progress(x)+'</b><small>'+E(x.progress.source)+'</small></span><span>Freie Taschen <b>'+num(c.fr)+' / '+num(c.sl)+'</b></span><span>Rüstung & Schmuck <b>'+equip(c)+'</b></span><span>Rolle <b>'+E(x.role)+'</b></span></div><small>Build: '+E(x.build||'Nicht zugeordnet')+(p.li?' · Low-Intensity (persönlich)':'')+'</small><div class="cm-actions"><button data-profile="'+name+'">Profil öffnen</button><button data-go="'+name+'">Rotation</button><label><input type="checkbox" data-cm-compare="'+name+'"'+(comparison.includes(x.name)?' checked':'')+(comparison.length>=3&&!comparison.includes(x.name)?' disabled':'')+'> Vergleichen</label></div></article>'}).join('');
  const comparisonRows=[['Klasse',x=>E(x.profession)],['Elite-Spezialisierung',x=>E(x.elite||'–')],['Stufe',x=>num(x.c.lvl)],['Spielzeit',x=>hours(x.c.age)],['Weltabschluss',x=>progress(x)+' · '+E(x.progress.source)],['Freie Taschen',x=>num(x.c.fr)+' / '+num(x.c.sl)],['Rüstung & Schmuck',x=>equip(x.c)],['Build',x=>E(x.build||'–')],['Rolle',x=>E(x.role)],['Solo (persönlich)',x=>E(x.c.planner?.solo||RATINGS[0])],['Gruppe (persönlich)',x=>E(x.c.planner?.group||RATINGS[0])],['Low-Intensity (persönlich)',x=>x.c.planner?.li?'Markiert':'Nicht markiert']];
  const table=cmp.length?'<section class="card"><h3>Charaktervergleich ('+cmp.length+'/3)</h3><button data-cm-clear>Auswahl leeren</button><div class="wrap"><table><thead><tr><th>Merkmal</th>'+cmp.map(x=>'<th>'+E(x.name)+'</th>').join('')+'</tr></thead><tbody>'+comparisonRows.map(([label,fn])=>'<tr><th>'+E(label)+'</th>'+cmp.map(x=>'<td>'+fn(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>':'';
  return '<section class="hero"><div><div class="eyebrow">Charaktermanager</div><h2>Deine Charaktere</h2><p>'+all.length+' gespeichert · '+all.filter(x=>x.favorite).length+' Favoriten · '+all.filter(x=>x.c.lvl===80).length+' auf Stufe 80</p><p>API-Daten stammen vom letzten Abruf. Persönliche Bewertungen sind keine automatische Build-Analyse.</p></div><button data-resync>Aktualisieren</button></section><section class="card cm-filters"><label>Name, Klasse oder Build <input id="cm-query" data-cm-filter="query" type="search" value="'+E(filters.query||'')+'" placeholder="Filtern"></label>'+select('prof','Klasse',[['','Alle'],...professions],filters.prof||'')+select('elite','Elite-Spezialisierung',[['','Alle'],...choices(elites)],filters.elite||'')+select('role','Rolle',[['','Alle'],...choices(ROLES)],filters.role||'')+select('sort','Sortieren',[['name','Name A–Z'],['level','Stufe absteigend'],['age','Spielzeit absteigend'],['world','Weltabschluss absteigend']],filters.sort||'name')+'<label><input data-cm-filter="favorites" type="checkbox"'+(filters.favorites?' checked':'')+'> Nur Favoriten</label><button data-cm-reset>Filter zurücksetzen</button></section><p class="mu">'+rows.length+' Treffer · Spielzeit und Ausrüstungscheck nach erneuter Synchronisierung. Bis zu drei Charaktere vergleichen.</p><div class="cm-grid">'+(cards||'<p>Keine passenden Charaktere.</p>')+'</div>'+table+(profileOpen&&selected?'<h2 class="section-title">Profil: '+E(selected)+'</h2><button data-cm-close>Profil schließen</button>':'');
}
export function renderPlanner(name,c){
  const p=c.planner||{},attr=' data-cm-person="'+E(name)+'" ';
  const field=(k,l,values,current)=>'<label>'+E(l)+'<select'+attr+'data-cm-field="'+k+'">'+opt(choices(values),current)+'</select></label>';
  return '<section class="card"><h3>Persönliche Planung</h3><p class="mu">Eigene Einschätzungen; sie verändern keine Daten im Spiel.</p><div class="cm-filters">'+field('role','Rolle',ROLES,role(c))+field('solo','Solo-Eignung',RATINGS,p.solo||RATINGS[0])+field('group','Gruppen-Eignung',RATINGS,p.group||RATINGS[0])+'<label><input type="checkbox"'+attr+'data-cm-field="li"'+(p.li?' checked':'')+'> Low-Intensity</label></div><label>Persönliche Notizen<textarea maxlength="4000"'+attr+'data-cm-field="notes" placeholder="Aufgaben, Ziele, Build-Ideen">'+E(p.notes||'')+'</textarea></label><p class="mu">Wird beim Verlassen des Feldes gespeichert und im JSON-Export mitgesichert.</p></section>';
}
export function renderEquipmentCheck(c){
  const e=c.equipmentCheck;
  if(!e)return '<p class="mu">Ausrüstungscheck: noch keine Daten zur aktiven Vorlage.</p>';
  const labels={Helm:'Helm',Shoulders:'Schulter',Coat:'Brust',Gloves:'Handschuhe',Leggings:'Beine',Boots:'Schuhe',Backpack:'Rücken',Accessory1:'Schmuck 1',Accessory2:'Schmuck 2',Amulet:'Amulett',Ring1:'Ring 1',Ring2:'Ring 2'};
  return '<p><b>Aktive Vorlage – Rüstung & Schmuck: '+equip(c)+'</b><br><small>'+(e.missing.length?'Nicht in der API-Vorlage vorhanden: '+e.missing.map(x=>E(labels[x]||x)).join(', '):'Alle zwölf geprüften Plätze vorhanden.')+' Waffen, Unterwasser-Ausrüstung, Werte und Qualität werden hier nicht bewertet.</small></p>';
}
