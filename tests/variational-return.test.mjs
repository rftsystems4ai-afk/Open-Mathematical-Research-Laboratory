import assert from 'node:assert/strict';
import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs?v=92';
import {analyseVariationalReturn} from '../mathematical-engine/models/variational-return.mjs?v=92';
function scalar(rate,initial=0,profile='browser'){return prepareSystem({nodeFields:['x'],edgeFields:[],nodes:[[initial]],edges:[],parameters:{},nodeRates:{x:rate},edgeRates:{},fluxes:{}},{profile})}
for(const a of [-.5,.3]){
 const r=analyseVariationalReturn(scalar(a+'*x'),{period:1,steps:100});
 assert.equal(r.status,'computed');assert.ok(Math.abs(r.returnMap.fine[0][0]-Math.exp(a))<1e-9);
 assert.ok(r.closure.passed);assert.equal(r.spectrum.classification,a<0?'inside':'outside')
}
const hidden=analyseVariationalReturn(scalar('-x*(x^2-1e-40)/(x^2+1e-40)'),{period:1,steps:100});
assert.equal(hidden.status,'computed');assert.ok(Math.abs(hidden.returnMap.fine[0][0]-Math.E)<1e-9);assert.equal(hidden.spectrum.classification,'outside');
const sys=prepareSystem({nodeFields:['x','y','a','b'],edgeFields:[],nodes:[[1,0,1,0]],edges:[],parameters:{c1:.05,c2:.1,w1:Math.SQRT2,w2:Math.SQRT2+1},nodeRates:{x:'c1*(1-x^2-y^2)*x-w1*y',y:'c1*(1-x^2-y^2)*y+w1*x',a:'c2*(1-a^2-b^2)*a-w2*b',b:'c2*(1-a^2-b^2)*b+w2*a'},edgeRates:{},fluxes:{}});
const T=2*Math.PI,angle=-T*Math.SQRT2;
const raw=analyseVariationalReturn(sys,{period:T,steps:400});assert.equal(raw.status,'withheld');assert.ok(raw.closure.rawRelative>1);assert.equal(raw.returnMap,null);
const twisted=analyseVariationalReturn(sys,{period:T,steps:400,rotations:[[0,1,angle],[2,3,angle]],neutralVectors:[[0,1,0,0],[0,0,0,1]],closureTolerance:1e-6,mapTolerance:1e-5});
assert.equal(twisted.status,'computed');assert.ok(twisted.closure.fineRelative<1e-7);assert.ok(twisted.closure.matchingSamples>=8);
assert.ok(Math.abs(twisted.returnMap.fine[0][0]-Math.exp(-.2*Math.PI))<1e-6);
assert.ok(Math.abs(twisted.returnMap.fine[2][2]-Math.exp(-.4*Math.PI))<1e-6);
assert.ok(twisted.neutralDiagnostics.every(v=>v.relativeUnitResidual<1e-6));
assert.throws(()=>analyseVariationalReturn(sys,{period:T,steps:20,rotations:[[0,1,angle],[1,2,angle]]}));
assert.equal(analyseVariationalReturn(scalar('abs(x)'),{period:1,steps:32}).status,'withheld');
const wrong=prepareSystem({nodeFields:['x','y'],edgeFields:[],nodes:[[0,0]],edges:[],parameters:{},nodeRates:{x:'x',y:'-2*y'},edgeRates:{},fluxes:{}});
const wrongReturn=analyseVariationalReturn(wrong,{period:1,steps:60,rotations:[[0,1,Math.PI/2]]});
assert.equal(wrongReturn.status,'withheld');assert.equal(wrongReturn.symmetry.status,'sampled-inconsistent');assert.ok(wrongReturn.symmetry.maxRelativeJacobianMismatch>0.1);assert.equal(wrongReturn.spectrum,null);
console.log('Variational scalar maps, exact narrow derivative, relative two-plane rotation, two supplied neutral vectors, invalid rotations and nonsmooth withholding passed.');
