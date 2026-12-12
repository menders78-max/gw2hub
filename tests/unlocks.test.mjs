import test from 'node:test';
import assert from 'node:assert/strict';
import {masteryRows,mountName,RG} from '../assets/localization.js';
const track={id:1,name:'Gleiten',region:'Maguuma',levels:[{name:'Grundlagen des Gleitschirms',point_cost:1},{name:'Aufwind-Verwendung',point_cost:2}]};
test('Individual localized level names and points retained',()=>{const r=masteryRows([{id:1,level:0}],[track])[0];assert.equal(r.h,1);assert.equal(r.levels[r.h].n,'Aufwind-Verwendung');assert.equal(r.levels[r.h].p,2)});
test('Unstarted and completed tracks use correct index',()=>{assert.equal(masteryRows([],[track])[0].h,0);assert.equal(masteryRows([{id:1,level:1}],[track])[0].h,2)});
test('Canonical mount labels and fallback',()=>{assert.equal(mountName({id:'skimmer',name:'Skimmer'}),'Schweberochen');assert.equal(mountName({id:'siege_turtle',name:'Turtle'}),'Belagerungs-Schildkröte');assert.equal(mountName({id:'future',name:'API-Name'}),'API-Name')});
test('Region labels',()=>{assert.equal(RG.Tyria,'Zentraltyria');assert.equal(RG.Maguuma,'Herz von Maguuma');assert.equal(RG.Jade,'End of Dragons')});
