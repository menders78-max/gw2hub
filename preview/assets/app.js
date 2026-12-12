import {backupData,parseBackup,safeName} from './backup.js';
import {PR,WT,SL,GR,CD,RC,GN,RG,mountName,masteryRows} from './localization.js';
import {createStorage,pm,B} from './model.js';
import {createApi} from './api.js';
import {APP_VERSION} from './version.js';
import {MAP_LIST,PET_LIST,mergeMaps,petPanel} from './rotation-catalog.js';
import {equipmentSummary,renderManager,renderPlanner,renderEquipmentCheck,plannerValue} from './characters.js';
import {NAV_GROUPS,accountMetrics,searchHub,syncSummary} from './dashboard.js';

/* Daten: ein JSON-Objekt (S) in localStorage. Neue Tabs: Eintrag in T + Funktion in V ergänzen. */
const $=s=>document.querySelector(s);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));


const T=NAV_GROUPS.flatMap(([,items])=>items);
const storage=createStorage(localStorage,sessionStorage,{preview:document.documentElement.dataset.environment==='preview'});
let S=storage.load();
const g=createApi({getKey:()=>S.key});
$('#app-version').textContent=APP_VERSION;
let tab='ov',sel=null,profileOpen=false,cmFilters={},cmCompare=[];
const save=()=>storage.save(S);
let syncing=false;
const lg=m=>{S.log.unshift({t:Date.now(),m});S.log=S.log.slice(0,300);save()};
const names=()=>Object.keys(S.chars);
const pct=c=>S.maps.length?Math.round(100*S.maps.filter(m=>S.chars[c].done.includes(m.id)).length/S.maps.length):0;
const open=c=>S.maps.filter(m=>!S.chars[c].done.includes(m.id));
const wcp=c=>{const w=S.chars[c].wc;return w!=null&&w!==''?+w:pct(c)};
let cand=null;
const regs=()=>[...new Set(S.maps.map(m=>m.r))];
const rot=c=>open(c).filter(m=>S.rotAll||m.a===c).sort((a,b)=>b.p-a.p);
const bar=p=>`<div class=bar><i style="width:${p}%"></i></div>`;
const gold=v=>`${Math.floor(v/1e4).toLocaleString('de-DE')} <small>g</small> ${Math.floor(v%1e4/100)} <small>s</small> ${v%100} <small>k</small>`;
const bd=id=>S.builds.find(b=>b.id===id);
const gb=iso=>{if(!iso)return '';const c=new Date(iso),n=new Date(),t0=new Date(n.getFullYear(),n.getMonth(),n.getDate());let x=new Date(n.getFullYear(),c.getMonth(),c.getDate());if(x<t0)x=new Date(n.getFullYear()+1,c.getMonth(),c.getDate());const d=Math.round((x-t0)/864e5);return `🎂 ${c.toLocaleDateString('de-DE')} · ${d?`${x.getFullYear()-c.getFullYear()}. Geburtstag in ${d} Tagen`:'heute Geburtstag!'}`};
const av=c=>{const o=S.chars[c],u=o.pic||o.av;return u?`<img class=av src="${E(u)}" alt="">`:''};
function pic(f){const i=new Image(),u=URL.createObjectURL(f);i.onload=()=>{const c=document.createElement('canvas'),z=Math.min(i.width,i.height);c.width=c.height=128;c.getContext('2d').drawImage(i,(i.width-z)/2,(i.height-z)/4,z,z,0,0,128,128);S.chars[sel].pic=c.toDataURL('image/jpeg',.85);URL.revokeObjectURL(u);lg(sel+': eigenes Profilbild gesetzt');r()};i.src=u}
const emp='<div class=card>Noch keine Charaktere. Trage unter „Protokoll & Sync“ deinen API-Key ein und synchronisiere – oder lege einen Charakter manuell an.</div>';
function accountCenter(){
const m=accountMetrics(S),status=syncSummary(S);
const cards=[['Reittiere',m.mounts,'Freigeschaltete API-Reittiere','fs'],['Beherrschungsstufen',m.masteries,'Von der API gemeldete Stufen','fs'],['Magierverlies – täglich',m.daily,m.dailyStale?'Letzter Abruf fehlgeschlagen – ältere Daten':'Stand des letzten Abrufs','wv'],['Freie Taschenplätze',m.bags,m.bagCharacters+' Charaktere mit bekannten Taschen','chr'],['Weltbosse',m.worldboss,'Stand des letzten Abrufs','ov']];
return '<section class="hero"><div><div class="eyebrow">Account Control Center</div><h2>'+E(S.acc.name||'Willkommen in Tyria')+'</h2><p>'+m.characters+' gespeicherte Charaktere · '+m.maxLevel+' auf Stufe 80 · '+m.builds+' gespeicherte Builds</p><p>'+E(status.text)+(status.at?' · '+E(new Date(status.at).toLocaleString('de-DE')):'')+'</p></div><button class="primary" data-resync>'+ (S.key?'Konto aktualisieren':'API-Key einrichten')+'</button></section><div class="dash-grid">'+cards.map(([label,value,hint,target])=>'<section class="card"><small>'+E(label)+'</small><div class="metric">'+(value?E(value.done)+' / '+E(value.total):'–')+'</div>'+(value&&value.total>0?'<div class="progress-track" aria-hidden="true"><span style="width:'+Math.max(0,Math.min(100,100*value.done/value.total))+'%"></span></div>':'')+'<small>'+E(hint)+'</small>'+(target!=='ov'?'<button data-tab="'+target+'">Details öffnen</button>':'')+'</section>').join('')+'</div>';
}
function updateStatus(){
const s=syncSummary(S),el=$('#gs');el.dataset.state=syncing?'busy':s.state;el.textContent=syncing?'Synchronisiere …':s.text+(s.at?' · '+new Date(s.at).toLocaleString('de-DE'):'')+(S.key?' · API-Key für diese Sitzung vorhanden':' · Kein API-Key in dieser Sitzung');
}
function renderSearch(){
const input=$('#hub-search'),box=$('#search-results'),q=input.value.trim(),items=searchHub(q,S);box.hidden=!q;input.setAttribute('aria-expanded',String(!!q));
box.innerHTML=items.map(x=>'<button data-search-tab="'+x.tab+'"'+(x.character?' data-search-char="'+E(x.character)+'"':'')+'>'+E(x.label)+' <small>· '+E(x.type)+'</small></button>').join('')||(q?'<p>Keine Treffer.</p>':'');
}

