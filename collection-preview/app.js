import {createApi} from '../assets/api.js';
import {empty,loadState,saveState,normalizeState,syncAccount,cachedCatalog,rowsFor,statsFor} from './engine.js';
import {WT,SL} from '../assets/localization.js';
import {normalizeImport,storeKey} from './sets.js';
import {MODES,LABELS,collapseSkins,skinModeIndex,visibleSkin,getHidden} from './qol.js';
const $=id=>document.getElementById(id);
const E=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const keyName='nightcrow.collection.'+(document.documentElement.dataset.environment==='preview'?'preview':'production')+'.v1';
let state=empty(),storageError=false;
try{state=loadState(localStorage,keyName)}catch{storageError=true;$('sync-status').textContent='Lokaler Speicher konnte nicht gelesen werden. Keine automatische Überschreibung; zuerst eine gültige Sicherung importieren.'}
let active=state.accounts[0]?.id||'',busy=false,loading=false,page=0;
const env=document.documentElement.dataset.environment==='preview'?'preview':'production',modeKey='nightcrow.collection.modes.'+env;
let hiddenModes=getHidden(localStorage,modeKey),modeIndex=new Map();
function refreshModes(){try{const raw=active&&localStorage.getItem(storeKey(env,active));modeIndex=skinModeIndex(raw?normalizeImport(JSON.parse(raw)):null)}catch{modeIndex=new Map()}}
$('mode-filters').innerHTML=MODES.map(m=>'<label><input type="checkbox" data-mode="'+m+'" '+(hiddenModes.includes(m)?'':'checked')+'> '+LABELS[m]+'</label>').join('');
$('mode-filters').onchange=e=>{const m=e.target.dataset.mode;if(!MODES.includes(m))return;hiddenModes=hiddenModes.filter(x=>x!==m);if(!e.target.checked)hiddenModes.push(m);try{localStorage.setItem(modeKey,JSON.stringify(hiddenModes))}catch{}page=0;renderItems()};
$('collapse').onchange=()=>{page=0;renderItems()};
const catalogs={skins:null,dyes:null},failed=new Map();
const account=()=>state.accounts.find(a=>a.id===active);
const fmt=t=>t?new Date(t).toLocaleString('de-DE'):'noch nicht abgerufen';
const cat=()=> $('category').value,kind=()=>cat()==='dyes'?'dyes':'skins';
const labels={weapons:'Waffenskins',armor:'Rüstungsskins',back:'Rückenskins',dyes:'Farben',other:'Sonstige Skins'};
const weights={Light:'Leicht',Medium:'Mittel',Heavy:'Schwer'};
const types={...WT,...SL,LongBow:'Langbogen',ShortBow:'Kurzbogen',Harpoon:'Speer',Speargun:'Harpunenschleuder',Trident:'Dreizack',HelmAquatic:'Atemgerät',Coat:'Brust',Boots:'Schuhe'};
const typeName=x=>types[x]||x;
function persist(next){saveState(localStorage,keyName,next);state=next;storageError=false}
function buttons(){$('sync').disabled=busy||storageError;$('remove').disabled=busy||storageError||!account();$('account').disabled=busy;$('key').disabled=busy;$('import').disabled=busy;$('catalog').disabled=loading;$('export').disabled=storageError}
function renderAccounts(){
  $('account').innerHTML='<option value="">Kein Konto gewählt</option>'+state.accounts.map(a=>'<option value="'+E(a.id)+'"'+(a.id===active?' selected':'')+'>'+E(a.name)+'</option>').join('');
  $('account').value=active;
  const a=account(),bad=failed.get(active)||[];
  $('account-info').innerHTML=a?'<p><b>'+E(a.name)+'</b><br><small>Skins: '+E(fmt(a.skins?.at))+(bad.includes('skins')?' · letzter Abruf fehlgeschlagen':'')+' · Farben: '+E(fmt(a.dyes?.at))+(bad.includes('dyes')?' · letzter Abruf fehlgeschlagen':'')+'</small></p>':'<p class="muted">Ohne Konto ist der Freischaltungsstatus unbekannt.</p>';
}
function renderMetrics(){
  $('metrics').innerHTML=Object.entries(labels).map(([k,label])=>{
    const c=catalogs[k==='dyes'?'dyes':'skins'],s=statsFor(c,account(),k);
    const value=!c?'–':(s.owned===null?'–':s.owned)+' / '+s.total;
    return '<div class="card"><small>'+E(label)+'</small><div class="metric">'+value+'</div>'+(s.owned!==null&&s.total>0?'<div class="bar"><span style="width:'+100*s.owned/s.total+'%"></span></div>':'')+'<small>'+(!c?'Katalog nicht geladen':s.incomplete?'Katalog unvollständig':s.owned===null?'Kontostand unbekannt':'Geladener API-Katalog')+'</small></div>';
  }).join('');
}
function updateTypes(){
  const old=$('subtype').value,items=catalogs[kind()]?.items||[];
  const sub=[...new Set(rowsFor({items},null,{kind:kind(),category:cat(),weight:cat()==='armor'?$('weight').value:''}).map(x=>x.subtype).filter(Boolean))].sort((a,b)=>typeName(a).localeCompare(typeName(b),'de'));
  $('subtype').innerHTML='<option value="">Alle</option>'+sub.map(x=>'<option value="'+E(x)+'">'+E(typeName(x))+'</option>').join('');
  $('subtype').value=sub.includes(old)?old:'';
  $('weight').disabled=cat()!=='armor';
}
function renderItems(){
  const c=catalogs[kind()],raw=rowsFor(c,account(),{kind:kind(),category:cat(),weight:cat()==='armor'?$('weight').value:'',subtype:$('subtype').value,query:$('query').value}).filter(x=>x.kind!=='skins'||visibleSkin(x,modeIndex,hiddenModes));
  const list=collapseSkins(raw,$('collapse').checked).filter(x=>!$('filter').value||x.variants.some(v=>v.status===$('filter').value));
  const pages=Math.max(1,Math.ceil(list.length/60));page=Math.max(0,Math.min(page,pages-1));
  $('items').innerHTML=list.slice(page*60,(page+1)*60).map(x=>{
    const picture=x.icon?'<img loading="lazy" src="'+E(x.icon)+'" alt="">':x.rgb?'<span class="swatch" style="background:rgb('+x.rgb.join(',')+')" aria-hidden="true"></span>':'';
    return '<article class="item">'+picture+'<div><strong>'+E(x.name)+'</strong><br><small>'+E([weights[x.weight]||'',typeName(x.subtype)].filter(Boolean).join(' · '))+' · ID '+x.id+'</small><br><small class="'+x.status+'">'+({owned:'Freigeschaltet',missing:'Fehlt laut letztem Abruf',unknown:'Unbekannt',mixed:'Unterschiedlicher Freischaltungsstatus'}[x.status])+'</small>'+(x.variants.length>1?'<details><summary>'+x.variants.length+' IDs anzeigen</summary>'+x.variants.map(v=>'<small>#'+v.id+' · '+({owned:'Freigeschaltet',missing:'Fehlt',unknown:'Unbekannt'}[v.status])+'</small><br>').join('')+'</details>':'')+'</div></article>';
  }).join('')||'<p class="muted">'+(c?'Keine passenden Einträge.':'Bitte Katalog laden.')+'</p>';
  $('page').textContent=list.length+' Anzeigegruppen ('+raw.length+' passende IDs vor Statusfilter) · Seite '+(page+1)+'/'+pages;$('prev').disabled=page===0;$('next').disabled=page>=pages-1;
}
function render(){refreshModes();renderAccounts();renderMetrics();updateTypes();renderItems();buttons()}
$('sync').onclick=async()=>{
  if(busy||storageError)return;let token=$('key').value.trim();$('key').value='';
  if(!token){$('sync-status').textContent='Bitte einen API-Key eingeben.';return}
  busy=true;buttons();$('sync-status').textContent='Konto und Freischaltungen werden abgerufen …';
  try{
    const g=createApi({getKey:()=>token});
    const result=await syncAccount(g,state);persist(result.state);active=result.accountId;failed.set(active,result.failed);
    $('sync-status').textContent=result.failed.length?'Teilabruf: '+result.failed.map(k=>k==='skins'?'Skins':'Farben').join(', ')+' nicht aktualisiert. Alte Daten bleiben erhalten; Berechtigung unlocks prüfen.':'Konto synchronisiert.';
  }catch{$('sync-status').textContent='Abruf oder Speichern fehlgeschlagen. API-Key, Verbindung und Speicher prüfen. Keine Kontodaten vermischt.'}
  finally{token='';busy=false;render()}
};
$('account').onchange=()=>{active=$('account').value;page=0;render()};
$('remove').onclick=()=>{const a=account();if(!a||busy||!confirm('Sammlungsprofil '+a.name+' lokal entfernen?'))return;try{persist({...state,accounts:state.accounts.filter(x=>x.id!==a.id)});failed.delete(a.id);active=state.accounts[0]?.id||'';$('sync-status').textContent='Profil lokal entfernt.';render()}catch{$('sync-status').textContent='Speichern fehlgeschlagen.'}};
$('catalog').onclick=async()=>{
  if(loading)return;const k=kind();loading=true;buttons();$('catalog-status').textContent='Lade öffentliche API-IDs …';
  try{
    const result=await cachedCatalog(createApi({getKey:()=>''}),k,(n,t)=>{$('catalog-status').textContent='Katalog '+(k==='skins'?'Skins':'Farben')+': '+n+' / '+t+' IDs abgefragt …'},sessionStorage,{force:!!catalogs[k]});
    if(!catalogs[k]||result.missing===0||catalogs[k].missing>0)catalogs[k]=result;
    $('catalog-status').textContent=result.missing?result.missing+' von '+result.total+' IDs ohne verwertbare Details. Anzeige kann unvollständig sein.':'Katalog geladen: '+result.items.length+' Einträge.';
  }catch{$('catalog-status').textContent='Katalog konnte nicht geladen werden. Bisherige Daten bleiben erhalten.'}
  finally{loading=false;page=0;render()}
};
for(const id of ['category','weight','subtype','filter'])$(id).onchange=()=>{page=0;if(id==='category'||id==='weight')updateTypes();renderItems()};
$('query').oninput=()=>{page=0;renderItems()};
$('prev').onclick=()=>{page--;renderItems()};$('next').onclick=()=>{page++;renderItems()};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify(normalizeState(state),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='nightcrow-sammlungen.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;try{if(f.size>8*1024*1024)throw Error();const next=normalizeState(JSON.parse(await f.text()));if(busy||!confirm('Vorhandene Sammlungsprofile durch Sicherung ersetzen?'))return;persist(next);active=state.accounts[0]?.id||'';failed.clear();$('backup-status').textContent='Sicherung importiert.';render()}catch{$('backup-status').textContent='Import fehlgeschlagen. Bisherige Daten unverändert.'}};
render();
