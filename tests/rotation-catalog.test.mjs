import test from 'node:test';
import assert from 'node:assert/strict';
import {MAP_LIST,PET_LIST,mergeMaps,petPanel} from '../assets/rotation-catalog.js';
import {defaultState} from '../assets/model.js';
import {parseBackup,backupData} from '../assets/backup.js';
test('Source maps and pets retain counts and WvW optional',()=>{assert.equal(MAP_LIST.length,70);assert.equal(PET_LIST.length,67);assert.equal(mergeMaps([]).length,69);assert.equal(mergeMaps([],{wvw:true}).length,70)});
test('Additive merge preserves IDs, priority, assignment and aliases; repeat is idempotent',()=>{const old=[{id:'m1',n:'Wüstenhochland',r:'PoF',p:3,a:'Test'},{id:'m2',n:'Die Verwüstung',r:'PoF',p:1,a:''}];const merged=mergeMaps(old);assert.deepEqual(merged.slice(0,2),old);assert.equal(merged.filter(m=>m.n.includes('Wüsten')).length,1);assert.equal(merged.some(m=>m.n==='Das Ödland'),false);assert.equal(mergeMaps(merged).length,merged.length)});
test('Pet selections per character retained in backup and manual panel',()=>{const s=defaultState();s.chars={A:{done:[],prof:'Ranger',pets:['ncpet1']},B:{done:[],prof:'Ranger'}};assert.deepEqual(parseBackup(JSON.stringify(backupData(s))).chars.A.pets,['ncpet1']);assert.ok(petPanel(s,'A').includes('1 / 67'));assert.ok(petPanel(s,'B').includes('0 / 67'));assert.ok(!petPanel(s,'A',true).includes('data-pet-id="ncpet1"'))});