let petSel=null,petOpen=false;
const V={
ov(){const a=S.acc,n=names().sort((x,y)=>S.sort=='lm'?(S.chars[x].lm||'').localeCompare(S.chars[y].lm||''):0),avg=n.length?Math.round(n.reduce((s,c)=>s+wcp(c),0)/n.length):0;
return accountCenter()+`<h2 class="section-title">Kontowerte</h2><div class=grid>`+[['Gold',a.gold!=null?gold(a.gold):'–'],['Astraler Ruhm',a.aa??'–'],['Erfolgspunkte (berechnet)',a.ap??'–'],['Ø Gesamt-Weltabschluss',avg+' %']].map(([k,v])=>`<div class=card><small>${k}</small><b class=big>${v}</b></div>`).join('')+`</div><p class=mu>Letzter Abruf: ${a.t?new Date(a.t).toLocaleString('de-DE'):'noch nicht synchronisiert'} · ${n.length} Charaktere · Weltabschluss = dein eingetragener Wert, sonst erledigte Karten der Liste · <button data-resync>Jetzt aktualisieren</button> <select data-sort><option value=api>Reihenfolge: API</option><option value=lm ${S.sort=='lm'?'selected':''}>Zuletzt gespielt (älteste zuerst)</option></select></p>${ex()}<h2 class="section-title">Deine Charaktere</h2>`+(n.length?`<div class=grid>`+n.map(c=>{const o=S.chars[c],r=rot(c)[0],b=bd(o.build);return `<div class=card>${av(c)}<b>${E(c)}</b><br><small>${PR[o.prof]||E(o.prof)} · Stufe ${o.lvl||'?'}</small><br><small>${gb(o.cr)}</small>${bar(wcp(c))}<small>${wcp(c)} % Weltabschluss · ${open(c).length} Karten offen</small><br>Nächste Karte: <b>${r?E(r.n):'–'}</b><br><small>Build: ${b?E(b.name):'–'}</small><br><small>${chk(c)}</small><br><small>Taschen: ${o.fr!=null?`${o.fr}/${o.sl} frei${o.fr<=5?' ⚠':''}`:'–'} · zuletzt gespielt ${o.lm?new Date(o.lm).toLocaleDateString('de-DE'):'–'}</small><br><button data-go="${E(c)}">Rotation öffnen</button> <button data-profile="${E(c)}">Profil öffnen</button></div>`}).join('')+`</div>`:emp)},
rot(){const n=names();if(!n.length)return emp;if(!n.includes(sel))sel=n[0];const o=S.chars[sel],r=rot(sel),p=wcp(sel),b=bd(o.build);
return `<select data-sel>${n.map(c=>`<option ${c==sel?'selected':''}>${E(c)}</option>`).join('')}</select> <label style="display:inline"><input type=checkbox data-all ${S.rotAll?'checked':''}> alle offenen Karten statt nur zugeteilte</label>
<div class=card style="margin-top:12px">${av(sel)}<b>${E(sel)}</b> · <b>${p} % Weltabschluss</b>${bar(p)}<small>${S.maps.length-open(sel).length} von ${S.maps.length} Karten erledigt – erledigte werden nie eingeplant.</small><label>Weltabschluss laut Spiel (%) – leer = aus Kartenliste berechnen<input type=number min=0 max=100 data-c="${E(sel)}" data-f=wc value="${o.wc??''}" style="width:90px"></label></div>
<div class=card><h3>Kartenrotation</h3><ol>${r.map(m=>`<li><label style="display:inline;color:var(--tx);font-size:15px"><input type=checkbox data-done="${m.id}"> ${E(m.n)}</label> <small>${E(m.r)} · Prio ${'★'.repeat(m.p)}${m.a&&m.a!==sel?' · zugeteilt: '+E(m.a):''}</small></li>`).join('')||'<li>Nichts offen oder nichts zugeteilt – siehe „Karten“.</li>'}</ol></div>
<div class=card><h3>Regionen abhaken</h3><small>Markiert alle Karten einer Region für ${E(sel)} als erledigt (oder öffnet sie wieder). Einzelne Karten korrigierst du im Tab „Karten“.</small><div class=g2 style="margin-top:8px">${regs().map((g,i)=>{const ms=S.maps.filter(m=>m.r==g),d=ms.filter(m=>o.done.includes(m.id)).length;return `<label style="color:var(--tx);margin:2px 0"><input type=checkbox data-rg=${i} ${d==ms.length?'checked':''}> ${E(g)} <small>${d}/${ms.length}</small></label>`}).join('')}</div></div>
<div class=card><h3>Build & Tasten</h3><p>${chk(sel)}</p><select data-c="${E(sel)}" data-f=build><option value="">– kein Build –</option>${S.builds.map(x=>`<option value="${x.id}" ${x.id==o.build?'selected':''}>${E(x.name)}</option>`).join('')}</select>${b?`<p><b>${E(b.weapons)}</b><br><small style="white-space:pre-line">${E(b.keys)}</small></p>`:''}</div>
<div class=card><h3>Notizen</h3><label>Reittiere<textarea data-c="${E(sel)}" data-f=mounts>${E(o.mounts)}</textarea></label><label>Fehlende Freischaltungen<textarea data-c="${E(sel)}" data-f=unl>${E(o.unl)}</textarea></label></div>`},
map(){const n=names();return `<div class="card"><h3>Erkundungsvorlage</h3><p class="mu">70 Gebiete aus der Vorlagenliste; bestehende Karten, IDs, Zuteilungen und Häkchen bleiben erhalten. Stufen und Namen sind aus der Vorlage übernommen. WvW ist optional.</p><label><input type="checkbox" id="map-wvw"> Ewige Schlachtfelder aufnehmen</label><button data-import-rotation>Vorlagenkarten ergänzen</button></div><button data-auto>Offene Karten automatisch verteilen</button> <small>(gleichmäßig auf Charaktere, bei denen die Karte noch offen ist)</small><div class=wrap><table><tr><th>Karte<th>Prio<th>Zuteilung${n.map(c=>`<th class=v title="${E(c)}">${E(c.slice(0,9))}`).join('')}<th></tr>`+S.maps.map((m,i)=>{const all=n.length&&n.every(c=>S.chars[c].done.includes(m.id));return `<tr class="${all?'dn':''}"><td>${E(m.n)}<br><small>${E(m.r)}${all?' · überall erledigt':''}</small><td><select data-m=${i} data-f=p>${[1,2,3].map(x=>`<option value=${x} ${x==m.p?'selected':''}>${'★'.repeat(x)}</option>`).join('')}</select><td><select data-m=${i} data-f=a><option value="">–</option>${n.map(c=>`<option ${c==m.a?'selected':''}>${E(c)}</option>`).join('')}</select>${n.map(c=>`<td><input type=checkbox data-x="${E(c)}|${m.id}" ${S.chars[c].done.includes(m.id)?'checked':''}>`).join('')}<td><button data-delmap=${i} title="Karte entfernen">✕</button>`}).join('')+`</table></div>${cl()}<div class=card><h3>Karten hinzufügen</h3><small>Eine pro Zeile: „Region|Name|Prio 1–3“ oder nur der Name.</small><textarea id=bm placeholder="Path of Fire|Vabbi|2"></textarea><button data-addmaps>Hinzufügen</button></div>`+petPanel(S,petSel,petOpen)},
bld(){return S.builds.map((b,i)=>{const u=names().filter(c=>S.chars[c].build===b.id);return `<div class=card><input class=t data-b=${i} data-f=name value="${E(b.name)}"><div class=g2>${[['prof','Beruf / Spezialisierung'],['weapons','Feste Waffen'],['gear','Ausrüstung, Runen, Sigille']].map(([f,l])=>`<label>${l}<input data-b=${i} data-f=${f} value="${E(b[f])}"></label>`).join('')}</div><label>Tasten & Fertigkeiten<textarea data-b=${i} data-f=keys>${E(b.keys)}</textarea></label><label>Notizen<textarea data-b=${i} data-f=notes>${E(b.notes)}</textarea></label><small>Genutzt von: ${u.map(E).join(', ')||'–'}</small> <button data-delb=${i}>Löschen</button></div>`}).join('')+`<button data-addb>+ Neuer Build</button>`},
tpl(){const n=names(),m=S.mounts;return (n.length?`<div class=wrap><table><tr><th>Charakter<th>Build (Handbuch)<th>Waffen<th>Ausrüstungsvorlagen<th>Buildvorlagen</tr>`+n.map(c=>{const o=S.chars[c],b=bd(o.build);return `<tr><td>${E(c)}<br><small>${PR[o.prof]||''}</small><td style="text-align:left">${b?E(b.name):'–'}<td style="text-align:left">${b?E(b.weapons):'–'}<td style="text-align:left">${E((o.eq||[]).join(', '))||'–'}<td style="text-align:left">${E((o.bt||[]).join(', '))||'–'}`}).join('')+`</table></div>`:emp)},
chr(){return renderManager(S,cmFilters,cmCompare,profileOpen&&names().includes(sel),sel)+(profileOpen&&names().includes(sel)?this.characterDetail():'')},
characterDetail(){const n=names();if(!n.length)return emp;if(!n.includes(sel))sel=n[0];const d=D[sel],h=`<select data-sel>${n.map(c=>`<option ${c==sel?'selected':''}>${E(c)}</option>`).join('')}</select> <button data-rl>Neu laden</button> <br><small>Porträts liefert die API nicht: Angezeigt wird das Berufs- bzw. Elite-Icon (nach „Jetzt aktualisieren“) oder dein eigenes Bild.</small> <label style="display:inline;color:var(--tx)">Eigenes Bild <input type=file accept="image/*" data-pic style="width:auto;display:inline"></label> <button data-picx>Bild entfernen</button>`;
const personal=renderPlanner(sel,S.chars[sel])+renderEquipmentCheck(S.chars[sel]);
if(!S.key)return h+personal+'<div class=card>Für Live-Profildetails bitte zuerst den API-Key eintragen.</div>';
if(!d){ld(sel).then(r).catch(()=>{if(D[sel]){D[sel].ok=1;D[sel].er=['Profildetails nicht vollständig geladen'];r()}});return h+personal+'<p class=mu>Lade …</p>'}
if(!d.ok)return h+personal+'<p class=mu>Lade …</p>';
const c=d.core||{},eq=d.eq||[],bt=d.bt||[],et=d.et??Math.max(0,eq.findIndex(x=>x.is_active)),bi=d.bi??Math.max(0,bt.findIndex(x=>x.is_active)),Q=eq[et],W=bt[bi],b=(W&&W.build)||{},k=b.skills||{};
const op=(a,i,f)=>a.map((x,j)=>`<option value=${j} ${j==i?'selected':''}>${E(f(x))}${x.is_active?' (aktiv)':''}</option>`).join('');
return h+personal+`<div class=card>${av(sel)}<b>${E(sel)}</b> <small>${PR[c.profession]||''} · ${RC[c.race]||E(c.race||'')} · ${GN[c.gender]||''} · Stufe ${c.level||'?'} · ${Number.isFinite(c.age)?Math.round(c.age/3600)+' h':'–'} Spielzeit</small><br><small>${gb(c.created||S.chars[sel].cr)}</small><br><small>${(o=>[o.tn,o.gn,'Tode: '+(c.deaths??o.dt??'–'),(c.last_modified||o.lm)?'zuletzt gespielt '+new Date(c.last_modified||o.lm).toLocaleString('de-DE'):''].filter(Boolean).map(E).join(' · '))(S.chars[sel])}</small>${d.er.length?`<br><small>Nicht geladen: ${E(d.er.join(', '))}</small>`:''}</div>
<div class=card><h3>Ausrüstung & Aussehen</h3>${eq.length?`<select data-et>${op(eq,et,x=>x.name||'Vorlage '+x.tab)}</select>`:''}<div class=wrap><table>${Q?GR.map(([t,ss])=>`<tr><th colspan=3>${t}`+ss.map(z=>{const q=(Q.equipment||[]).find(x=>x.slot==z);return q?rw(q):''}).join('')).join(''):'<tr><td>Keine Ausrüstungsdaten.'}</table></div></div>
<div class=card><h3>Build</h3><p>${chk(sel)} <button data-take>In Handbuch übernehmen</button></p>${bt.length?`<select data-bi>${op(bt,bi,x=>(x.build&&x.build.name)||'Vorlage '+x.tab)}</select>`:''}${W?(b.specializations||[]).map(x=>x?`<p style="margin:6px 0"><b>${nm('specializations',x.id)}</b>: ${(x.traits||[]).map(t=>nm('traits',t)).join(' · ')}</p>`:'').join('')+`<p>`+[['Heilung',k.heal],['Hilfe 1',(k.utilities||[])[0]],['Hilfe 2',(k.utilities||[])[1]],['Hilfe 3',(k.utilities||[])[2]],['Elite',k.elite]].map(([l,i])=>`<small>${l}:</small> ${ic((L.skills||{})[i])}${nm('skills',i)}`).join(' &nbsp; ')+`</p>`:'<small>Keine Buildvorlagen.</small>'}</div>`},
wv(){const w=S.wv,f=Object.keys(S.wve||{}).filter(k=>!(w||{})[k]);return `<p class=mu>Astraler Ruhm aktuell: <b>${S.acc.aa??'–'}</b> · <button data-resync>Jetzt aktualisieren</button></p>`+f.map(k=>`<div class=card><small style="color:var(--ac)">⚠ ${{daily:'Täglich',weekly:'Wöchentlich',special:'Spezial'}[k]}: Abruf fehlgeschlagen (${E(S.wve[k])})</small></div>`).join('')+(w?wvs(w)+'<div class=card><small><b>Legende</b><br>✓ erledigt, Belohnung abgeholt · ● erledigt, Belohnung noch nicht abgeholt · ○ noch offen<br>(3/5) = Fortschritt des Ziels · +10 = Astraler Ruhm für dieses Ziel · Meta 4/10 = Fortschritt zur Zusatzbelohnung der Kategorie</small></div>':'<div class=card>Noch keine Daten – bitte in der Übersicht auf „Jetzt aktualisieren“ klicken.</div>')+sp('Astraler Ruhm (Verlauf)','a',x=>x)},
hw(){return cf()||'<div class=card>Noch keine Daten – bitte in der Übersicht auf „Jetzt aktualisieren“ klicken.</div>'},
fs(){const m=S.mounts,n=names().filter(c=>S.chars[c].unl||S.chars[c].mounts);return `<div class=card><h3>Reittiere (Konto)</h3>${m?`<p>Freigeschaltet: ${E(m.have.join(', '))||'–'}</p><p><b>Fehlt:</b> ${E(m.miss.join(', '))||'nichts 🎉'}</p>`:'<small>Nach der Synchronisierung sichtbar.</small>'}</div>
<div class=card><h3>Beherrschungen – noch offen</h3>${msv()}</div>
<div class=card><h3>Eigene Notizen je Charakter</h3>${n.map(c=>`<p style="margin:6px 0"><b>${E(c)}</b><br><small>${S.chars[c].mounts?'Reittiere: '+E(S.chars[c].mounts)+'<br>':''}${S.chars[c].unl?'Fehlende Freischaltungen: '+E(S.chars[c].unl):''}</small></p>`).join('')||'<small>Keine Notizen. Du kannst sie im Tab „Rotation“ pflegen.</small>'}</div>`},
set(){return `<div class=card><h3>API-Key</h3><small>Wird nur für diese Browser-Sitzung gespeichert und nicht exportiert. Empfohlene Rechte: account, characters, progression, wallet, builds, inventories, unlocks.</small><input id=k type=password value="${E(S.key)}" placeholder="API-Key einfügen"><p><button data-sync>Speichern & synchronisieren</button> <button data-forgetkey>API-Key entfernen</button> <span id=st class=mu></span></p></div>
<div class=card><h3>Charakter manuell</h3><input id=nc placeholder="Charaktername" style="width:220px"> <button data-addc>Anlegen</button></div>
<div class=card><h3>Erfolgspunkte abgleichen</h3><small>Der Wert wird aus deinen Erfolgen berechnet und kann leicht abweichen. Trage hier den Wert aus dem Spiel ein, dann rechnet das Handbuch ab jetzt von diesem Ausgangswert aus weiter.</small><p><input id=apv type=number min=0 placeholder="Erfolgspunkte laut Spiel" style="width:220px"> <button data-apcal>Abgleichen</button></p></div>
<div class=card><h3>Sicherung</h3><button data-exp>Exportieren (JSON, ohne API-Key)</button> <input type=file data-imp accept=.json><p class=mu>Import ersetzt die lokalen Daten nach Prüfung und Bestätigung. Alte Sicherungen können noch einen API-Key enthalten.</p></div>
<div class="card log"><h3>Änderungsprotokoll</h3>${S.log.map(l=>`<div><small>${new Date(l.t).toLocaleString('de-DE')}</small> ${E(l.m)}</div>`).join('')||'<small>Noch keine Änderungen.</small>'}</div>`}};
function cl(){let h='<div class=card><h3>Kartenliste aus der API</h3><small>Lädt Tyria-Karten mit deutschen Namen. Städte und Karten ohne Weltabschluss-Relevanz wählst du ab.</small><p><button data-loadmaps>Karten laden</button></p>';
if(cand){const gr={};cand.forEach((c,i)=>(gr[c.r]=gr[c.r]||[]).push(i));
h+=Object.keys(gr).map((k,gi)=>`<div><label style="color:var(--tx);font-weight:600"><input type=checkbox data-cr=${gi} ${gr[k].every(i=>cand[i].on)?'checked':''}> ${E(k)} (${gr[k].length})</label><div class=g2>${gr[k].map(i=>`<label style="margin:0"><input type=checkbox data-cm=${i} data-g=${gi} ${cand[i].on?'checked':''}> ${E(cand[i].n)} <small>Stufe ${cand[i].lo}–${cand[i].hi}</small></label>`).join('')}</div></div>`).join('')+'<p><button data-applymaps>Auswahl übernehmen (ersetzt die aktuelle Liste)</button></p>'}
return h+'</div>'}
async function lm(){try{let a=[];for(let p=0;;p++){let x;try{x=await g('/v2/maps?page='+p+'&page_size=200',0)}catch(e){if(p)break;throw e}a.push(...x);if(x.length<200)break}
cand=a.filter(m=>m.continent_id===1&&m.type==='Public'&&m.name).map(m=>({id:m.id,n:m.name,r:m.region_name||'Sonstige',lo:m.min_level,hi:m.max_level,on:true})).sort((x,y)=>x.r.localeCompare(y.r,'de')||x.lo-y.lo||x.n.localeCompare(y.n,'de'));
if(!cand.length)alert('Keine Karten gefunden.');r()}catch(e){alert('Laden fehlgeschlagen: '+e.message)}}
function am(){const on=cand.filter(c=>c.on);if(!on.length||!confirm(`Aktuelle Liste (${S.maps.length} Karten) durch ${on.length} Karten ersetzen? Häkchen bei Karten, die nicht in der neuen Liste sind, gehen verloren.`))return;
const old=Object.fromEntries(S.maps.map(m=>[m.id,m]));S.maps=on.map(c=>{const o=old['a'+c.id]||{};return{id:'a'+c.id,r:c.r,n:c.n,p:o.p||2,a:o.a||''}});
const ids=new Set(S.maps.map(m=>m.id));names().forEach(c=>S.chars[c].done=S.chars[c].done.filter(x=>ids.has(x)));cand=null;lg(`Kartenliste aus API übernommen (${on.length} Karten)`);r()}

