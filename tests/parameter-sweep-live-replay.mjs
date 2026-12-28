import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unseal} from '../mathematical-engine/storage/integrity.mjs';
import {calculateSweep,sweepCSV,scenarioCSV} from '../mathematical-engine/models/parameter-sweep.mjs';
import {analyseFunction} from '../mathematical-engine/models/function-analysis.mjs';
import {calculateComparison} from '../mathematical-engine/models/comparison.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('../verification/parameter-sweep-live-example-2026-12-28.json',import.meta.url),'utf8'));
for(const [k,v] of Object.entries(fixture.files))assert.equal(createHash('sha256').update(v).digest('hex'),fixture.sha256[k]);
const s=(await unseal(fixture.files.work)).work.payload.state,r=calculateSweep(s.sweep);
assert.deepEqual(s.sweep.parameters,{a:1,b:2});assert.equal(s.sweep.spacing,'log');assert.equal(s.sweep.selected,30);assert.equal(s.sweep.pIntervals,40);assert.equal(s.sweep.xIntervals,200);
function checkCSV(a,b){
 const rows=str=>str.trim().split('\n').map(r=>r.split(','));a=rows(a);b=rows(b);assert.deepEqual(a[0],b[0]);assert.equal(a.length,b.length);let differing=0;const max={};
 for(let i=1;i<a.length;i++)for(let j=0;j<a[0].length;j++){
  if(a[i][j]===b[i][j])continue;
  assert.ok(a[i][j]!==''&&b[i][j]!=='','withheld status changed');
  const x=Number(a[i][j]),y=Number(b[i][j]),key=a[0][j];
  assert.ok(Number.isFinite(x)&&Number.isFinite(y));
  const error=Math.abs(x-y);assert.ok(error<=Math.max(2e-12,2e-6*Math.max(Math.abs(x),Math.abs(y))),key+' mismatch');
  differing++;max[key]=Math.max(max[key]||0,error);
 }
 return {differing,maximumDifferences:max};
}
const sweep=checkCSV(sweepCSV(r),fixture.files.sweepCSV),curve=checkCSV(scenarioCSV(r),fixture.files.curveCSV);
const browserSens=fixture.files.sweepCSV.trim().split('\n').slice(1).map(row=>row.split(',')[2]).filter(v=>v!=='').map(Number);
const browserSensitivityMaxError=Math.max(...browserSens.map(v=>Math.abs(v-1)));
assert.ok(browserSensitivityMaxError<3e-6);assert.equal(analyseFunction(s.analysis).rows.length,401);assert.equal(calculateComparison(s.comparison).rows.length,601);
console.log(JSON.stringify({scenarioCount:r.scenarios.length,curveSamples:r.xs.length,selected:r.scenarios[30].p,sweep,curve,browserSensitivityMaxError,allThreeSnapshotsReconstructed:true},null,2));
