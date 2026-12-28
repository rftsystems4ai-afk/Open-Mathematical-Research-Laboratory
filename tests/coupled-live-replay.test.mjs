import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=90';
const prior=JSON.parse(readFileSync(new URL('../verification/coupled-system-live-example-2026-12-28.json',import.meta.url),'utf8'));
const result=runResearchAction(prior.spec,prior.action,prior.settings).result;
assert.deepEqual(result.summary,prior.result.summary);
let max=0;
const cmp=(a,b)=>{assert.equal(a.length,b.length);for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);max=Math.max(e,max);assert.ok(e<=5e-13*Math.max(1,Math.abs(a[i]),Math.abs(b[i])))}};
cmp(result.baseline.final,prior.result.baseline.final);
for(let i=0;i<result.runs.length;i++){const a=result.runs[i],b=prior.result.runs[i];assert.equal(a.status,b.status);assert.deepEqual(a.weightDraws,b.weightDraws);assert.deepEqual(a.initialDraws,b.initialDraws);assert.deepEqual(a.unresolvedWeightIndices,[]);assert.deepEqual(a.unresolvedInitialIndices,[]);cmp(a.final,b.final);cmp([a.finalDistance],[b.finalDistance]);}
console.log('Archived browser experiment preserved PRNG inputs, classifications and numerical values; max absolute difference '+max+'. New robust arithmetic/diagnostic fields deliberately supersede byte-identical v89 replay.');
