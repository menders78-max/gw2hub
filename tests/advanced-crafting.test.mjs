import test from 'node:test';
import assert from 'node:assert/strict';
import {recipeGraph,expandPlan} from '../collection/advanced-crafting.js';
const r=(id,out,n,ins)=>({id,output_item_id:out,output_item_count:n,ingredients:ins.map(([id,count])=>({type:'Item',id,count})),disciplines:['Weaponsmith'],min_rating:1,flags:['AutoLearned']});
const graph=(rs,prices=[])=>({recipes:new Map(rs.map(x=>[x.output_item_id,[x]])),prices:new Map(prices.map(([id,unit_price,quantity])=>[id,{sells:{unit_price,quantity}}]))});
test('Shared stock and excess production are consumed only once',()=>{const g=graph([r(1,10,1,[[20,1],[30,1]]),r(2,20,1,[[40,2]]),r(3,30,1,[[40,2]]),r(4,40,3,[[50,2]])],[[50,10,10]]);const p=expandPlan(g,10,{stock:new Map([[40,1]])});assert.equal(p.made.filter(x=>x.item===40).length,1);assert.equal(p.made.find(x=>x.item===40).output,3);assert.equal(p.knownGold,20);assert.equal(p.unresolved.length,0)});
test('Buy scenario uses available market and aggregates quantity across branches',()=>{const g=graph([r(1,10,1,[[20,1],[30,1]]),r(2,20,1,[[40,2]]),r(3,30,1,[[40,2]])],[[40,10,3]]);const p=expandPlan(g,10,{strategy:'buy',stock:new Map()});assert.equal(p.purchases[0].count,2);assert.equal(p.unresolved[0].count,2);assert.equal(p.completeGold,null)});
test('Cycle terminates and unknown price never becomes complete zero',()=>{const g=graph([r(1,10,1,[[20,1]]),r(2,20,1,[[10,1]])]);const p=expandPlan(g,10);assert.ok(p.warnings.includes('Rezeptzyklus'));assert.equal(p.completeGold,null)});
test('Currencies remain separate and never count as zero gold total',()=>{const x=r(1,10,1,[[20,1]]);x.ingredients.push({type:'Currency',id:2,count:15});const p=expandPlan(graph([x],[[20,1,10]]),10,{amount:2,economy:{chars:[],failed:[],recipes:new Set(),wallet:new Map([[2,20]])}});assert.equal(p.currencies[0].count,30);assert.equal(p.currencies[0].covered,false);assert.equal(p.completeGold,null)});
test('Root is explicitly manufactured, not taken from stock; rounding by recipe output',()=>{const g=graph([r(1,10,3,[[20,2]])],[[20,5,100]]);const p=expandPlan(g,10,{amount:4,stock:new Map([[10,100]])});assert.equal(p.made[0].batches,2);assert.equal(p.made[0].output,6);assert.equal(p.knownGold,20)});
test('Graph is bounded and verifies recipe output IDs',async()=>{const req=async(p,a)=>{assert.equal(a,0);if(p.includes('search?output=10'))return [1,2];if(p.startsWith('/v2/recipes?'))return [r(1,10,1,[[20,1]]),r(2,99,1,[[30,1]])];if(p.includes('search?'))return [];return []};const g=await recipeGraph(req,10,{maxItems:1});assert.equal(g.recipes.get(10).length,1);assert.ok(g.issues.some(x=>x.includes('Gegenstandslimit')))});

test('Explicit root recipe beyond normal limit is included, not silently replaced',async()=>{
 const req=async(p)=>{if(p.includes('search?output=10'))return [1,2,3];if(p.startsWith('/v2/recipes?'))return [r(1,10,1,[[20,1]]),r(3,10,2,[[20,1]])];if(p.includes('search?'))return [];return []};
 const g=await recipeGraph(req,10,{maxRecipes:1,rootRecipe:3,maxItems:2});
 assert.ok(g.recipes.get(10).some(x=>x.id===3));
 assert.equal(expandPlan(g,10,{rootRecipe:3}).made.at(-1).recipe,3);
 assert.equal(expandPlan(g,10,{rootRecipe:99}).completeGold,null);
});