const L={},D={};


const ic=(x,c)=>x&&x.icon?`<img class=ic src="${E(x.icon)}" alt="" loading=lazy${c?` style="border:2px solid ${c}"`:''}>`:'',nm=(t,i)=>E(((L[t]||{})[i]||{}).name||'–');
async function rs(t,ids){L[t]=L[t]||{};const m=[...new Set(ids.filter(x=>x!=null&&!L[t][x]))],ch=[];for(let i=0;i<m.length;i+=150)ch.push(m.slice(i,i+150).join(','));(await Promise.all(ch.map(c=>g(`/v2/${t}?ids=${c}`,0).catch(()=>[])))).flat().forEach(x=>L[t][x.id]=x)}
async function ld(c){const e=encodeURIComponent(c),d=D[c]={},er=[];
const t=async(k,p)=>{try{d[k]=await g(`/v2/characters/${e}/${p}`)}catch(x){er.push(k+' ('+x.message.slice(-3)+')')}};
await Promise.all([t('core','core'),t('eq','equipmenttabs?tabs=all'),t('bt','buildtabs?tabs=all')]);
const q=(d.eq||[]).flatMap(x=>x.equipment||[]),b=(d.bt||[]).map(x=>x.build||{}),sp=b.flatMap(x=>(x.specializations||[]).filter(Boolean));
await Promise.all([rs('items',q.flatMap(x=>[x.id,...(x.upgrades||[]),...(x.infusions||[])])),rs('skins',q.map(x=>x.skin)),rs('colors',q.flatMap(x=>x.dyes||[])),rs('specializations',sp.map(s=>s.id)),rs('traits',sp.flatMap(s=>s.traits||[])),rs('skills',b.flatMap(x=>{const k=x.skills||{};return[k.heal,...(k.utilities||[]),k.elite]}))]);
await Promise.all([rs('itemstats',q.map(x=>x.stats?x.stats.id:((L.items[x.id]||{}).details||{}).infix_upgrade?.id)),rs('skins',q.map(x=>(L.items[x.id]||{}).default_skin))]);
d.er=er;d.ok=1}
const rc=i=>i&&i.rarity?`var(--r-${i.rarity})`:'inherit';
const rw=q=>{const it=L.items[q.id]||{},sk=(L.skins||{})[q.skin||it.default_skin],tm=q.skin&&q.skin!=it.default_skin,sid=q.stats?q.stats.id:(it.details||{}).infix_upgrade?.id,up=[...(q.upgrades||[]),...(q.infusions||[])].map(u=>`<span style="color:${rc(L.items[u])}">${nm('items',u)}</span>`),dy=(q.dyes||[]).map(i=>{const c=(L.colors||{})[i];return c&&c.cloth?`<i class=dy title="${E(c.name)}" style="background:rgb(${c.cloth.rgb.join(',')})"></i>`:''}).join('');
return `<tr><td>${SL[q.slot]||E(q.slot)}<td>${ic(it,rc(it))}<span style="color:${rc(it)}">${E(it.name||'Item '+q.id)}</span><br><small>${nm('itemstats',sid)}${up.length?' · '+up.join(', '):''}</small><td>${ic(sk)}${sk?E(sk.name)+`<small> · ${tm?'transmutiert':'Original-Aussehen'}</small>`:'<small>kein Skin</small>'} ${dy}`};
const rn=(t,i)=>((L[t]||{})[i]||{}).name||'–',pn=id=>id.split('_').map(w=>w?w[0].toUpperCase()+w.slice(1):'').join(' ');

