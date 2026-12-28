import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const valid='{"type":"reconstruction","spec":{"variables":["x"],"terms":["1","x"],"rows":[[0,2],[1,5],[2,8],[3,11]],"trainCount":3,"maxTerms":2}}';
function run(s){const p=spawnSync(process.execPath,['tools/run-research.mjs'],{input:s,encoding:'utf8'});return {status:p.status,body:JSON.parse(p.stdout)}}
for(const value of ['1e-999','9007199254740993','1.00000000000000001','1e999']){const r=run(valid.replace('[1,5]','['+value+',5]'));assert.equal(r.status,1);assert.match(r.body.error,/represented/)}
for(const raw of [valid.replace('"trainCount":3','"trainCount":2,"trainCount":3'),valid.replace('"trainCount":3','"trainCount":2,"train\\u0043ount":3')]){assert.equal(run(raw).status,1);assert.match(run(raw).body.error,/Duplicate/)}
assert.equal(run(valid).status,0);
const result=run('{"type":"enclosure","spec":{"expression":"x","bindings":{"x":["9007199254740993","9007199254740993"]}}}');
assert.equal(result.status,0);assert.equal(result.body.result.exactLower,'9007199254740993');
console.log('CLI lexical number/duplicate-key guards prevent silent rounding; quoted exact decimals preserved.');
