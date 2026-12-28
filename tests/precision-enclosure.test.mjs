import assert from 'node:assert/strict';
import {compilePrecision,precisionEnclosure} from '../mathematical-engine/parser/precision-enclosure.mjs';
import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs';
import {analyseMode,compareModeBackgrounds,validateBackgroundComparison} from '../mathematical-engine/models/mode-resonance.mjs';
const point=(expression,bindings={},bits=320)=>precisionEnclosure({expression,bindings,bits});
for(const x of ['1e-30','-1e-30','1e-50','-1e-50']){
 const r=point('exp(x)-1',{x},512);assert.ok(r.ok);assert.equal(r.result.rounded,Number(x));assert.equal(r.result.sign,x.startsWith('-')?'strictly-negative':'strictly-positive');
}
assert.equal(point('exp(0)-1').result.rounded,0);
assert.equal(point('exp(x)-exp(x)',{x:'1'}).result.rounded,null,'exact zero not asserted merely from an interval containing zero');
const tiny=point('exp(x)-1',{x:'1e-200'});assert.ok(tiny.ok);assert.equal(tiny.result.rounded,null);
assert.ok(point('exp(x)',{x:'-64'},512).ok);assert.ok(point('exp(x)',{x:'64'},512).ok);
for(const q of [
 {expression:'exp(x)',bindings:{x:'64.0000000000000000001'}},{expression:'exp(x)',bindings:{x:'-65'}},
 {expression:'1/(exp(x)-1)',kind:'box',bindings:{x:['-1','1']}},{expression:'abs(x)',kind:'partials',bindings:{x:'0'}},
 {expression:'x^0',bindings:{x:'0'}},{expression:'x^y',bindings:{x:'1',y:'2'}},{expression:'x^129',bindings:{x:'2'}},
 {expression:'sin(x)',bindings:{x:'1'}},{expression:'exp(x)',bindings:{x:['1','2']}},
 {expression:'exp(x)',kind:'box',bindings:{x:['2','1']}},{expression:'exp(x)',bindings:{x:'1'},bits:95},
 {expression:'exp(x)',bindings:{x:'1',extraneous:'0'}},{expression:'exp(x)',bindings:{x:NaN}},
 {expression:'exp(1);alert(1)',bindings:{}},{expression:'exp(x)',bindings:{x:'1'},kind:'invalid'}
])assert.equal(precisionEnclosure(q).ok,false,JSON.stringify(q));
const b=precisionEnclosure({expression:'exp(x-y)',kind:'box',bindings:{x:['0','5'],y:['0','5']}}),l=precisionEnclosure({expression:'exp(x-y)',kind:'line',bindings:{x:['0','5'],y:['0','5']}});
assert.ok(b.result.upper>100);assert.equal(l.result.rounded,1);
const line=compilePrecision('x^2').line({x:['-1','1']},96);assert.equal(line.lower,0);assert.equal(line.upper,1);assert.equal(line.secondDerivative.rounded,8);
const g=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[1e-20]],edges:[],parameters:{},nodeRates:{u:'exp(u)-1'},edgeRates:{},fluxes:{}});
assert.deepEqual(g.rhs(0,g.initial),[1e-20]);const J=g.linearisation(0,g.initial);assert.ok(J.ok);assert.equal(J.matrix[0][0],1);assert.equal(J.validatedPrecisionFallbacks,1);
const withheld=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[1]],edges:[],parameters:{},nodeRates:{u:'exp(u)-exp(u)'},edgeRates:{},fluxes:{}});
assert.throws(()=>withheld.rhs(0,withheld.initial),/retry withheld/);
const path={matrix:[['exp(x-y)-2']],period:1,background:{names:['x','y'],rows:[[0,0,0],[.5,5,5],[1,0,0]]}};
const r=analyseMode(path,{steps:60});assert.equal(r.status,'resolved');assert.ok(Math.abs(r.growth+1)<1e-7);assert.ok(r.coefficientResolution.fine.legacySumUnseenContribution>.001);assert.ok(r.coefficientResolution.fine.sumUnseenContribution<1e-12);assert.ok(r.coefficientResolution.fine.precisionRangeChecks>0);
const rescued=analyseMode({...path,matrix:[['-1/(1+x-y)']]},{steps:4,tolerance:1e-2});assert.equal(rescued.status,'resolved');assert.ok(rescued.coefficientResolution.coarse.precisionSubdivisions>0);assert.ok(rescued.coefficientResolution.coarse.legacyUnresolvedChecks>0);
const rationalNarrow=analyseMode({period:1,matrix:[['-1+2e12/(1+((t-.503)/1e-12)^2)']]},{steps:100});assert.notEqual(rationalNarrow.status,'resolved');assert.equal(rationalNarrow.growth,null);
const narrow=analyseMode({period:1,matrix:[['-1+2e12/(1+(sin(pi*(t-.503))/1e-12)^2)']]},{steps:100});assert.equal(narrow.status,'withheld');assert.equal(narrow.growth,null);
const orig={matrix:[['b-1']],period:1,background:{names:['b'],rows:[[0,0],[1,0]]}};
const consistent=compareModeBackgrounds({...orig,comparisonBackground:{names:['b'],rows:[[0,0],[.5,0],[1,0]]}},{steps:100,modes:[0]});
assert.equal(consistent.summary.resolved,1);assert.equal(consistent.results[0].backgroundComparison.status,'numerically-consistent');
const discrepant=compareModeBackgrounds({...orig,comparisonBackground:{names:['b'],rows:[[0,0],[.5,1],[1,0]]}},{steps:100,modes:[0]});
assert.equal(discrepant.summary.withheld,1);assert.equal(discrepant.results[0].growth,null);assert.equal(discrepant.backgroundComparison.originalResults[0].classification,'inside');assert.ok(Math.abs(discrepant.results[0].backgroundComparison.betweenTableAbsoluteGrowthDifference-.5)<1e-7);
assert.throws(()=>validateBackgroundComparison({...orig,comparisonBackground:{names:['z'],rows:[[0,0],[.5,1],[1,0]]}},{steps:100,modes:[0]}));
assert.throws(()=>validateBackgroundComparison({...orig,comparisonBackground:orig.background},{steps:100,modes:[0]}));
console.log('Precision sign, cancellation, exact-bound semantics, domain/limits, graph fallback, dependent ranges, narrow alias withholding and two-background separation passed.');
