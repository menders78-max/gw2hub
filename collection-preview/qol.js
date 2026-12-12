// Conservative display grouping. Distinct unlock IDs remain distinct.
export const MODES=['pve','pvp','wvw','raid','fractal','dungeon','festival','store'];
export const LABELS={pve:'PvE',pvp:'PvP',wvw:'WvW',raid:'Raids / Schlachtzüge',fractal:'Fraktale',dungeon:'Verliese',festival:'Festivals',store:'Edelsteinshop'};
export function sourceModes(text){
 const s=String(text||'').toLocaleLowerCase('de-DE');
 const m=[];
 for(const [k,re] of [['pvp',/\bpvp\b|\bspieler gegen spieler\b/],['wvw',/\bwvw\b|\bwelt gegen welt\b|\bewige schlachtfelder\b/],['raid',/\braids?\b|schlachtz[uü]g/],['fractal',/fraktal/],['dungeon',/verlies/],['festival',/festival|halloween|wintertag/],['store',/edelsteinshop|gem store/],['pve',/\bpve\b/]])if(re.test(s))m.push(k);
 return m;
}
export function modesForGroup(g){
 if(Array.isArray(g.modes))return [...new Set(g.modes.filter(x=>MODES.includes(x)))];
 // Only the category heading, not personal notes with incidental words.
 return sourceModes(String(g.notes||'').split(' · ')[0]+' '+g.name);
}
export function visibleModes(modes,hidden){return !modes.length||modes.some(m=>!hidden.includes(m))}
export function skinModeIndex(book){
 const map=new Map();
 for(const g of book?.groups||[]){const modes=modesForGroup(g);for(const e of g.entries){if(e.mapping?.kind!=='skins')continue;const a=map.get(e.mapping.id)||{modes:new Set(),unknown:false};if(!modes.length)a.unknown=true;for(const m of modes)a.modes.add(m);map.set(e.mapping.id,a)}}
 return map;
}
export function visibleSkin(row,index,hidden){
 const x=index.get(row.id);return !x||x.unknown||visibleModes([...x.modes],hidden);
}
export function collapseSkins(rows,collapse=true){
 const buckets=new Map();
 for(const row of rows){
   // Matching names, class and icon are a display heuristic, never proof of same model.
   const k=collapse&&row.kind==='skins'&&row.icon?JSON.stringify([row.name.normalize('NFKC').toLocaleLowerCase('de-DE'),row.type,row.subtype,row.weight,row.icon]):row.kind+':'+row.id;
   const a=buckets.get(k)||new Map();a.set(row.id,row);buckets.set(k,a);
 }
 return [...buckets.values()].map(m=>{
  const variants=[...m.values()].sort((a,b)=>a.id-b.id),first=variants[0],statuses=new Set(variants.map(x=>x.status));
  return {...first,variants,status:statuses.size===1?first.status:'mixed'};
 });
}
export function matrixColumns(groups,search='',hidden=[]){
 const q=search.trim().toLocaleLowerCase('de-DE');
 return groups.filter(g=>visibleModes(modesForGroup(g),hidden)&&(!q||(g.name+' '+g.notes).toLocaleLowerCase('de-DE').includes(q)));
}
export function matrixRows(groups){
 const labels=[...new Set(groups.flatMap(g=>g.entries.map(e=>e.name)))];
 return labels.map(name=>({name,cells:groups.map(g=>g.entries.filter(e=>e.name===name))}));
}
export function getHidden(storage,key){try{const x=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(x)?x.filter(m=>MODES.includes(m)):[]}catch{return []}}