const chk=c=>{const o=S.chars[c],b=bd(o.build);if(!b||!o.wp)return '';const need=Object.values(WT).filter(w=>(b.weapons||'').split(/[^A-Za-zÄÖÜäöüß]+/).includes(w));if(!need.length)return '';const m=need.filter(w=>!o.wp.includes(w));return m.length?`<span style="color:var(--ac)">⚠ Waffen: ${E(m.join(', '))} fehlt</span>`:`<span style="color:var(--ok)">✓ Waffen passen</span>`};
const sp=(l,k,f)=>{const h=(S.hist||[]).filter(x=>x[k]!=null);if(h.length<2)return '';const v=h.map(x=>x[k]),a=Math.min(...v),b=Math.max(...v),Y=y=>b==a?25:48-(y-a)/(b-a)*46;return `<div class=card><small>${l}</small> <b>${f(v[v.length-1])}</b> <small>(${f(a)} – ${f(b)}, ${h.length} Messpunkte)</small><svg viewBox="0 0 300 50" style="width:100%;height:60px"><polyline fill=none stroke="var(--ac)" stroke-width=1.5 points="${v.map((y,i)=>(i/(h.length-1)*300).toFixed(1)+','+Y(y).toFixed(1)).join(' ')}"/></svg></div>`};
const wn=k=>S.wve&&S.wve[k]?` <small style="color:var(--ac)">⚠ nicht aktualisiert (${E(S.wve[k].slice(-3))}) – Stand ${S.wvt&&S.wvt[k]?new Date(S.wvt[k]).toLocaleString('de-DE'):'unbekannt'}</small>`:S.wvt&&S.wvt[k]?` <small>Stand ${new Date(S.wvt[k]).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}</small>`:'';
const wvs=w=>`<div class=card><b>Astraler Ruhm – Magierverlies</b>`+['daily','weekly','special'].filter(k=>w[k]).map(k=>{const z=w[k];return `<p style="margin:6px 0"><b>${{daily:'Täglich',weekly:'Wöchentlich',special:'Spezial'}[k]}</b> <small>Meta ${z.meta_progress_current}/${z.meta_progress_complete}</small>${wn(k)}<br>`+(z.objectives||[]).map(o=>`<small>${o.claimed?'✓':o.progress_current>=o.progress_complete?'●':'○'} ${E(o.title)} (${o.progress_current}/${o.progress_complete}) +${o.acclaim}</small>`).join('<br>')+'</p>'}).join('')+'</div>';
function ex(){let h='';const d=S.day;
if(d)h+=`<div class=card><b>Heute erledigt</b><br><small>Weltbosse ${d.wb.length}/${d.wn}: ${d.wb.map(pn).map(E).join(', ')||'–'}</small><br><small>Kartentruhen ${d.mc.length}/${d.mn}: ${d.mc.map(pn).map(E).join(', ')||'–'}</small></div>`;
return h+'<div class=grid>'+sp('Gold','g',f=>Math.floor(f/1e4).toLocaleString('de-DE')+' g')+sp('Astraler Ruhm','a',x=>x)+sp('Erfolgspunkte','p',x=>x)+'</div>'}

