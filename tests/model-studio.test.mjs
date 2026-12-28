import assert from 'node:assert/strict';
import {test} from 'node:test';
import {freezePlan,restoreSnapshot,evaluateOutcome,planCSV,parseTraining,parseChallenge,parseOutcome} from '../mathematical-engine/models/model-studio.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
const tr=[[0,1.2],[1,3.4],[2,7.1],[3,11.7],[4,17.3],[5,23.2],[6,31.2],[7,39.4]],c=[8,9,10],o=[[8,49],[9,59.5],[10,71]];
const input=()=>({training:tr.map(r=>[...r]),challenge:[...c],tolerance:.5,models:['linear','quadratic','cubic'].map(type=>({name:type,type}))});
test('Frozen synthetic demo: lowest training error differs from best challenge; no mutation or refit',()=>{
 const s=freezePlan(input()),before=JSON.stringify(s),q=evaluateOutcome(s,o);
 assert.ok(s.candidates[2].training.rmse<s.candidates[1].training.rmse);
 assert.deepEqual(q.results.map(r=>r.status),['outside tolerance','within tolerance','outside tolerance']);
 assert.ok(q.results[1].score.rmse<q.results[2].score.rmse);
 assert.equal(s.points[2].range,'outside training range');
 assert.ok(s.points[2].spread>s.points[0].spread);
 assert.deepEqual(evaluateOutcome(s,[...o].reverse()),q);
 evaluateOutcome(s,o.map(([x,y])=>[x,y+20]));assert.equal(JSON.stringify(s),before);
 assert.equal(planCSV(s,q).trim().split('\n').length,10);
});
test('Fixed formula, custom and bounded candidates; undefined values and errors are preserved',()=>{
 const a=input();a.challenge=[8,9];a.models=[{name:'Singular at 8',type:'fixed',expression:'1/(x-8)'},{name:'Duplicate basis',type:'custom',bases:['x','x']},{name:'Known formula',type:'fixed',expression:'1+2*x+0.5*x^2'},{name:'bounded',type:'bounded',expression:'1+2*x+p*x^2',pLo:0,pHi:1,samples:41}];
 const s=freezePlan(a),r=evaluateOutcome(s,[[9,59.5],[8,49]]);
 assert.equal(s.candidates[0].predictions[0],null);assert.equal(s.candidates[1].status,'unresolved');
 assert.equal(r.results[0].score,null);assert.equal(r.results[1].score,null);
 assert.equal(r.results[2].score.rmse,0);assert.equal(r.results[2].status,'within tolerance');
 assert.ok(Math.abs(s.candidates[3].parameters[0]-.5)<.03);assert.equal(s.points[0].spread,null);
 assert.equal(s.points[1].spread,null);
});
test('Exact coordinate matching, inclusive error tolerance, rejected bad/out-of-range input',()=>{
 const a={training:[[0,1],[1,2]],challenge:[2],tolerance:.5,models:[{name:'A',type:'fixed',expression:'x+1'},{name:'B',type:'fixed',expression:'x'}]};
 const s=freezePlan(a);assert.equal(evaluateOutcome(s,[[2,3.5]]).results[0].status,'within tolerance');
 assert.equal(evaluateOutcome(s,[[2,3.500000000000001]]).results[0].status,'outside tolerance');
 for(const bad of [[[3,4]],[[2,4],[2,4]],[[2,NaN]],[]])assert.throws(()=>evaluateOutcome(s,bad));
 for(const bad of [{...a,challenge:[1]},{...a,challenge:[2,2]},{...a,tolerance:0},{...a,models:[a.models[0]]},{...a,models:[a.models[0],a.models[0]]},{...a,training:[[0,1]]}])assert.throws(()=>freezePlan(bad));
 assert.throws(()=>freezePlan({...a,models:[{name:'C',type:'fixed',expression:'1/0'},{name:'D',type:'fixed',expression:'1/0'}]}));
 assert.deepEqual(parseChallenge('x\n2\n3'),[2,3]);assert.deepEqual(parseOutcome('x,y\n2,3.5'),[[2,3.5]]);
 assert.equal(parseTraining('x,y\n0,1\n1,2').length,2);
 for(const bad of ['x\n2,3','x\nInfinity','x\n1e-999','x\n9007199254740993']) assert.throws(()=>parseChallenge(bad));
});
test('Checksum and replay: changed frozen point, changed tolerance, and new-file rejection',async()=>{
 const s=freezePlan(input());
 assert.deepEqual(restoreSnapshot(s),s);
 const bad=structuredClone(s);bad.candidates[1].predictions[0]+=1;assert.throws(()=>restoreSnapshot(bad));
 const envelope=await seal({format:'omrl-experiment',version:1,module:'model-studio.html',state:{snapshot:s,observations:null}});
 const recovered=await unseal(envelope);assert.equal(recovered.integrity,'checksum-matched');
 assert.deepEqual(restoreSnapshot(recovered.work.payload.state.snapshot),s);
 await assert.rejects(unseal(envelope.replace('linear','edited')));
 // A valid checksum is not trusted provenance: changes with a new checksum can
 // still be rejected by source replay; a completely new plan can be regenerated.
 const changed=await seal({format:'omrl-experiment',version:1,module:'model-studio.html',state:{snapshot:bad,observations:null}});
 assert.throws(()=>restoreSnapshot(JSON.parse(JSON.parse(changed).body).payload.state.snapshot));
});

test('Restore uses exact coordinate identity and scale-relative comparison; resealed changes rejected',async()=>{
 const spec={training:[[1,1e-20],[2,1e-20]],challenge:[0],tolerance:1e-100,models:[{name:'a',type:'fixed',expression:'1e-20'},{name:'b',type:'fixed',expression:'0'}]};
 const plan=freezePlan(spec),forged=structuredClone(plan);
 forged.candidates[0].predictions[0]=1e-12;
 const raw=await seal({format:'omrl-experiment',version:1,module:'model-studio.html',state:{snapshot:forged,observations:null}});
 const parsed=await unseal(raw);assert.equal(parsed.integrity,'checksum-matched');assert.throws(()=>restoreSnapshot(parsed.work.payload.state.snapshot));
 const point=structuredClone(plan);point.spec.challenge[0]=1e-14;assert.throws(()=>restoreSnapshot(point));
 const n=structuredClone(plan);n.candidates[0].training.n+=1e-12;assert.throws(()=>restoreSnapshot(n));
 assert.deepEqual(restoreSnapshot(plan),plan);
});
