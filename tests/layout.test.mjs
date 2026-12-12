import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {APP_VERSION} from '../assets/version.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('HTML loads external CSS and app module via relative paths',()=>{assert.match(html,/<link rel="stylesheet" href="\.\/assets\/style\.css">/);assert.match(html,/<script type="module" src="\.\/assets\/app\.js"><\/script>/);assert.doesNotMatch(html,/<style>|<script>/);for(const path of ['style.css','app.js','api.js','backup.js','model.js','localization.js','version.js','dashboard.js','characters.js'])assert.ok(existsSync(new URL('../assets/'+path,import.meta.url)))});
test('All modules parse and release metadata matches',()=>{for(const path of ['app.js','api.js','backup.js','model.js','localization.js','version.js','dashboard.js','characters.js']){const r=spawnSync(process.execPath,['--check',new URL('../assets/'+path,import.meta.url).pathname],{encoding:'utf8'});assert.equal(r.status,0,r.stderr)}assert.equal(JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version,APP_VERSION)});