function msv(){const a=S.msd||(S.ms||[]).map(x=>{const m=x.match(/^(.*) (\d+)\/(\d+)$/);return m?{n:m[1],h:+m[2],t:+m[3],r:''}:null}).filter(Boolean);
if(!a.length)return '<small>Nach der Synchronisierung sichtbar.</small>';
const G=Object.create(null);a.forEach(m=>(G[m.r||'Sonstige']=G[m.r||'Sonstige']||[]).push(m));const op=a.filter(m=>m.h<m.t);
return `<p><b>${op.length}</b> Beherrschungspfade offen · <b>${op.reduce((z,m)=>z+m.t-m.h,0)}</b> Stufen fehlen insgesamt</p><p class=mu>Anzeige der von der GW2-API gelieferten Pfade und Stufen. Neuere Inhalte können in der API fehlen. Bei älteren Daten bitte erneut synchronisieren.</p>`+Object.keys(G).map(k=>{const o=G[k].filter(m=>m.h<m.t).sort((x,y)=>x.n.localeCompare(y.n,'de'));return `<h3 style="margin-top:16px">${E(RG[k]||k)} <small>${o.length?o.length+' offen':'alles abgeschlossen ✓'}</small></h3>`+(o.length?`<div class=g2>${o.map(m=>`<div class=ms><div><b>${E(m.n)}</b><br><small>${m.h}/${m.t} freigeschaltet</small>${m.levels?`<ol start="${m.h+1}" style="margin:5px 0">${m.levels.slice(m.h).map((l,i)=>`<li>${i===0?'<b>Nächste: </b>':''}${E(l.n||'Name fehlt in API')} · ${l.p} BP</li>`).join('')}</ol>`:'<br><small>Stufennamen nach erneuter Synchronisierung.</small>'}</div><span class=pp title="${m.h}/${m.t}">${'<i class=f></i>'.repeat(m.h)+'<i></i>'.repeat(m.t-m.h)}</span></div>`).join('')}</div>`:'')}).join('')}
function cf(){const n=names().filter(c=>S.chars[c].cf);if(!n.length)return '';const ds=[...new Set([...Object.keys(CD),...n.flatMap(c=>S.chars[c].cf.map(y=>y.discipline))])];return `<div class=card><h3>Handwerk</h3><div class=wrap><table><tr><th>Charakter${ds.map(d=>`<th class=v>${CD[d]||E(d)}`).join('')}</tr>`+n.map(c=>`<tr><td>${E(c)}`+ds.map(d=>{const x=S.chars[c].cf.find(y=>y.discipline==d);return `<td style="text-align:center">${x?`<span style="${x.active?'':'opacity:.5'}">${x.rating}</span>`:'–'}`}).join('')).join('')+`</table></div><small>Gedimmt = Disziplin nicht aktiv.</small></div>`}
function take(){const d=D[sel],eq=d.eq||[],bt=d.bt||[],et=d.et??Math.max(0,eq.findIndex(x=>x.is_active)),bi=d.bi??Math.max(0,bt.findIndex(x=>x.is_active)),b=(bt[bi]||{}).build||{},k=b.skills||{},o=S.chars[sel],ss=(b.specializations||[]).filter(Boolean),ws=[...new Set(((eq[et]||{}).equipment||[]).filter(z=>/^Weapon[AB]\d/.test(z.slot)).map(z=>WT[((L.items[z.id]||{}).details||{}).type]).filter(Boolean))],id='b'+Date.now();
S.builds.push({id,name:b.name||(PR[o.prof]||'')+' – '+sel,prof:[PR[o.prof],ss[2]?rn('specializations',ss[2].id):''].filter(Boolean).join(' · '),weapons:ws.join(' / '),gear:'',keys:`Heilung: ${rn('skills',k.heal)} · Hilfe: ${(k.utilities||[]).map(i=>rn('skills',i)).join(', ')} · Elite: ${rn('skills',k.elite)}`,notes:ss.map(x=>rn('specializations',x.id)+': '+(x.traits||[]).map(t=>rn('traits',t)).join(' · ')).join('\n')});o.build=id;lg(`Build aus ${sel} übernommen: ${S.builds[S.builds.length-1].name}`);r()}
function r(){$('#nv').innerHTML=NAV_GROUPS.map(([group,items])=>'<div class="nav-group"><div class="nav-group-label">'+E(group)+'</div>'+items.map(([k,l])=>'<button data-tab="'+k+'" class="'+(k===tab?'on':'')+'"'+(k===tab?' aria-current="page"':'')+'>'+E(l)+'</button>').join('')+'</div>').join('');$('#v').innerHTML=V[tab]();updateStatus();if($('#hub-search').value)renderSearch()}
function tg(c,id,v){const o=S.chars[c],m=S.maps.find(x=>x.id==id);o.done=o.done.filter(x=>x!=id);if(v)o.done.push(id);lg(`${c}: ${m.n} ${v?'abgeschlossen':'wieder geöffnet'} (jetzt ${pct(c)} %)`);r()}
function auto(){const n=names(),k={};n.forEach(c=>k[c]=0);let z=0;[...S.maps].sort((a,b)=>b.p-a.p).forEach(m=>{const o=n.filter(c=>!S.chars[c].done.includes(m.id)).sort((a,b)=>k[a]-k[b]||wcp(b)-wcp(a));m.a=o[0]||'';if(o[0]){k[o[0]]++;z++}});lg(`Karten automatisch verteilt (${z} offene)`);r()}

