import {createApi} from '../assets/api.js';
import {loadState} from './engine.js';
import {normalizeImport,entryStatus,storeKey} from './sets.js';
import {MODES,LABELS,matrixColumns,matrixRows,getHidden,modesForGroup} from './qol.js';
import {loadPublicBook,readPublicCache,savePublicCache} from './public-catalog.js';
import {missingSkins,parseItemIds,procurement,coin} from './procurement.js';
import {beginScan,scanNext,accountMaterials,recipesFor} from './crafting.js';
import {buildAdvisor} from './advisor.js';
import {loadEconomy,recipeReadiness,currencyRequirements} from './economy.js';
import {recipeGraph,expandPlan} from './advanced-crafting.js';
import {emptyPlan,normalizePlan,planKey,groupKey,progress,rankGroups,addShopping,shoppingSummary,goldBudget} from './planning.js';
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
let procGroup=null,procEpoch=0,plan=emptyPlan(),planBroken=false,procRows=[],procAt=0;
let scan=null,scanBusy=false,stock=null,craftEpoch=0,craftItem=null,materialEpoch=0;
let economy=null,economyEpoch=0,economyBusy=false;
let advancedEpoch=0,advancedGraph=null,advancedGraphRecipe=null;
const hideDetail=()=>{$('detail').hidden=true;$('detail').replaceChildren();$('procurement').hidden=true;procGroup=null;procRows=[];procEpoch++;scan=null;scanBusy=false;craftEpoch++;advancedEpoch++;advancedGraph=null;materialEpoch++;stock=null;craftItem=null;$('material-key').value='';$('craft').hidden=true};
function loadAccount(){
 active=$('account').value;privateBook=null;page=0;hideDetail();economy=null;economyEpoch++;economyBusy=false;$('economy-key').value='';$('economy-item').value='';$('economy-stock').replaceChildren();renderEconomy();plan=emptyPlan();planBroken=false;
 if(active)try{const raw=localStorage.getItem(planKey(env,active));if(raw)plan=normalizePlan(JSON.parse(raw))}catch{planBroken=true}
 $('plan-budget').value=plan.budget===null?'':String(plan.budget/10000);renderShopping();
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
 renderAdvisor();
 const groups=rankGroups(matrixColumns((book()?.groups||[]).filter(g=>g.source===$('source').value),$('search').value,hidden),acc(),plan,{sort:$('plan-sort').value,only:$('plan-filter').value,priv:isPrivate()}),pages=Math.max(1,Math.ceil(groups.length/8));page=Math.max(0,Math.min(page,pages-1));visible=groups.slice(page*8,page*8+8);rows=matrixRows(visible);
 $('page').textContent=groups.length+' Gruppen · '+(page+1)+'/'+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;$('refresh-public').disabled=loading||isPrivate();
 if(isPrivate())status(privateBook?'Persönliches Sammlungsbuch. Unbekannte Herkunft bleibt sichtbar.':'Für dieses Konto ist kein privater Import vorhanden. Öffentlicher Katalog ist ohne Import verfügbar.');
 else if(!loading)status((publicData?publicData.verified+' API-Sammlungen · '+publicData.suggested+' Namensvorschläge · '+publicData.missing+' Skin-IDs ohne Details · '+publicData.errors+' Fehler bei Erfolgsabrufen. ':'')+(publicError||(!publicData?'Öffentlicher Katalog noch nicht geladen.':'Herkunft unbekannt bleibt sichtbar. Kein vollständiger Set-Katalog.')));
 $('matrix').innerHTML=!visible.length?'<p>'+(loading&&!isPrivate()?'Öffentlicher Katalog wird geladen …':'Keine passenden Gruppen.')+'</p>':'<table class="matrix"><thead><tr><th>Typ / Eintrag</th>'+visible.map(g=>{const s=progress(g,acc()),fav=plan.favorites.includes(groupKey(g,isPrivate()));return '<th>'+E(g.name)+'<br><small>'+E(modesForGroup(g).map(m=>LABELS[m]).join(', ')||'Herkunft offen')+'</small><br><small>'+(s.unknown===s.total?'–':s.owned)+'/'+s.total+' Einträge · '+s.missing+' fehlen'+(s.unknown?' · '+s.unknown+' offen/unbekannt':'')+'</small><br><button data-fav="'+E(g.id)+'" '+(!active||planBroken?'disabled':'')+' aria-pressed="'+fav+'" aria-label="Favorit">'+(fav?'★':'☆')+'</button> <button data-proc="'+E(g.id)+'">Beschaffung</button></th>'}).join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr><td>'+E(r.name)+'</td>'+r.cells.map((cell,j)=>'<td class="matrix-cell">'+(cell.length?cell.map((e,k)=>{const s=entryStatus(e,acc());return '<button class="'+(s==='unmapped'?'unknown':s)+(e.manual==='done'?' manual-done':e.manual==='missing'?' manual-open':'')+'" data-row="'+i+'" data-col="'+j+'" data-entry="'+k+'" title="'+E(e.mapping?.name||e.mark||e.name)+'">'+({owned:'✓',missing:'–',unknown:'?',unmapped:'○'}[s])+'</button>'}).join(' '):'·')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
async function refresh(){
 if(loading)return;loading=true;publicError='';hideDetail();render();status('Öffentliche GW2-Daten werden geladen …');
 try{const result=await loadPublicBook(createApi({getKey:()=>''}),s=>{if(!isPrivate())status(s)},sessionStorage,!!publicData);publicData=result;savePublicCache(sessionStorage,result)}
 catch{publicError='Öffentlicher Abruf fehlgeschlagen. Erneut laden; vorhandene Daten bleiben erhalten.'}
 finally{loading=false;updateSources()}
}
$('account').onchange=loadAccount;$('book-mode').onchange=()=>{hideDetail();updateSources();if(!isPrivate()&&!publicData&&!loading)refresh()};$('refresh-public').onclick=refresh;
$('source').onchange=()=>{page=0;hideDetail();render()};$('search').oninput=()=>{page=0;hideDetail();render()};$('prev').onclick=()=>{page--;hideDetail();render()};$('next').onclick=()=>{page++;hideDetail();render()};
$('matrix').onclick=ev=>{
 const fb=ev.target.closest('button[data-fav]');if(fb){const g=visible.find(x=>x.id===fb.dataset.fav);if(g){const k=groupKey(g,isPrivate()),next=normalizePlan(plan);next.favorites=next.favorites.includes(k)?next.favorites.filter(x=>x!==k):[...next.favorites,k];persistPlan(next);render()}return}
 const pb=ev.target.closest('button[data-proc]');if(pb){const g=visible.find(x=>x.id===pb.dataset.proc);if(g)openProc(g);return}
 const b=ev.target.closest('button[data-entry]');if(!b)return;const g=visible[+b.dataset.col],e=rows[+b.dataset.row]?.cells[+b.dataset.col]?.[+b.dataset.entry];if(!g||!e)return;
 const detail=$('detail');detail.hidden=false;detail.innerHTML='<h2>'+E(g.name)+' · '+E(e.name)+'</h2><p>'+E(e.notes||g.notes)+'</p><p>Skin: '+E(e.mapping?.name||'nicht zugeordnet')+(e.mapping?' (#'+e.mapping.id+')':'')+'</p><p>API-Status: '+E({owned:'Freigeschaltet',missing:'Fehlt laut letztem Abruf',unknown:'Unbekannt',unmapped:'Nicht zugeordnet'}[entryStatus(e,acc())])+'</p>';
 if(isPrivate()){
  const targetAccount=active;detail.innerHTML+='<p>Originalmarkierung: '+E(e.mark||'–')+'</p><label>Manueller Status<select id="manual"><option value="unknown">Nicht bewertet</option><option value="done">Erledigt</option><option value="missing">Offen</option></select></label>';
  $('manual').value=e.manual;$('manual').onchange=()=>{if(!isPrivate()||active!==targetAccount)return;try{const next=structuredClone(privateBook),target=next.groups.find(x=>x.id===g.id)?.entries.find(x=>x.id===e.id);if(!target)return;target.manual=$('manual').value;localStorage.setItem(storeKey(env,active),JSON.stringify(normalizeImport(next)));privateBook=next;render();status('Manueller Status gespeichert.')}catch{status('Speichern fehlgeschlagen.')}};
 }
 detail.scrollIntoView({block:'nearest'});
};


const wikiLink=name=>'https://wiki-de.guildwars2.com/index.php?search='+encodeURIComponent(name);
function openProc(g){
 procGroup=g;procEpoch++;procAt=0;$('material-load').disabled=false;scan=null;scanBusy=false;stock=null;craftItem=null;craftEpoch++;materialEpoch++;$('craft').hidden=true;$('scan-items').disabled=false;$('scan-status').textContent='Optional: schrittweise Suche nach expliziten Skin-Verknüpfungen im öffentlichen Gegenstandskatalog.';$('material-key').value='';$('proc-add').disabled=!active||planBroken||!acc()?.skins;$('procurement').hidden=false;$('proc-ids').value='';$('proc-load').disabled=false;
 const skins=missingSkins(g,acc());
 $('proc-title').textContent=g.name+' · '+skins.length+(acc()?.skins?' fehlende, zugeordnete Skins':' zugeordnete Skins (Freischaltungsstatus unbekannt)');
 $('proc-status').textContent=skins.length?'Wiki-Quellen sind sofort verfügbar. Gegenstands-IDs aus Sammlungserfolgen werden beim Prüfen automatisch herangezogen, weitere können ergänzt werden.':'Keine fehlenden zugeordneten Skins gefunden. Unzugeordnete Einträge sind nicht enthalten.';
 renderProc(skins.map(s=>({...s,options:[]})));
 $('procurement').scrollIntoView({block:'nearest'});
}
function renderProc(rows){procRows=rows;
 $('proc-results').innerHTML=rows.length?'<div class="matrix-wrap"><table class="matrix"><thead><tr><th>Skin</th><th>Verknüpfte Gegenstände / Handelsposten</th><th>Beschaffungsquelle</th></tr></thead><tbody>'+rows.map(s=>'<tr><td>'+E(s.name)+'<br><small>#'+s.id+' · '+(s.status==='missing'?'Fehlt':'Unbekannt')+'</small></td><td>'+ (s.options.length?s.options.map(c=>'<div><a target="_blank" rel="noopener noreferrer" href="'+E(wikiLink(c.name))+'">'+E(c.name)+'</a> (#'+c.id+')<br><small>Sofortkauf: '+E(coin(c.sell))+' · Kaufangebot: '+E(coin(c.buy))+(c.skins.length>1?' · mehrere Skin-Verknüpfungen, Freischaltumfang prüfen':'')+'</small><br><button data-craft-item="'+c.id+'" data-craft-skin="'+s.id+'">Handwerk prüfen</button>'+(s.status==='missing'&&c.sell!==null&&active&&!planBroken?'<br><button data-quote-skin="'+s.id+'" data-quote-item="'+c.id+'">Mit Preis vormerken</button>':'')+'</div>').join('<hr>'):'Noch kein verknüpfter Gegenstand mit Preisprüfung')+'</td><td><a target="_blank" rel="noopener noreferrer" href="'+E(wikiLink(s.name))+'">Im GW2-Wiki suchen</a></td></tr>').join('')+'</tbody></table></div>':'<p>Keine passenden Skins.</p>';
}
$('proc-load').onclick=async()=>{
 if(!procGroup||scanBusy)return;let ids;try{ids=parseItemIds($('proc-ids').value)}catch(e){$('proc-status').textContent=e.message;return}
 const epoch=++procEpoch,g=procGroup,account=acc();$('proc-load').disabled=true;$('proc-status').textContent='Gegenstände und Handelspostenangebote werden geprüft …';
 try{const r=await procurement(createApi({getKey:()=>''}),g,account,[...new Set([...ids,...(scan?.matches||[])])]);if(epoch!==procEpoch)return;procAt=r.at;renderProc(r.rows);$('proc-status').textContent=r.checked+' Gegenstands-IDs geprüft · '+r.rows.filter(x=>x.options.some(c=>c.sell!==null)).length+' Skins mit einem bekannten Sofortkaufangebot · '+r.itemErrors+' Gegenstandsdetails fehlen · '+r.priceUnknown+' Preisantworten fehlen'+(r.achievementError?' · Erfolg nicht abrufbar':'')+(r.capped?' · Abruf auf 400 IDs begrenzt':'')+' · '+new Date(r.at).toLocaleString('de-DE')+'. Keine vollständige Preissuche.'}
 catch{if(epoch===procEpoch)$('proc-status').textContent='Abruf fehlgeschlagen. Wiki-Quellen bleiben verfügbar.'}
 finally{if(epoch===procEpoch)$('proc-load').disabled=false}
};

function persistPlan(next,replace=false){
 if(!active||planBroken&&!replace)return false;
 try{const valid=normalizePlan(next);localStorage.setItem(planKey(env,active),JSON.stringify(valid));plan=valid;planBroken=false;renderShopping();renderAdvisor();renderEconomy();return true}catch{$('plan-status').textContent='Speichern fehlgeschlagen. Bisheriger Plan bleibt erhalten.';return false}
}
function renderShopping(){
 const s=shoppingSummary(plan,acc());for(const id of ['budget-save','plan-budget','plan-export'])$(id).disabled=!active||planBroken;$('plan-import').disabled=!active;
 $('plan-status').textContent=!active?'Bitte synchronisiertes Konto wählen.':planBroken?'Plan konnte nicht gelesen werden; nur Wiederherstellung möglich.':s.open+' offen · '+s.unpriced+' ohne Preis · '+s.unknown+' Status unbekannt · Preis-Zwischensumme: '+coin(s.sum)+(s.budget===null?'':' · Budget '+coin(s.budget)+(s.over?' überschritten':' (nur bekannte Preise)'))+(s.stale?' · '+s.stale+' Preise älter als 1 Stunde':'')+(s.duplicateItems?' · gleicher Gegenstand mehrfach gewählt, Freischaltumfang prüfen':'');
 $('shopping').innerHTML=s.rows.length?'<div class="matrix-wrap"><table class="matrix"><thead><tr><th>Skin</th><th>Status</th><th>Preis-Momentaufnahme</th><th></th></tr></thead><tbody>'+s.rows.map(x=>'<tr><td>'+E(x.name)+' (#'+x.id+')</td><td>'+({owned:'Freigeschaltet',missing:'Fehlt',unknown:'Unbekannt'}[x.status])+'</td><td>'+(x.quote?E(x.quote.name)+' · '+E(coin(x.quote.price))+'<br><small>'+E(new Date(x.quote.at).toLocaleString('de-DE'))+'</small>':'–')+'</td><td><button data-remove-skin="'+x.id+'" '+(planBroken?'disabled':'')+'>Entfernen</button></td></tr>').join('')+'</tbody></table></div>':'<p class="muted">Noch keine Skins vorgemerkt.</p>';
}
$('plan-filter').onchange=$('plan-sort').onchange=()=>{page=0;hideDetail();render()};
$('budget-save').onclick=()=>{try{const next=normalizePlan(plan);next.budget=goldBudget($('plan-budget').value);persistPlan(next)}catch(e){$('plan-status').textContent=e.message}};
$('shopping').onclick=e=>{const b=e.target.closest('button[data-remove-skin]');if(!b)return;persistPlan({...plan,shopping:plan.shopping.filter(x=>x.id!==Number(b.dataset.removeSkin))})};
$('proc-add').onclick=()=>{if(procGroup&&active)persistPlan(addShopping(plan,missingSkins(procGroup,acc())))};
$('proc-results').onclick=e=>{const cb=e.target.closest('button[data-craft-item]');if(cb){const s=procRows.find(x=>x.id===Number(cb.dataset.craftSkin)),c=s?.options.find(x=>x.id===Number(cb.dataset.craftItem));if(c){craftItem=c;$('craft').hidden=false;$('material-status').textContent=stock?'Materiallager geladen (nur diese Ansicht).':economy?.completeStock?'Vollständiger Kontoreserven-Abruf als Grundlage; ggf. Umlagerung nötig.':'Kein vollständiger Bestand geladen.';runCraft();$('craft').scrollIntoView({block:'nearest'})}return}const b=e.target.closest('button[data-quote-skin]');if(!b||!procGroup||!active||!procAt)return;const s=procRows.find(x=>x.id===Number(b.dataset.quoteSkin)),c=s?.options.find(x=>x.id===Number(b.dataset.quoteItem));if(!s||s.status!=='missing'||!c||c.sell===null)return;const next=addShopping(plan,[s]),row=next.shopping.find(x=>x.id===s.id);if(!row)return;row.quote={item:c.id,name:c.name,price:c.sell,at:procAt};persistPlan(next)};
$('plan-export').onclick=()=>{if(!active||planBroken)return;const data={format:'nightcrow.collection.plan.v1',account:active,plan:normalizePlan(plan)},url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='nightcrow-sammlungsplan.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('plan-import').onchange=async e=>{const file=e.target.files[0],target=active;e.target.value='';if(!file||!target)return;try{if(file.size>8*1024*1024)throw Error('Datei zu groß');const x=JSON.parse(await file.text());if(x.format!=='nightcrow.collection.plan.v1'||x.account!==target||active!==target)throw Error('Plan gehört zu einem anderen Konto');const next=normalizePlan(x.plan);if(confirm('Plan des ausgewählten Kontos ersetzen?')&&active===target&&persistPlan(next,true)){$('plan-budget').value=plan.budget===null?'':String(plan.budget/10000);render()}}catch(e){$('plan-status').textContent='Import fehlgeschlagen: '+e.message}};

$('scan-items').onclick=async()=>{
 if(!procGroup||scanBusy||$('proc-load').disabled)return;const epoch=procEpoch,g=procGroup,request=createApi({getKey:()=>''}),wanted=missingSkins(g,acc()).map(x=>x.id);
 if(!wanted.length){$('scan-status').textContent='Keine gesuchten Skin-IDs.';return}
 scanBusy=true;$('scan-items').disabled=true;$('proc-load').disabled=true;
 try{
  const start=scan||beginScan(await request('/v2/items',0));if(epoch!==procEpoch)return;
  const next=await scanNext(request,start,wanted,1000,(n,t)=>{if(epoch===procEpoch)$('scan-status').textContent=n+' / '+t+' IDs durchsucht …'});
  if(epoch!==procEpoch)return;scan=next;
  $('scan-status').textContent=scan.cursor+' / '+scan.ids.length+' IDs geprüft · '+scan.matches.length+' verknüpfte Gegenstände · '+scan.failed+' ohne Details. '+(scan.cursor===scan.ids.length?'Katalogdurchlauf beendet.':'Weitere Blöcke können geprüft werden.')+' Jetzt Gegenstände und Preise prüfen.';
 }catch{if(epoch===procEpoch)$('scan-status').textContent='Katalogsuche fehlgeschlagen; bisherigen Fortschritt behalten.'}
 finally{if(epoch===procEpoch){scanBusy=false;$('proc-load').disabled=false;$('scan-items').disabled=!!scan&&scan.cursor>=scan.ids.length}}
};
async function runCraft(){
 if(!craftItem)return;const epoch=++craftEpoch,item=craftItem;
 advancedEpoch++;advancedGraph=null;$('advanced-load').disabled=false;$('advanced-results').replaceChildren();$('advanced-status').textContent='';$('advanced-recipe').innerHTML='<option value="">Automatische Auswahl</option>';
 $('craft-status').textContent='Rezepte und Zutatenpreise werden geprüft …';$('craft-results').replaceChildren();
 try{
  const r=await recipesFor(createApi({getKey:()=>''}),item.id,stock??(economy?.completeStock?economy.stock:null));if(epoch!==craftEpoch)return;
  $('advanced-recipe').innerHTML='<option value="">Automatische Auswahl</option>'+r.recipes.map(x=>'<option value="'+x.id+'">Rezept #'+x.id+'</option>').join('');
  $('craft-status').textContent=item.name+' · '+r.total+' Rezept-IDs · '+r.missing+' nicht auswertbar'+(r.limited?' · erste 20 geprüft':'')+' · '+new Date(r.at).toLocaleString('de-DE');
  $('craft-results').innerHTML='<p>Sofortkauf des Gegenstands: '+E(coin(item.sell))+'</p>'+(r.recipes.map(x=>{const a=x.estimate;return '<section class="card"><h3>Rezept #'+x.id+'</h3><p>'+E(x.disciplines.join(', '))+' · Stufe '+E(x.rating??'–')+' · ergibt '+a.output+' Stück</p><p>Alle direkten Zutaten kaufen (Schätzung): '+E(coin(a.full))+' · Zukauf nach gewähltem Bestand: '+E(coin(a.cash))+'</p>'+readinessHtml(x)+'<p class="muted">'+(a.full===null?'Keine vollständige Kostenangabe (Preis, Menge oder Sonderzutat fehlt). ':'')+(a.extra?'Zusätzliche Gildenzutaten. ':'')+'Kein automatischer Nachweis, dass das Rezept herstellbar oder günstiger ist.</p><div class="matrix-wrap"><table class="matrix"><thead><tr><th>Zutat</th><th>Benötigt</th><th>Bestand</th><th>Zukauf</th><th>Stückpreis</th></tr></thead><tbody>'+a.rows.map(y=>'<tr><td>'+E(y.name)+'</td><td>'+y.count+'</td><td>'+E(y.have??'–')+'</td><td>'+E(y.need??'–')+'</td><td>'+E(coin(y.unit))+'</td></tr>').join('')+'</tbody></table></div></section>'}).join('')||'<p>Kein auswertbares Rezept gefunden.</p>');
 }catch{if(epoch===craftEpoch)$('craft-status').textContent='Rezeptabruf fehlgeschlagen.'}
}
$('material-load').onclick=async()=>{
 const expected=active,epoch=++materialEpoch;let token=$('material-key').value.trim();$('material-key').value='';
 if(!expected||!token){$('material-status').textContent='Konto wählen und API-Key eingeben.';return}
 $('material-load').disabled=true;$('material-status').textContent='Materiallager wird geprüft …';
 try{const r=await accountMaterials(createApi({getKey:()=>token}),expected);if(epoch!==materialEpoch||active!==expected)return;stock=r.stock;$('material-status').textContent='Materiallager geladen: '+new Date(r.at).toLocaleString('de-DE')+' · nur Arbeitsspeicher.';runCraft()}
 catch(e){if(epoch===materialEpoch)$('material-status').textContent=e.message==='API-Key gehört nicht zum gewählten Konto.'?e.message:'Materiallager nicht abrufbar. Berechtigung inventories prüfen.'}
 finally{token='';if(epoch===materialEpoch)$('material-load').disabled=false}
};
$('material-clear').onclick=()=>{materialEpoch++;$('material-load').disabled=false;stock=null;$('material-key').value='';$('material-status').textContent='Materialdaten verworfen.';runCraft()};

let recommendations=[];
function renderAdvisor(){
 const select=$('advisor-partner'),prior=select.value;
 select.innerHTML='<option value="">Kein Vergleich</option>'+accounts.filter(a=>a.id!==active&&a.skins).map(a=>'<option value="'+E(a.id)+'">'+E(a.name)+'</option>').join('');
 if(accounts.some(a=>a.id===prior&&a.id!==active&&a.skins))select.value=prior;
 const partner=accounts.find(a=>a.id===select.value&&a.id!==active);
 const mode=$('advisor-mode').value;
 const groups=matrixColumns(book()?.groups||[],'',hidden);
 recommendations=buildAdvisor(groups,acc(),plan,partner,{mode,privateBook:isPrivate(),includeSuggestions:$('advisor-suggestions').checked});
 const date=a=>a?.skins?.at?new Date(a.skins.at).toLocaleString('de-DE'):'unbekannt';
 const fmt=v=>v===null?'Unbekannt':coin(v);
 $('advisor-status').textContent=!acc()?.skins?'Bitte zuerst Konto mit Garderobenfreischaltungen synchronisieren.':!book()?'Sammlungsbuch noch nicht geladen.':mode==='duo'&&!partner?'Bitte zweites synchronisiertes Konto auswählen.':mode==='budget'&&plan.budget===null?'Bitte zuerst ein Goldbudget in der Einkaufsliste speichern.':recommendations.length+' Vorschläge (maximal 20) · Kontostand '+date(acc())+(partner?' · Vergleich '+date(partner):'')+(!isPrivate()&&(publicData?.missing||publicData?.errors)?' · öffentlicher Katalog teilweise unvollständig':'')+' · '+(recommendations.length?'Nur bekannte Einträge.':'Keine passenden Ziele mit den vorhandenen Daten.');
 $('advisor-results').innerHTML=recommendations.map((r,i)=>{
  const price=r.estimate===null?(r.quoted?'Teilbetrag: '+fmt(r.sum)+' ('+r.quoted+'/'+r.missing.length+' Preise)':'Keine aktuellen gespeicherten Preise'):'Geschätzter Gesamtbetrag: '+fmt(r.estimate);
  return '<article class="card"><h3>'+E(r.group.name)+'</h3><small>'+E(r.group.source)+(r.suggested?' · unbestätigt':'')+'</small><p>'+r.owned+'/'+r.total+' bekannte Skins · '+r.missing.length+' fehlen'+(r.unknown?' · '+r.unknown+' ohne Zuordnung / nicht als Skin bewertet':'')+'</p><p>'+E(price)+(r.within===true?' · im gesetzten Budget':r.within===false?' · über Budget':'')+(r.repeated?' · Gegenstandsüberschneidung prüfen':'')+'</p>'+(r.common!==null?'<p>'+r.common.length+' euch beiden fehlend'+(r.common.length?': '+E(r.common.slice(0,5).map(x=>x.name).join(', '))+(r.common.length>5?' …':''):'')+'</p>':'')+'<ul>'+r.missing.slice(0,6).map(s=>'<li>'+E(s.name)+'</li>').join('')+(r.missing.length>6?'<li>…</li>':'')+'</ul><button data-advisor-proc="'+i+'">Beschaffung prüfen</button> <button data-advisor-add="'+i+'" '+(!active||planBroken?'disabled':'')+'>Für mich vormerken</button></article>'
 }).join('')||'<p class="muted">Keine Vorschläge für diese Auswahl.</p>';
}
$('advisor-mode').onchange=$('advisor-partner').onchange=$('advisor-suggestions').onchange=renderAdvisor;
$('advisor-results').onclick=e=>{
 const b=e.target.closest('button'),i=b?.dataset.advisorProc??b?.dataset.advisorAdd;
 if(i==null)return;const r=recommendations[Number(i)];if(!r)return;
 if(b.hasAttribute('data-advisor-proc'))openProc(r.group);
 else if(b.hasAttribute('data-advisor-add')&&active&&!planBroken)persistPlan(addShopping(plan,r.missing));
};

function readinessHtml(x){
 const r=recipeReadiness(x,economy),label={listed:'In der Rezeptliste vorhanden',auto:'Automatische Freischaltung laut Rezeptflag',notListed:'Nicht in der Rezeptliste; Rezeptblatt prüfen',unknown:'Freischaltung unbekannt'}[r.unlock];
 const list=a=>a.map(c=>E(c.name)+' ('+E(c.discipline)+', '+c.rating+')').join(', ');
 const currencies=currencyRequirements(x,economy);
 return '<p>Rezeptstatus: '+E(label)+'<br>Aktiver Beruf mit ausreichender Stufe: '+(list(r.active)||'nicht bestätigt')+'<br>Inaktiver passender Beruf: '+(list(r.inactive)||'nicht bestätigt')+(r.partial?' · Berufsabruf unvollständig':'')+'</p>'+(currencies.length?'<p>Separate Währungszutaten: '+currencies.map(c=>E(c.name)+': '+c.count+' benötigt, '+E(c.have??'unbekannt')+' vorhanden'+(c.covered===false?' (nicht ausreichend)':'')).join(' · ')+'</p>':'');
}
function renderEconomy(){
 const e=economy,coins=e?.wallet?.get(1);
 $('economy-load').disabled=!active||economyBusy;$('economy-clear').disabled=!e&&!economyBusy;$('economy-budget').disabled=!active||planBroken||coins==null||coins>1e12;
 $('economy-find').disabled=!e;$('economy-status').textContent=economyBusy?'Kontoreserven werden geladen …':!active?'Bitte synchronisiertes Konto wählen.':!e?'Noch kein Ressourcenabruf.':new Date(e.at).toLocaleString('de-DE')+' · '+(e.failed.length?'Teilabruf: '+e.failed.join(', '):'Alle angeforderten Bereiche geladen')+' · '+(e.completeStock?'Bestandsquellen vollständig':'Bestandsquellen unvollständig; kein automatischer Zukaufvergleich auf dieser Basis');
 if(!e){$('economy-results').replaceChildren();return}
 const wallet=e.wallet?[...e.wallet].sort((a,b)=>a[0]===1?-1:b[0]===1?1:(e.currencyNames.get(a[0])||'').localeCompare(e.currencyNames.get(b[0])||'','de')):null;
 $('economy-results').innerHTML='<div class="grid"><div class="card"><small>Goldbestand</small><div class="metric">'+E(coin(coins))+'</div></div><div class="card"><small>Rezept-IDs im Konto</small><div class="metric">'+E(e.recipes?.size??'–')+'</div></div><div class="card"><small>Verschiedene Gegenstands-IDs aus geladenen Quellen</small><div class="metric">'+e.stock.size+'</div></div></div><details><summary>Geldbörse ('+(wallet?.length??'unbekannt')+' Währungen)</summary>'+(wallet?wallet.map(([id,n])=>'<p>'+E(e.currencyNames.get(id)||'Währung #'+id)+': '+E(id===1?coin(n):n.toLocaleString('de-DE'))+'</p>').join(''):'<p>Nicht geladen.</p>')+'</details><details><summary>Handwerksberufe je Charakter</summary>'+e.chars.map(c=>'<p><b>'+E(c.name)+'</b><br>'+(c.crafting?c.crafting.map(x=>E(x.discipline)+' '+x.rating+(x.active?' (aktiv)':' (inaktiv)')).join(' · ')||'Keine Angaben':'Nicht geladen')+'</p>').join('')+'</details>';
}
$('economy-load').onclick=async()=>{
 if(!active||economyBusy)return;let token=$('economy-key').value.trim();$('economy-key').value='';if(!token){$('economy-status').textContent='Bitte API-Key eingeben.';return}
 const expected=active,epoch=++economyEpoch;economyBusy=true;renderEconomy();let error='';
 try{const r=await loadEconomy(createApi({getKey:()=>token}),expected,{onProgress:(n,t)=>{if(epoch===economyEpoch)$('economy-status').textContent='Charakterdaten '+n+'/'+t+' geprüft …'}});if(epoch!==economyEpoch||active!==expected)return;economy=r;$('economy-stock').replaceChildren();if(craftItem)runCraft()}
 catch(e){error=e.message==='API-Key gehört nicht zum gewählten Konto.'?e.message:'Ressourcenabruf fehlgeschlagen.'}
 finally{token='';if(epoch===economyEpoch){economyBusy=false;renderEconomy();if(error)$('economy-status').textContent=error+' Bisherige Daten unverändert.'}}
};
$('economy-clear').onclick=()=>{economyEpoch++;economyBusy=false;economy=null;$('economy-key').value='';$('economy-stock').replaceChildren();renderEconomy();if(craftItem)runCraft()};
$('economy-budget').onclick=()=>{const n=economy?.wallet?.get(1);if(n==null||!active||planBroken||n>1e12)return;if(!confirm('Den zuletzt abgerufenen Goldbestand als persönliches Budget übernehmen?'))return;const next={...plan,budget:n};if(persistPlan(next))$('plan-budget').value=String(n/10000)};
$('economy-find').onclick=()=>{if(!economy)return;const id=Number($('economy-item').value);if(!Number.isSafeInteger(id)||id<=0){$('economy-stock').textContent='Bitte eine gültige Gegenstands-ID eingeben.';return}const e=economy;$('economy-stock').innerHTML='<p><b>#'+id+' · '+(e.completeStock?'Übertragbarer Bestand: ':'Bekannter übertragbarer Teilbestand: ')+(e.stock.get(id)||0)+'</b></p>'+e.sources.map(([label,m])=>'<p>'+E(label)+': '+E(m===null?'unbekannt':m.get(id)||0)+'</p>').join('')};

$('advanced-load').onclick=async()=>{
 if(!craftItem)return;const item=craftItem,epoch=++advancedEpoch,amount=Number($('advanced-amount').value),recipe=$('advanced-recipe').value?Number($('advanced-recipe').value):null;
 if(!Number.isSafeInteger(amount)||amount<1||amount>100){$('advanced-status').textContent='Bitte Menge 1–100 wählen.';return}
 $('advanced-load').disabled=true;$('advanced-results').replaceChildren();$('advanced-status').textContent='Rezeptbaum wird geladen …';
 try{
  const graph=advancedGraph&&advancedGraphRecipe===recipe&&Date.now()-advancedGraph.at<3600000?advancedGraph:await recipeGraph(createApi({getKey:()=>''}),item.id,{rootRecipe:recipe,progress:(n,t)=>{if(epoch===advancedEpoch)$('advanced-status').textContent='Rezeptbaum: '+n+'/'+t+' mögliche Gegenstände geprüft …'}});
  if(epoch!==advancedEpoch)return;advancedGraph=graph;advancedGraphRecipe=recipe;
  const opts={amount,rootRecipe:recipe,stock:stock??(economy?.completeStock?economy.stock:null),economy};
  const scenarios=[['Zwischenprodukte herstellen',expandPlan(graph,item.id,{...opts,strategy:'craft'})],['Zwischenprodukte kaufen',expandPlan(graph,item.id,{...opts,strategy:'buy'})]];
  const name=id=>E(graph.names.get(id)||'Gegenstand #'+id);
  $('advanced-status').textContent='Datenstand '+new Date(graph.at).toLocaleString('de-DE')+' · '+graph.issues.length+' Abruf-/Suchgrenzen. '+(graph.issues.length?'Ergebnis nur für erkundete Rezepte.':'Begrenzte Szenarien, keine Herstellbarkeitsgarantie.');
  $('advanced-results').innerHTML=scenarios.map(([label,p])=>'<section class="card"><h3>'+E(label)+'</h3><p>Bekannter Gold-Zukauf: '+E(coin(p.knownGold))+' · '+(p.completeGold===null?'Gesamtkosten nicht vollständig bewertbar':'Goldschätzung für dieses Szenario: '+E(coin(p.completeGold)))+'</p><p class="muted">'+E(p.warnings.join(' · ')||'Rezept-/Berufsangaben geprüft; tatsächliche Ausführbarkeit im Spiel kontrollieren.')+'</p><details open><summary>Herstellungsreihenfolge ('+p.made.length+')</summary>'+p.made.map(x=>'<p>'+name(x.item)+' · Rezept #'+x.recipe+' · '+x.batches+' Durchläufe, '+x.output+' Stück</p>').join('')+'</details><details open><summary>Zukauf ('+p.purchases.length+')</summary>'+p.purchases.map(x=>'<p>'+name(x.id)+' × '+x.count+' · '+E(coin(x.cost))+'</p>').join('')+'</details><details><summary>Verwendeter Bestand ('+p.used.length+')</summary>'+p.used.map(x=>'<p>'+name(x.id)+' × '+x.count+'</p>').join('')+'</details>'+(p.unresolved.length?'<p>Offener Bedarf:</p>'+p.unresolved.map(x=>'<p>'+name(x.id)+' × '+x.count+'</p>').join(''):'')+(p.currencies.length?'<p>Währungsbedarf:</p>'+p.currencies.map(x=>'<p>'+E(economy?.currencyNames?.get(x.id)||'Währung #'+x.id)+' × '+x.count+' · vorhanden '+E(x.have??'unbekannt')+'</p>').join(''):'')+'</section>').join('')+(graph.issues.length?'<details><summary>Abruf-/Suchgrenzen</summary>'+graph.issues.map(x=>'<p>'+E(x)+'</p>').join('')+'</details>':'');
 }catch{$('advanced-status').textContent='Berechnung fehlgeschlagen; bisherige Kontodaten unverändert.'}
 finally{if(epoch===advancedEpoch)$('advanced-load').disabled=false}
};
loadAccount();if(!publicData)refresh();




