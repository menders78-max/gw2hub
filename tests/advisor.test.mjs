import test from 'node:test';
import assert from 'node:assert/strict';
import {skinMembers,buildAdvisor} from '../collection/advisor.js';
import {emptyPlan,groupKey} from '../collection/planning.js';
const a={id:'a',skins:{ids:[1]}},b={id:'b',skins:{ids:[2]}},g=(id,ids)=>({id,name:id,source:'Test',entries:ids.map(id=>({mapping:{kind:'skins',id,name:'Skin '+id}}))});
const x=g('ach1w',[1,2,2,3]),y=g('ach2w',[1,2,3,4,5]);
const p={...emptyPlan(),budget:250,shopping:[{id:2,name:'2',quote:{item:10,price:100,at:100}},{id:3,name:'3',quote:{item:11,price:120,at:100}}]};
test('Advisor deduplicates IDs, excludes unconfirmed groups and guests by default',()=>{assert.equal(skinMembers(x).skins.length,3);assert.equal(buildAdvisor([x,y,g('suggest1',[2])],a,p).length,1);assert.equal(buildAdvisor([x],null,p).length,0);assert.equal(buildAdvisor([g('suggest1',[2])],a,p,null,{includeSuggestions:true}).length,1)});
test('Duo shows only intersection of known missing skins, never same account',()=>{assert.deepEqual(buildAdvisor([x],a,p,b,{mode:'duo'})[0].common.map(s=>s.id),[3]);assert.equal(buildAdvisor([x],a,p,a,{mode:'duo'}).length,0);assert.equal(buildAdvisor([x],a,p,{id:'b'},{mode:'duo'}).length,0)});
test('Budget estimates require every missing skin priced, current snapshots and no shared item',()=>{const opts={mode:'budget',now:101};assert.equal(buildAdvisor([x],a,p,null,opts)[0].estimate,220);assert.equal(buildAdvisor([x],a,{...p,budget:200},null,opts).length,0);assert.equal(buildAdvisor([x],a,p,null,{...opts,now:3600101}).length,0);assert.equal(buildAdvisor([x],a,{...p,shopping:p.shopping.slice(0,1)},null,opts).length,0);const dup=structuredClone(p);dup.shopping[1].quote.item=10;assert.equal(buildAdvisor([x],a,dup,null,opts).length,0)});
test('Unknown members exclude near-complete and budget, suggestions never qualify for budget',()=>{const z={...x,entries:[...x.entries,{}]};assert.equal(buildAdvisor([z],a,p).length,0);assert.equal(buildAdvisor([z],a,p,null,{mode:'budget',now:101}).length,0);assert.equal(buildAdvisor([g('suggest1',[2])],a,p,null,{mode:'budget',now:101,includeSuggestions:true}).length,0)});
test('Favorites and limit apply across categories; private book keys are distinct',()=>{const q={...p,favorites:[groupKey(y,true)]};assert.equal(buildAdvisor([x,y],a,q,null,{mode:'favorites',privateBook:true})[0].group.id,y.id);assert.equal(buildAdvisor([x,y],a,q,null,{mode:'favorites'}).length,0);assert.equal(buildAdvisor([x,y],a,q,null,{mode:'all',limit:1}).length,1)});

import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
test('Advisor UI controls and module syntax exist in both environments',()=>{
 for(const root of ['collection','collection-preview']){
  const html=readFileSync(new URL('../'+root+'/matrix.html',import.meta.url),'utf8');
  for(const name of ['advisor','advisor-mode','advisor-partner','advisor-suggestions','advisor-results','advisor-status'])assert.ok(html.includes('id="'+name+'"'),name);
  assert.match(html,/0\.1\.0-alpha\.10/);
  const app=readFileSync(new URL('../'+root+'/matrix-app.js',import.meta.url),'utf8');
  assert.match(app,/from '\.\/advisor\.js'/);
  for(const file of ['advisor.js','matrix-app.js']){
   const p=new URL('../'+root+'/'+file,import.meta.url);
   const r=spawnSync(process.execPath,['--check',p.pathname],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
  }
 }
});
