import {MODES,LABELS,modesForGroup} from './qol.js';
import {createApi} from '../assets/api.js';
import {loadState,cachedCatalog} from './engine.js';
import {normalizeImport,suggest,entryStatus,groupStats,storeKey,exactProposals,applyProposals} from './sets.js';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const environment=document.documentElement.dataset.environment==='preview'?'preview':'production';
let accounts=[],active='',book=null,pending=null,groupId='',page=0,busy=false,bulk=null;
const catalogs={skins:null,dyes:null};
const status=t=>{$('status').textContent=t};
try{accounts=loadState(localStorage,'nightcrow.collection.'+environment+'.v1').accounts}catch{status('Kontoprofile nicht lesbar.')}
$('account').innerHTML='<option value="">Bitte Konto wählen</option>'+accounts.map(a=>'<option value="'+E(a.id)+'">'+E(a.name)+'</option>').join('');
const account=()=>accounts.find(a=>a.id===active);
const group=()=>book?.groups.find(g=>g.id===groupId);
const save=next=>{localStorage.setItem(storeKey(environment,active),JSON.stringify(normalizeImport(next)));book=next;bulk=null;$('bulk-review').hidden=true};
function changeAccount(){
 active=$('account').value;bulk=null;$('bulk-review').hidden=true;book=null;pending=null;groupId='';page=0;$('confirm').hidden=true;$('search').value='';$('file').value='';
 if(active)try{const raw=localStorage.getItem(storeKey(environment,active));if(raw)book=normalizeImport(JSON.parse(raw));status(book?'Lokales Sammlungsbuch geladen.':'Noch kein Sammlungsbuch für dieses Konto.')}catch{status('Sammlungsbuch nicht lesbar. Import kann es nach Bestätigung ersetzen.')}
 renderGroups();
}
$('account').onchange=changeAccount;
$('file').onchange=async e=>{
 const f=e.target.files[0],target=active;e.target.value='';pending=null;$('confirm').hidden=true;
 if(!f||!target)return;
 try{if(f.size>8*1024*1024)throw Error('Datei zu groß.');const next=normalizeImport(JSON.parse(await f.text()));if(active!==target)return;pending={target,next};$('summary').textContent=next.groups.length+' Gruppen, '+next.groups.reduce((n,g)=>n+g.entries.length,0)+' Einträge. Zielkonto: '+account().name+'. Vorhandenes Sammlungsbuch wird ersetzt.';$('confirm').hidden=false;status('Datei geprüft. Noch nichts gespeichert.')}catch(e){status('Import nicht möglich: '+e.message)}
};
$('apply').onclick=()=>{if(!pending||pending.target!==active)return;try{save(pending.next);pending=null;$('confirm').hidden=true;groupId='';page=0;renderGroups();status('Import gespeichert. API-Zuordnungen und Originalmarkierungen bleiben getrennt.')}catch{status('Speichern fehlgeschlagen. Bisheriges Sammlungsbuch bleibt erhalten.')}};
$('cancel').onclick=()=>{pending=null;$('confirm').hidden=true;status('Import abgebrochen.')};
$('export').onclick=()=>{if(!book)return;const url=URL.createObjectURL(new Blob([JSON.stringify(normalizeImport(book),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='nightcrow-sammlungsbuch.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function renderGroups(){
 const q=$('search').value.trim().toLocaleLowerCase('de-DE'),gs=(book?.groups||[]).filter(g=>(g.name+' '+g.source).toLocaleLowerCase('de-DE').includes(q));
 if(!gs.some(g=>g.id===groupId)){groupId=gs[0]?.id||'';page=0}
 $('group').innerHTML=gs.map(g=>'<option value="'+E(g.id)+'">'+E(g.name+' · '+g.source)+'</option>').join('');$('group').value=groupId;render();
}
function render(){
 const g=group();$('file').disabled=!active;$('export').disabled=!book;$('load').disabled=busy||!g||g.kind==='manual';$('bulk').disabled=busy||!book||!g||!catalogs[g.kind]||catalogs[g.kind].missing!==0;
 if(!g){$('details').textContent='Kein Sammlungsbuch gewählt.';$('entries').innerHTML='';$('page').textContent='';$('prev').disabled=$('next').disabled=true;return}
 const counts=groupStats(g,account()),pages=Math.max(1,Math.ceil(g.entries.length/20));page=Math.max(0,Math.min(page,pages-1));
 $('details').innerHTML='<h3>'+E(g.name)+'</h3><p class="muted">'+E(g.source)+' · '+E(g.notes)+'</p><p>'+counts.owned+' API-freigeschaltet · '+counts.missing+' laut API fehlend · '+counts.unknown+' API-Status unbekannt · '+counts.unmapped+' ohne ID-Zuordnung</p><div class="mode-filters"><small>Beschaffungsbereiche (Zuordnung bearbeitbar):</small>'+MODES.map(m=>'<label><input type="checkbox" data-group-mode="'+m+'" '+(modesForGroup(g).includes(m)?'checked':'')+'> '+LABELS[m]+'</label>').join('')+'</div>';
 $('entries').innerHTML=g.entries.slice(page*20,page*20+20).map(e=>{
 const s=entryStatus(e,account()),label={owned:'API: Freigeschaltet',missing:'API: fehlt (letzter Abruf)',unknown:'API: unbekannt',unmapped:'Keine API-ID zugeordnet'}[s];
 return '<article class="set-entry" data-entry="'+E(e.id)+'"><h3>'+E(e.name)+'</h3><p class="original">Originalmarkierung: '+E(e.mark||'–')+'</p><p>'+E(e.notes)+'</p><p class="'+(s==='owned'?'owned':s==='missing'?'missing':'unknown')+'">'+label+(e.mapping?' · '+E(e.mapping.name)+' (#'+e.mapping.id+')':'')+'</p><div class="controls"><label>Eigene Checkliste<select data-manual><option value="unknown"'+(e.manual==='unknown'?' selected':'')+'>Nicht bewertet</option><option value="done"'+(e.manual==='done'?' selected':'')+'>Erledigt</option><option value="missing"'+(e.manual==='missing'?' selected':'')+'>Offen</option></select></label>'+(e.kind!=='manual'?'<label>Skin-/Farbname oder ID<input data-query type="search" value="'+E(e.query||'')+'"></label><button data-find>Vorschläge prüfen</button>'+(e.mapping?'<button data-unmap>Zuordnung lösen</button>':''):'')+'</div><div class="candidate"></div></article>';
 }).join('');
 $('page').textContent='Seite '+(page+1)+'/'+pages+' · '+g.entries.length+' Originaleinträge';$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
}
function update(id,fn){
 const next=structuredClone(book),e=next.groups.find(g=>g.id===groupId)?.entries.find(e=>e.id===id);if(!e)return;fn(e);
 try{save(next);render();status('Änderung gespeichert.')}catch{status('Speichern fehlgeschlagen.')}
}
$('search').oninput=renderGroups;$('group').onchange=()=>{groupId=$('group').value;page=0;render()};
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('load').onclick=async()=>{const g=group();if(!g||g.kind==='manual'||busy)return;const k=g.kind;busy=true;render();try{const result=await cachedCatalog(createApi({getKey:()=>''}),k,(n,t)=>{$('catalog-status').textContent='Katalog: '+n+'/'+t},sessionStorage,{force:!!catalogs[k]});if(!catalogs[k]||!result.missing||catalogs[k].missing)catalogs[k]=result;$('catalog-status').textContent=result.items.length+' Katalogeinträge, '+result.missing+' fehlen. Vorschläge müssen bestätigt werden.'}catch{$('catalog-status').textContent='Katalogabruf fehlgeschlagen.'}finally{busy=false;render()}};
$('entries').addEventListener('change',ev=>{const el=ev.target,card=el.closest('[data-entry]');if(!card||!el.hasAttribute('data-manual'))return;update(card.dataset.entry,e=>{e.manual=el.value})});
$('entries').addEventListener('click',ev=>{
 const btn=ev.target.closest('button'),card=btn?.closest('[data-entry]');if(!card)return;
 const e=group()?.entries.find(x=>x.id===card.dataset.entry);if(!e)return;
 if(btn.hasAttribute('data-unmap'))return update(e.id,x=>delete x.mapping);
 if(btn.hasAttribute('data-find')){
  const c=catalogs[e.kind],q=card.querySelector('[data-query]').value,box=card.querySelector('.candidate');
  if(!c){box.textContent='Bitte zuerst API-Katalog laden.';return}
  const choices=suggest(e,c.items,q);
  box.replaceChildren();if(!choices.length){box.textContent='Keine eindeutigen Vorschläge. Bitte konkreten Skin-/Farbnamen oder ID suchen.';return}
  for(const item of choices){const b=document.createElement('button');b.textContent=item.name+' (#'+item.id+') – bestätigen';b.onclick=()=>{if(confirm('Diesen API-Eintrag zuordnen? '+item.name))update(e.id,x=>{x.query=q;x.mapping={kind:x.kind,id:item.id,name:item.name}})};box.append(b)}
 }
});
renderGroups();

$('bulk').onclick=()=>{
 const g=group(),c=catalogs[g?.kind];if(!book||!c||c.missing)return;
 const result=exactProposals(book,g.kind,c.items);bulk={target:active,result};
 $('bulk-summary').textContent=result.proposals.length+' eindeutige Namensvorschläge · '+result.ambiguous+' mehrdeutig · '+result.unmatched+' ohne exakten Treffer. Nur unzugeordnete Einträge mit explizitem Suchnamen in allen Gruppen dieser Kategorie.';
 $('bulk-list').replaceChildren();for(const p of result.proposals){const li=document.createElement('li');li.textContent=p.source+' → '+p.item.name+' (#'+p.item.id+')';$('bulk-list').append(li)}
 $('bulk-apply').disabled=!result.proposals.length;$('bulk-review').hidden=false;
};
$('bulk-apply').onclick=()=>{if(!bulk||bulk.target!==active)return;try{const n=bulk.result.proposals.length;save(applyProposals(book,bulk.result.proposals));render();status(n+' geprüfte Vorschläge übernommen.')}catch{status('Speichern fehlgeschlagen.')}};
$('bulk-cancel').onclick=()=>{bulk=null;$('bulk-review').hidden=true};

$('details').addEventListener('change',ev=>{
 const m=ev.target.dataset.groupMode,g=group();if(!g||!MODES.includes(m))return;
 const next=structuredClone(book),target=next.groups.find(x=>x.id===groupId),modes=modesForGroup(target).filter(x=>x!==m);if(ev.target.checked)modes.push(m);target.modes=modes;
 try{save(next);render();status('Beschaffungsbereiche gespeichert.')}catch{status('Speichern fehlgeschlagen.')}
});
