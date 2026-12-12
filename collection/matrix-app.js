import {loadState} from './engine.js';
import {normalizeImport,entryStatus,storeKey} from './sets.js';
import {MODES,LABELS,matrixColumns,matrixRows,getHidden,modesForGroup} from './qol.js';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const env=document.documentElement.dataset.environment==='preview'?'preview':'production',modeKey='nightcrow.collection.modes.'+env;
let accounts=[],book=null,active='',page=0,hidden=getHidden(localStorage,modeKey),visible=[],rows=[];
try{accounts=loadState(localStorage,'nightcrow.collection.'+env+'.v1').accounts}catch{}
$('account').innerHTML='<option value="">Konto wählen</option>'+accounts.map(a=>'<option value="'+E(a.id)+'">'+E(a.name)+'</option>').join('');
const status=s=>$('status').textContent=s;
const acc=()=>accounts.find(a=>a.id===active);
$('mode-filters').innerHTML=MODES.map(m=>'<label><input type="checkbox" data-mode="'+m+'" '+(hidden.includes(m)?'':'checked')+'> '+LABELS[m]+'</label>').join('');
$('mode-filters').onchange=e=>{const m=e.target.dataset.mode;if(!MODES.includes(m))return;hidden=hidden.filter(x=>x!==m);if(!e.target.checked)hidden.push(m);try{localStorage.setItem(modeKey,JSON.stringify(hidden))}catch{}page=0;render()};
function load(){
 active=$('account').value;book=null;page=0;$('detail').hidden=true;
 try{const raw=active&&localStorage.getItem(storeKey(env,active));if(raw)book=normalizeImport(JSON.parse(raw))}catch{status('Sammlungsbuch nicht lesbar.')}
 const sources=[...new Set(book?.groups.map(g=>g.source)||[])];$('source').innerHTML=sources.map(s=>'<option value="'+E(s)+'">'+E(s)+'</option>').join('');
 const preferred=sources.find(s=>s.includes('Waffen-Sets_(klein)'));if(preferred)$('source').value=preferred;render();
}
function render(){
 const groups=matrixColumns((book?.groups||[]).filter(g=>g.source===$('source').value),$('search').value,hidden),pages=Math.max(1,Math.ceil(groups.length/8));page=Math.max(0,Math.min(page,pages-1));visible=groups.slice(page*8,page*8+8);rows=matrixRows(visible);
 $('page').textContent=groups.length+' Gruppen · '+(page+1)+'/'+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
 status(book?'Herkunft unbekannt bleibt sichtbar. Quellenfilter blenden nur zugeordnete Beschaffungsbereiche aus.':'Bitte Konto wählen und unter Import ein Sammlungsbuch laden.');
 $('matrix').innerHTML=!visible.length?'<p>Keine passenden Gruppen.</p>':'<table class="matrix"><thead><tr><th>Typ / Eintrag</th>'+visible.map(g=>'<th>'+E(g.name)+'<br><small>'+E(modesForGroup(g).map(m=>LABELS[m]).join(', ')||'Herkunft offen')+'</small></th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+E(r.name)+'</td>'+r.cells.map((cell,j)=>'<td class="matrix-cell">'+(cell.length?cell.map((e,k)=>{const s=entryStatus(e,acc());return '<button class="'+(s==='unmapped'?'unknown':s)+(e.manual==='done'?' manual-done':e.manual==='missing'?' manual-open':'')+'" data-row="'+i+'" data-col="'+j+'" data-entry="'+k+'" title="'+E(e.mark||'')+'">'+({owned:'✓',missing:'–',unknown:'?',unmapped:'○'}[s])+'</button>'}).join(' '):'·')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
$('account').onchange=load;$('source').onchange=()=>{page=0;$('detail').hidden=true;render()};$('search').oninput=()=>{page=0;render()};$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('matrix').onclick=ev=>{
 const b=ev.target.closest('button[data-entry]');if(!b)return;const g=visible[+b.dataset.col],e=rows[+b.dataset.row]?.cells[+b.dataset.col]?.[+b.dataset.entry];if(!g||!e)return;
 const detail=$('detail');detail.hidden=false;detail.innerHTML='<h2>'+E(g.name)+' · '+E(e.name)+'</h2><p>Originalmarkierung: '+E(e.mark||'–')+'</p><p>'+E(e.notes||g.notes)+'</p><p>API: '+E(e.mapping?.name||'nicht zugeordnet')+'</p><label>Manueller Status<select id="manual"><option value="unknown">Nicht bewertet</option><option value="done">Erledigt</option><option value="missing">Offen</option></select></label>';
 $('manual').value=e.manual;$('manual').onchange=()=>{try{const next=structuredClone(book),target=next.groups.find(x=>x.id===g.id)?.entries.find(x=>x.id===e.id);if(!target)return;target.manual=$('manual').value;localStorage.setItem(storeKey(env,active),JSON.stringify(normalizeImport(next)));book=next;render();status('Manueller Status gespeichert.')}catch{status('Speichern fehlgeschlagen.')}};
 detail.scrollIntoView({block:'nearest'});
};
render();
