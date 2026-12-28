import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unseal} from '../mathematical-engine/storage/integrity.mjs';
import {restoreSnapshot,evaluateOutcome,planCSV} from '../mathematical-engine/models/model-studio.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('../verification/model-studio-live-example-2026-12-28.json',import.meta.url),'utf8'));
for(const [k,v] of Object.entries(fixture.files))assert.equal(createHash('sha256').update(v).digest('hex'),fixture.sha256[k]);
const a=await unseal(fixture.files['plan.json']),b=await unseal(fixture.files['report.json']);
assert.equal(a.integrity,'checksum-matched');assert.equal(b.integrity,'checksum-matched');
assert.equal(a.work.payload.state.observations,null);assert.deepEqual(a.work.payload.state.snapshot,b.work.payload.state.snapshot);
const s=restoreSnapshot(b.work.payload.state.snapshot),r=evaluateOutcome(s,b.work.payload.state.observations),csv=planCSV(s,r);
const rows=v=>v.trim().split('\n').map(l=>l.split(','));const x=rows(csv),y=rows(fixture.files['results.csv']);
assert.equal(x.length,y.length);let changed=0,maxDifference=0;
for(let i=0;i<x.length;i++){assert.equal(x[i].length,y[i].length);for(let j=0;j<x[i].length;j++){
 if(x[i][j]===y[i][j])continue;
 assert.ok(i>0&&[3,4,5].includes(j)&&x[i][j]!==''&&y[i][j]!=='');const a=+x[i][j],b=+y[i][j];assert.ok(Number.isFinite(a)&&Number.isFinite(b));
 const d=Math.abs(a-b);assert.ok(d<=1e-11*Math.max(1,Math.abs(a),Math.abs(b)));changed++;maxDifference=Math.max(maxDifference,d);
}}
console.log(JSON.stringify({tested_release:fixture.tested_release,checksum:'both matched',same_frozen_snapshot:true,csv_byte_identical:csv===fixture.files['results.csv'],changed_numeric_fields:changed,maximum_absolute_difference:maxDifference,results:r.results.map(v=>({name:v.name,status:v.status,rmse:v.score.rmse,maxAbs:v.score.maxAbs,within:v.score.within})),svg_checks:fixture.svg_checks,node:process.version},null,2));
