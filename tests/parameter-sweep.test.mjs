import assert from 'node:assert/strict';
import {calculateSweep,validateSweep,sweepCSV,scenarioCSV} from '../mathematical-engine/models/parameter-sweep.mjs';
const config={expression:'a*x+b',parameters:{a:1,b:2},parameter:'a',lo:-2,hi:2,probe:1,pLo:-2,pHi:4,spacing:'linear',pIntervals:20,xIntervals:100,selected:10};
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,a+' vs '+b);
let r=calculateSweep(config);assert.equal(r.scenarios.length,21);assert.equal(r.xs.length,101);assert.equal(r.baseline.probe,3);
for(const [i,q] of r.scenarios.entries()){near(q.probe,q.p+2);near(q.min,2-2*Math.abs(q.p));near(q.max,2+2*Math.abs(q.p));near(q.rms,Math.abs(q.p-1)*Math.sqrt(r.xs.reduce((s,x)=>s+x*x,0)/r.xs.length));if(i>0&&i<20)near(q.sensitivity.value,1);else assert.equal(q.sensitivity.value,null)}
assert.equal(r.scenarios[10].rms,0);assert.equal(sweepCSV(r).trim().split('\n').length,22);assert.equal(scenarioCSV(r).trim().split('\n').length,102);
r=calculateSweep({...config,pLo:.001,pHi:1000,spacing:'log'});near(r.scenarios[10].p,1,1e-12);assert.equal(r.scenarios[0].p,.001);assert.equal(r.scenarios.at(-1).p,1000);
r=calculateSweep({...config,expression:'1/(x-a)',parameters:{a:0},pLo:-1,pHi:1,probe:0});assert.equal(r.baseline.valid,100);assert.equal(r.scenarios[10].probe,null);assert.equal(r.scenarios[10].rms,null);assert.ok(r.scenarios[10].screenedGaps>0);assert.equal(r.scenarios[10].sensitivity.value,null);
r=calculateSweep({...config,expression:'abs(a)*x',parameters:{a:1},pLo:-1,pHi:1});assert.equal(r.scenarios[10].sensitivity.value,null);
for(const bad of [{pLo:1,pHi:1},{pLo:-1,pHi:3,spacing:'log'},{pHi:1000001},{probe:10},{selected:21},{parameter:'z'},{pIntervals:30},{xIntervals:150},{expression:'x',parameters:{}}])assert.throws(()=>validateSweep({...config,...bad}));
console.log('PASS linear and logarithmic sampling, scenario values, RMS, sensitivities, pole/corner withholding, validation and exports.');
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
const portable={format:'omrl-experiment',version:1,module:'universal.html',state:{expression:'a*x+b',parameters:{a:1,b:2},lo:-2,hi:2,overlay:false,animationParameter:'a',animationSpeed:'.15',sweep:validateSweep({...config,spacing:'log',pLo:.001,pHi:1000,selected:4})}};
const reconstructed=(await unseal(await seal(portable))).work.payload;
assert.deepEqual(reconstructed,portable);assert.deepEqual(calculateSweep(reconstructed.state.sweep),calculateSweep(portable.state.sweep));
assert.throws(()=>validateSweep({...config,pLo:999999.9999999999,pHi:1000000}));
console.log('PASS enhanced portable state and unresolved-grid guard.');
