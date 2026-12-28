import assert from 'node:assert/strict';
import {analyseMode,scanModes,validateModeSpec,validateModeScan} from '../mathematical-engine/models/mode-resonance.mjs?v=92';
const spec=(matrix,period=1,parameters={},background)=>({matrix,period,parameters,...(background?{background}:{})});
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' versus '+b);
let r=analyseMode(spec([['-0.2']],2),{steps:80});
assert.equal(r.status,'resolved');assert.equal(r.periodicity.status,'time-independent');assert.equal(r.classification,'inside');near(r.growth,-.2);near(r.spectralRadius,Math.exp(-.4));near(r.fineMatrix[0][0],Math.exp(-.4));near(r.columnAmplifications[0],Math.exp(-.4));
r=analyseMode(spec([['0','1'],['-1','0']],1.3),{steps:80});
assert.equal(r.status,'resolved');assert.equal(r.classification,'near-unit');near(r.fineMatrix[0][0],Math.cos(1.3));near(r.fineMatrix[0][1],Math.sin(1.3));near(r.fineMatrix[1][0],-Math.sin(1.3));near(r.maxColumnAmplification,1);
r=analyseMode(spec([['0.3','0'],['0','-0.7']]),{steps:64});
assert.equal(r.classification,'outside');near(r.growth,.3);
const mathieu=spec([['0','1'],['-(k^2+q*cos(2*pi*t))','-d']],1,{q:2,d:.02});
const scan=scanModes(mathieu,{modes:[2.5,2.8,3,3.14,3.3,3.6,3.8],steps:100});
assert.equal(scan.results.length,7);assert.equal(scan.summary.outside,2);assert.equal(scan.summary.inside,5);assert.equal(scan.peak.mode,3.14);assert.ok(scan.peak.growth>0.14);
assert.deepEqual(scan,scanModes(mathieu,{modes:[2.5,2.8,3,3.14,3.3,3.6,3.8],steps:100}));
// A narrow piecewise-linear pulse would be invisible on ordinary uniform
// RK nodes. All knots must enter both grids, even when narrower than a step.
const pulse=spec([['b']],1,{}, {names:['b'],rows:[[0,0],[.50001,0],[.50002,1000],[.50003,0],[1,0]]});
r=analyseMode(pulse,{steps:100,tolerance:1e-5});
assert.ok(r.coarseSteps>100);assert.equal(r.fineSteps,2*r.coarseSteps);assert.equal(r.status,'resolved');near(r.growth,.01,2e-8);near(r.fineMatrix[0][0],Math.exp(.01),2e-8);
const nearKnot=spec([['b']],.3,{}, {names:['b'],rows:[[0,1],[.03,1],[.3,1]]});
assert.equal(analyseMode(nearKnot,{steps:10}).status,'resolved');
const open=spec([['b']],1,{}, {names:['b'],rows:[[0,0],[1,1]]});
r=analyseMode(open,{steps:60});assert.equal(r.status,'inconclusive');assert.equal(r.periodicity.status,'sampled-inconsistent');assert.equal(r.growth,null);near(r.spectralRadius,Math.exp(.5));assert.ok(r.fineMatrix);
r=analyseMode(spec([['t']]),{steps:60});assert.equal(r.status,'inconclusive');assert.equal(r.periodicity.status,'sampled-inconsistent');assert.equal(r.growth,null);near(r.spectralRadius,Math.exp(.5));
for(const expr of ['1/(t-.503)','1/((t+1e16)-1e16-.503)']){r=analyseMode(spec([[expr]]),{steps:100});assert.equal(r.status,'failed');assert.match(r.reason,/domain screen/i);assert.equal(r.growth,null)}
// Adverse between-stage features can make both RK grids agree on the
// wrong answer. The periodic spike has exact scalar growth close to +1:
 // integral_0^1 (1+sin²(pi(t-c))/w²)^(-1) dt = 1/sqrt(1+1/w²).
const spike=spec([['-1+2e12/(1+(sin(pi*(t-.503))/1e-12)^2)']]);
r=analyseMode(spike,{steps:100,tolerance:1e-5});
assert.equal(r.status,'withheld');assert.equal(r.growth,null);assert.equal(r.coefficientResolution.status,'withheld');
assert.ok(r.coefficientResolution.fine.maxUnseenContribution>1);
assert.ok(-1+2e12/Math.sqrt(1+1e24)>.99);
const aliased=spec([['0.1+cos(800*pi*t)']]);
r=analyseMode(aliased,{steps:100,tolerance:1e-5});
assert.equal(r.status,'withheld');assert.equal(r.growth,null);assert.equal(r.coefficientResolution.status,'withheld');
r=analyseMode(spec([['0','100'],['-100','0']]),{steps:4});assert.ok(['failed','withheld'].includes(r.status));assert.equal(r.growth,null);
const mixed=scanModes(spec([['1/(k-1)']]),{modes:[0,1,2],steps:80});assert.equal(mixed.results[1].status,'failed');assert.equal(mixed.summary.failed,1);assert.equal(mixed.results[0].classification,'inside');assert.equal(mixed.results[2].classification,'outside');
for(const input of [
 spec([['x']]),spec([['1','2']]),spec([['1']],0),spec([['1']],1,{k:1}),spec([['1']],1,{p:Infinity}),spec([['1']],1,{}, {names:['b'],rows:[[.1,0],[1,1]]}),
 spec([['1']],1,{}, {names:['b'],rows:[[0,0],[0,1],[1,0]]}),spec([['1']],1,{}, {names:['b'],rows:[[0,0],[.9,1]]}),spec([['1']],1,{b:1},{names:['b'],rows:[[0,0],[1,0]]})
])assert.throws(()=>validateModeSpec(input));
for(const options of [{modes:[]},{modes:[0,0]},{modes:[NaN]},{modes:[1e7]},{modes:[0],steps:1001},{modes:[0],steps:3},{modes:[0],tolerance:0},{modes:[0],unitMargin:Infinity},{modes:[0],extra:true}])assert.throws(()=>validateModeScan(mathieu,options));
const large=spec(Array.from({length:8},()=>Array(8).fill('t+k+1')));
assert.throws(()=>validateModeScan(large,{modes:Array.from({length:128},(_,i)=>i),steps:1000}),/workload/i);
const validated=validateModeScan(pulse,{modes:[0],steps:100});assert.ok(validated.coarseSteps>100);assert.equal(validated.fineSteps,2*validated.coarseSteps);
console.log('PASS analytic constant flows, Mathieu scan/replay, aligned narrow background pulse, periodicity withholding, poles, stiff failures, retained failed modes, validators and workload bounds.');