async function sync(){if(syncing)return;syncing=true;updateStatus();try{await syncImpl()}catch(e){S.syncInfo={at:Date.now(),errors:1};try{save()}catch{}alert('Synchronisierung konnte nicht abgeschlossen werden.')}finally{syncing=false;r()}}
async function syncImpl(){const msg=m=>[$('#st'),$('#gs')].forEach(x=>x&&(x.textContent=m)),er=[],old={...S.acc},t=f=>f().catch(e=>er.push(e.message));msg('Synchronisiere …');let dap=0,dok=0,aok=0;
await Promise.all([
t(async()=>{const cs=await g('/v2/characters?ids=all');cs.forEach(c=>{if(!safeName(c.name)||c.name.includes('|'))return;let o=S.chars[c.name];if(!o){o=S.chars[c.name]={done:[],mounts:'',unl:'',build:''};lg('Charakter neu: '+c.name)}o.prof=c.profession;o.lvl=c.level;if(Number.isSafeInteger(c.age)&&c.age>=0)o.age=c.age;o.cr=c.created;o.dt=c.deaths;o.lm=c.last_modified;o.ti=c.title;o.gu=c.guild});
await Promise.all(cs.filter(c=>safeName(c.name)&&!c.name.includes('|')).map(c=>{const e=encodeURIComponent(c.name),o=S.chars[c.name],u=p=>`/v2/characters/${e}/${p}`;return Promise.all([
t(async()=>{const q=await g(u('equipmenttabs?tabs=all')),a=q.find(x=>x.is_active)||q[0];o.eq=q.map(x=>x.name||'Vorlage '+x.tab);o.equipmentCheck=equipmentSummary(a);o.wid=((a&&a.equipment)||[]).filter(z=>/^Weapon[AB]\d/.test(z.slot)).map(z=>z.id)}),
t(async()=>{const bt=await g(u('buildtabs?tabs=all')),a=bt.find(x=>x.is_active)||bt[0];o.bt=bt.map(x=>x.build.name||'Vorlage '+x.tab);o.es=((a&&a.build.specializations)||[])[2]?.id||null}),
t(async()=>{const v=await g(u('inventory'));let n=0,f=0;(v.bags||[]).forEach(z=>{if(z){n+=z.size;f+=(z.inventory||[]).filter(x=>!x).length}});o.fr=f;o.sl=n}),
t(async()=>{o.cf=(await g(u('crafting'))).crafting})])}))}),
t(async()=>{const w=await g('/v2/account/wallet'),f=i=>(w.find(x=>x.id===i)||{}).value;S.acc.gold=f(1);S.acc.aa=f(63)}),
t(async()=>{const a=await g('/v2/account');dap=(a.daily_ap||0)+(a.monthly_ap||0);S.acc.name=a.name;dok=1}),
t(async()=>{const a=await g('/v2/account/achievements'),d={},ch=[];for(let i=0;i<a.length;i+=150)ch.push(a.slice(i,i+150).map(x=>x.id).join(','));
(await Promise.all(ch.map(c=>g('/v2/achievements?ids='+c,0)))).flat().forEach(x=>d[x.id]=x);let s=0;
a.forEach(x=>{const q=d[x.id];if(!q||!q.tiers)return;let b=0,all=0;q.tiers.forEach(y=>{all+=y.points;if(x.done||x.current>=y.count)b+=y.points});b+=(x.repeated||0)*all;s+=q.point_cap!=null?Math.min(b,q.point_cap):b});S.acc.apb=s;aok=1}),
t(async()=>{const h=await g('/v2/account/mounts/types'),a=await g('/v2/mounts/types?ids=all',0);S.mounts={have:a.filter(m=>h.includes(m.id)).map(mountName),miss:a.filter(m=>!h.includes(m.id)).map(mountName)}})]);
await Promise.all([
t(async()=>{await rs('items',names().flatMap(n=>S.chars[n].wid||[]));names().forEach(n=>{const o=S.chars[n];o.wp=[...new Set((o.wid||[]).map(i=>WT[((L.items[i]||{}).details||{}).type]).filter(Boolean))]})}),
t(async()=>{await rs('titles',names().map(n=>S.chars[n].ti));const G={};await Promise.all([...new Set(names().map(n=>S.chars[n].gu).filter(Boolean))].map(i=>g('/v2/guild/'+i,0).then(x=>G[i]=`[${x.tag}] ${x.name}`).catch(()=>0)));names().forEach(n=>{const o=S.chars[n];o.tn=o.ti?rn('titles',o.ti).replace('–',''):'';o.gn=G[o.gu]||''})}),
t(async()=>{const[a,d]=await Promise.all([g('/v2/account/masteries'),g('/v2/masteries?ids=all',0)]);S.msd=masteryRows(a,d);S.ms=S.msd.filter(m=>m.h<m.t).map(m=>`${m.n} ${m.h}/${m.t}`)}),
t(async()=>{const[wb,wa,mc,ma]=await Promise.all([g('/v2/account/worldbosses'),g('/v2/worldbosses',0),g('/v2/account/mapchests'),g('/v2/mapchests',0)]);S.day={wb,wn:wa.length,mc,mn:ma.length}}),
t(async()=>{S.wv=S.wv||{};S.wvt=S.wvt||{};S.wve={};await Promise.all(['daily','weekly','special'].map(async k=>{try{S.wv[k]=await g('/v2/account/wizardsvault/'+k);S.wvt[k]=Date.now();delete S.wve[k]}catch(x){S.wve[k]=x.message}}))})]);
await t(async()=>{const pr=await g('/v2/professions?ids=all',0),ids=[...new Set(names().map(n=>S.chars[n].es).filter(Boolean))],sp=ids.length?await g('/v2/specializations?ids='+ids.join(','),0):[];names().forEach(n=>{const o=S.chars[n],e=sp.find(x=>x.id==o.es),q=pr.find(x=>x.id==o.prof);o.eliteName=e&&e.elite?e.name||'':'';o.av=(e&&e.elite&&e.profession_icon)||(q&&q.icon)||''})});
if(aok&&dok){const raw=S.acc.apb+dap,nv=raw+(S.acc.off||0);S.acc.raw=raw;if(S.acc.ap!=null&&nv<S.acc.ap)lg(`Erfolgspunkte: Abruf ergab ${nv} (< ${S.acc.ap}) – alter Wert bleibt`);else S.acc.ap=nv}else lg('Erfolgspunkte nicht aktualisiert: Abruf unvollständig – alter Wert bleibt');S.acc.t=Date.now();S.syncInfo={at:S.acc.t,errors:er.length+Object.keys(S.wve||{}).length+(!aok||!dok?1:0)};{const h=S.hist=S.hist||[],z=h[h.length-1];if(!z||Date.now()-z.t>6e5){h.push({t:Date.now(),g:S.acc.gold,a:S.acc.aa,p:S.acc.ap});if(h.length>300)h.shift()}}
if(old.aa!=null&&old.aa!==S.acc.aa)lg(`Astraler Ruhm: ${old.aa} → ${S.acc.aa}`);
if(old.ap!=null&&old.ap!==S.acc.ap)lg(`Erfolgspunkte: ${old.ap} → ${S.acc.ap}`);
if(old.gold!=null&&old.gold!==S.acc.gold)lg(`Gold: ${Math.floor(old.gold/1e4)} g → ${Math.floor(S.acc.gold/1e4)} g`);
lg('Synchronisierung'+(er.length?' mit Fehlern: '+er.join('; '):' erfolgreich'));r();
msg(er.length?'Teilweise fehlgeschlagen: '+er.join('; ')+' (403 = Recht fehlt am Key, 401 = Key ungültig)':'Synchronisiert: '+new Date().toLocaleTimeString('de-DE'))}
document.addEventListener('click',e=>{const d=(e.target.closest?.('button')||e.target).dataset;
if(d.searchTab){tab=d.searchTab;if(d.searchChar&&names().includes(d.searchChar)){sel=d.searchChar;profileOpen=true}$('#hub-search').value='';renderSearch();r();$('#v').focus()}
else if(d.tab&&T.some(([k])=>k===d.tab)){tab=d.tab;r()}
else if(d.profile&&names().includes(d.profile)){tab='chr';sel=d.profile;profileOpen=true;r()}
else if(d.cmFavorite&&names().includes(d.cmFavorite)){const c=S.chars[d.cmFavorite];c.planner=c.planner||{};c.planner.favorite=!c.planner.favorite;save();r()}
else if('cmReset' in d){cmFilters={};r()}
else if('cmClear' in d){cmCompare=[];r()}
else if('cmClose' in d){profileOpen=false;r()}
else if(d.go){tab='rot';sel=d.go;r()}
else if('auto' in d)auto();
else if('resync' in d){if(S.key)sync();else{tab='set';r()}}
else if('loadmaps' in d)lm();
else if('rl' in d){delete D[sel];r()}
else if('take' in d)take();
else if('apcal' in d){const v=+$('#apv').value;if(!v||S.acc.raw==null)alert('Bitte erst synchronisieren und einen Wert eintragen.');else{S.acc.off=v-S.acc.raw;S.acc.ap=v;lg(`Erfolgspunkte abgeglichen: ${v} (Korrektur ${S.acc.off>=0?'+':''}${S.acc.off})`);r()}}
else if('picx' in d){delete S.chars[sel].pic;lg(sel+': eigenes Profilbild entfernt');r()}
else if('importRotation' in d){const next=mergeMaps(S.maps,{wvw:$('#map-wvw').checked}),n=next.length-S.maps.length;if(!n){alert('Alle gewählten Vorlagenkarten sind bereits vorhanden.');return}if(!confirm(n+' weitere Karten hinzufügen? Bisherige Daten bleiben erhalten.'))return;S.maps=next;lg(n+' Vorlagenkarten ergänzt');r()}
else if('applymaps' in d)am();
else if(d.delmap!=null){lg('Karte entfernt: '+S.maps.splice(+d.delmap,1)[0].n);r()}
else if('addmaps' in d){const a=pm($('#bm').value);S.maps.push(...a);lg(a.length+' Karten hinzugefügt');r()}
else if('addb' in d){S.builds.push(B('b'+Date.now(),'Neuer Build','','','',''));lg('Build angelegt');r()}
else if(d.delb!=null){lg('Build gelöscht: '+S.builds.splice(+d.delb,1)[0].name);r()}
else if('addc' in d){const n=$('#nc').value.trim();if(safeName(n)&&!n.includes('|')&&!S.chars[n]){S.chars[n]={done:[],mounts:'',unl:'',build:'',prof:''};lg('Charakter angelegt: '+n);r()}}
else if('sync' in d){if(syncing)return;S.key=$('#k').value.trim();storage.setKey(S.key);save();if(S.key)sync();else alert('Bitte einen API-Key eintragen.')}
else if('forgetkey' in d){if(syncing)return;S.key='';storage.setKey('');save();r()}
else if('exp' in d){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(backupData(S),null,1)],{type:'application/json'}));a.download='gw2-handbuch-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset,v=t.type=='checkbox'?t.checked:t.value;
if('petSelect' in d){petSel=v;r();return}if('petOpen' in d){petOpen=v;r();return}if(d.petId&&PET_LIST.some(p=>p.id===d.petId)&&names().includes(d.petChar)&&['Ranger','Waldläufer'].includes(S.chars[d.petChar].prof)){const c=S.chars[d.petChar];c.pets=[...new Set((c.pets||[]).filter(x=>x!==d.petId).concat(v?[d.petId]:[]))];save();r();return}
if(d.cmFilter){const k=d.cmFilter;if(['query','prof','elite','role','sort','favorites'].includes(k)){cmFilters[k]=v;if(k==='prof')cmFilters.elite='';r()}}
else if(d.cmCompare&&names().includes(d.cmCompare)){cmCompare=cmCompare.filter(n=>n!==d.cmCompare);if(v&&cmCompare.length<3)cmCompare.push(d.cmCompare);r()}
else if(d.cmPerson&&names().includes(d.cmPerson)){const c=S.chars[d.cmPerson];c.planner=c.planner||{};try{c.planner[d.cmField]=plannerValue(d.cmField,v);save();if(d.cmField!=='notes')r()}catch(e){alert('Speichern fehlgeschlagen: '+e.message)}}
else if('sel' in d){sel=v;r()}
else if(d.cr!=null){document.querySelectorAll('[data-g="'+d.cr+'"]').forEach(x=>{x.checked=v;cand[x.dataset.cm].on=v})}
else if(d.cm!=null){cand[d.cm].on=v}
else if('pic' in d){if(t.files[0])pic(t.files[0])}
else if('sort' in d){S.sort=v;save();r()}
else if('et' in d){D[sel].et=+v;r()}
else if('bi' in d){D[sel].bi=+v;r()}
else if(d.rg!=null){const g=regs()[d.rg],o=S.chars[sel],ids=S.maps.filter(m=>m.r==g).map(m=>m.id);o.done=o.done.filter(x=>!ids.includes(x));if(v)o.done.push(...ids);lg(`${sel}: Region ${g} ${v?'komplett erledigt':'wieder geöffnet'} (jetzt ${pct(sel)} %)`);r()}
else if('all' in d){S.rotAll=v;lg('Rotation zeigt '+(v?'alle offenen Karten':'nur zugeteilte Karten'));r()}
else if(d.done)tg(sel,d.done,true);
else if(d.x){const[c,id]=d.x.split('|');tg(c,id,v)}
else if(d.c){const o=S.chars[d.c];o[d.f]=d.f=='wc'?(v===''?null:Math.min(100,Math.max(0,+v))):v;lg(`${d.c}: ${d.f=='build'?'Build → '+(bd(v)||{name:'–'}).name:d.f=='wc'?'Weltabschluss '+(o.wc==null?'wird berechnet':o.wc+' %'):d.f=='mounts'?'Reittiernotiz geändert':'Freischaltungsnotiz geändert'}`);if(d.f!='mounts'&&d.f!='unl')r()}
else if(d.m!=null){const m=S.maps[d.m];m[d.f]=d.f=='p'?+v:v;lg(`Karte ${m.n}: ${d.f=='p'?'Priorität '+'★'.repeat(+v):'Zuteilung '+(v||'–')}`);r()}
else if(d.b!=null){S.builds[d.b][d.f]=v;lg(`Build „${S.builds[d.b].name}“: ${d.f} geändert`)}
else if('imp' in d&&t.files[0]){const f=t.files[0];t.value='';if(syncing){alert('Bitte laufende Synchronisierung abschließen.');return}if(f.size>8*1024*1024){alert('Datei zu groß.');return}f.text().then(x=>{const next=parseBackup(x);if(syncing||!confirm('Lokale Daten durch die geprüfte Sicherung ersetzen? Bitte vorher exportieren.'))return;next.key=S.key;const previous=S;S=next;try{lg('Sicherung importiert')}catch(e){S=previous;throw Error('Speichern fehlgeschlagen.')}sel=null;tab='ov';profileOpen=false;cmFilters={};cmCompare=[];Object.keys(D).forEach(k=>delete D[k]);r()}).catch(e=>alert('Import nicht abgeschlossen: '+e.message))}});
$('#hub-search').addEventListener('input',renderSearch);
$('#hub-search').addEventListener('keydown',e=>{if(e.key==='Escape'){$('#hub-search').value='';renderSearch()}else if(e.key==='Enter'){const first=$('#search-results button');if(first){e.preventDefault();first.click()}}});
document.addEventListener('click',e=>{if(!e.target.closest?.('.search-wrap')){$('#hub-search').value='';renderSearch()}});
r();
if(S.key&&(!S.acc.t||Date.now()-S.acc.t>3e5))sync();
