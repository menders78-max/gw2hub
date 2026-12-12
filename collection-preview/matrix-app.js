import {createApi} from '../assets/api.js';
import {loadState} from './engine.js';
import {normalizeImport,entryStatus,storeKey} from './sets.js';
import {MODES,LABELS,matrixColumns,matrixRows,getHidden,modesForGroup} from './qol.js';
import {loadPublicBook,readPublicCache,savePublicCache} from './public-catalog.js';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const env=document.documentElement.dataset.environment==='preview'?'preview':'production',modeKey='nightcrow.collection.modes.'+env;
let accounts=[],privateBook=null,publicData=readPublicCache(sessionStorage),active='',page=0,hidden=getHidden(localStorage,modeKey),visible=[],rows=[],loading=false,publicError='';
try{accounts=loadState(localStorage,'nightcrow.collection.'+env+'.v1').accounts}catch{}
$('account').innerHTML='<option value="">Ohne Konto (Katalog ansehen)</option>'+accounts.map(a=>'<option value="'+E(a.id)+'">'+E(a.name)+'</option>').join('');
if(accounts.length===1)$('account').value=accounts[0].id;
const status=s=>$('status').textContent=s;
const acc=()=>accounts.find(a=>a.id===active);
const isPrivate=()=>$('book-mode').value==='private';
const book=()=>isPrivate()?privateBook:publicData?.book;
$('mode-filters').innerHTML=MODES.map(m=>'<label><input type="checkbox" data-mode="'+m+'" '+(hidden.includes(m)?'':'checked')+'> '+LABELS[m]+'</label>').join('');
$('mode-filters').onchange=e=>{const m=e.target.dataset.mode;if(!MODES.includes(m))return;hidden=hidden.filter(x=>x!==m);if(!e.target.checked)hidden.push(m);try{localStorage.setItem(modeKey,JSON.stringify(hidden))}catch{}page=0;hideDetail();render()};
const hideDetail=()=>{$('detail').hidden=true;$('detail').replaceChildren()};
function loadAccount(){
 active=$('account').value;privateBook=null;page=0;hideDetail();
 try{const raw=active&&localStorage.getItem(storeKey(env,active));if(raw)privateBook=normalizeImport(JSON.parse(raw))}catch{}
 updateSources();
}
function updateSources(){
 const old=$('source').value,sources=[...new Set(book()?.groups.map(g=>g.source)||[])];$('source').innerHTML=sources.map(s=>'<option value="'+E(s)+'">'+E(s)+'</option>').join('');
 if(sources.includes(old))$('source').value=old;
 else if(!isPrivate()&&sources.includes('Waffen – API-Sammlungen'))$('source').value='Waffen – API-Sammlungen';
 page=0;render();
}
function render(){
 const groups=matrixColumns((book()?.groups||[]).filter(g=>g.source===$('source').value),$('search').value,hidden),pages=Math.max(1,Math.ceil(groups.length/8));page=Math.max(0,Math.min(page,pages-1));visible=groups.slice(page*8,page*8+8);rows=matrixRows(visible);
 $('page').textContent=groups.length+' Gruppen · '+(page+1)+'/'+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;$('refresh-public').disabled=loading||isPrivate();
 if(isPrivate())status(privateBook?'Persönliches Sammlungsbuch. Unbekannte Herkunft bleibt sichtbar.':'Für dieses Konto ist kein privater Import vorhanden. Öffentlicher Katalog ist ohne Import verfügbar.');
 else if(!loading)status((publicData?publicData.verified+' API-Sammlungen · '+publicData.suggested+' Namensvorschläge · '+publicData.missing+' Skin-IDs ohne Details · '+publicData.errors+' Fehler bei Erfolgsabrufen. ':'')+(publicError||(!publicData?'Öffentlicher Katalog noch nicht geladen.':'Herkunft unbekannt bleibt sichtbar. Kein vollständiger Set-Katalog.')));
 $('matrix').innerHTML=!visible.length?'<p>'+(loading&&!isPrivate()?'Öffentlicher Katalog wird geladen …':'Keine passenden Gruppen.')+'</p>':'<table class="matrix"><thead><tr><th>Typ / Eintrag</th>'+visible.map(g=>{const n=g.entries.filter(e=>entryStatus(e,acc())==='owned').length,known=!!acc()?.skins&&g.kind==='skins';return '<th>'+E(g.name)+'<br><small>'+E(modesForGroup(g).map(m=>LABELS[m]).join(', ')||'Herkunft offen')+'</small><br><small>'+(known?n:'–')+'/'+g.entries.length+' Einträge</small></th>'}).join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+E(r.name)+'</td>'+r.cells.map((cell,j)=>'<td class="matrix-cell">'+(cell.length?cell.map((e,k)=>{const s=entryStatus(e,acc());return '<button class="'+(s==='unmapped'?'unknown':s)+(e.manual==='done'?' manual-done':e.manual==='missing'?' manual-open':'')+'" data-row="'+i+'" data-col="'+j+'" data-entry="'+k+'" title="'+E(e.mapping?.name||e.mark||e.name)+'">'+({owned:'✓',missing:'–',unknown:'?',unmapped:'○'}[s])+'</button>'}).join(' '):'·')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
async function refresh(){
 if(loading)return;loading=true;publicError='';hideDetail();render();status('Öffentliche GW2-Daten werden geladen …');
 try{const result=await loadPublicBook(createApi({getKey:()=>''}),s=>{if(!isPrivate())status(s)});publicData=result;savePublicCache(sessionStorage,result)}
 catch{publicError='Öffentlicher Abruf fehlgeschlagen. Erneut laden; vorhandene Daten bleiben erhalten.'}
 finally{loading=false;updateSources()}
}
$('account').onchange=loadAccount;$('book-mode').onchange=()=>{hideDetail();updateSources();if(!isPrivate()&&!publicData&&!loading)refresh()};$('refresh-public').onclick=refresh;
$('source').onchange=()=>{page=0;hideDetail();render()};$('search').oninput=()=>{page=0;hideDetail();render()};$('prev').onclick=()=>{page--;hideDetail();render()};$('next').onclick=()=>{page++;hideDetail();render()};
$('matrix').onclick=ev=>{
 const b=ev.target.closest('button[data-entry]');if(!b)return;const g=visible[+b.dataset.col],e=rows[+b.dataset.row]?.cells[+b.dataset.col]?.[+b.dataset.entry];if(!g||!e)return;
 const detail=$('detail');detail.hidden=false;detail.innerHTML='<h2>'+E(g.name)+' · '+E(e.name)+'</h2><p>'+E(e.notes||g.notes)+'</p><p>Skin: '+E(e.mapping?.name||'nicht zugeordnet')+(e.mapping?' (#'+e.mapping.id+')':'')+'</p><p>API-Status: '+E({owned:'Freigeschaltet',missing:'Fehlt laut letztem Abruf',unknown:'Unbekannt',unmapped:'Nicht zugeordnet'}[entryStatus(e,acc())])+'</p>';
 if(isPrivate()){
  const targetAccount=active;detail.innerHTML+='<p>Originalmarkierung: '+E(e.mark||'–')+'</p><label>Manueller Status<select id="manual"><option value="unknown">Nicht bewertet</option><option value="done">Erledigt</option><option value="missing">Offen</option></select></label>';
  $('manual').value=e.manual;$('manual').onchange=()=>{if(!isPrivate()||active!==targetAccount)return;try{const next=structuredClone(privateBook),target=next.groups.find(x=>x.id===g.id)?.entries.find(x=>x.id===e.id);if(!target)return;target.manual=$('manual').value;localStorage.setItem(storeKey(env,active),JSON.stringify(normalizeImport(next)));privateBook=next;render();status('Manueller Status gespeichert.')}catch{status('Speichern fehlgeschlagen.')}};
 }
 detail.scrollIntoView({block:'nearest'});
};
loadAccount();if(!publicData)refresh();
