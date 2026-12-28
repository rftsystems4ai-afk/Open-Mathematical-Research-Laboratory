import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {exampleSystem} from '../mathematical-engine/models/coupled-system.mjs?v=88';
function run(args=[],request){const p=spawnSync(process.execPath,['tools/run-research.mjs',...args],{input:request===undefined?undefined:JSON.stringify(request),encoding:'utf8'});return {status:p.status,data:JSON.parse(p.stdout)}}
const example=run(['--example','diffusion']);
assert.equal(example.status,0);assert.ok(example.data.result.result.maxAbs<1e-7);
const spec=exampleSystem('diffusion'),p={type:'coupled',action:'perturb',spec,options:{duration:.5,steps:20,seed:3,trials:4,weightRelative:.05,initialAbsolute:.001,threshold:.1}};
const a=run([],p),b=run([],p);assert.equal(a.status,0);assert.equal(a.data.result.result.summary.withinThreshold,4);assert.deepEqual(a,b);
const r=run([],{type:'reconstruction',spec:{variables:['x'],terms:['1','x'],rows:[[0,2],[1,5],[2,8],[3,11]],trainCount:3,maxTerms:2}});assert.equal(r.status,0);assert.ok(r.data.result.candidates.some(c=>c.terms.length===2&&c.holdout?.rmse<1e-10));
assert.equal(run([],{type:'coupled',action:'simulate',spec:{}}).status,1);
console.log('Headless examples, seeded replay, heldout equation fit and error envelope passed');
