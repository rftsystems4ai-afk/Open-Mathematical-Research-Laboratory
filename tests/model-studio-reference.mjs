import fs from 'node:fs';
import {freezePlan,evaluateOutcome,restoreSnapshot} from '../mathematical-engine/models/model-studio.mjs';
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(c=>{
 const s=freezePlan(c.spec),restored=restoreSnapshot(s),outcome=evaluateOutcome(s,c.outcomes);
 return {s,outcome,replay:JSON.stringify(restored)===JSON.stringify(s)};
})));
