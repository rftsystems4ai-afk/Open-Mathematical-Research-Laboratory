import assert from 'node:assert/strict';
import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs?v=92';
import {localStability,continueEquilibria} from '../mathematical-engine/models/system-stability.mjs';
import {analysePeriodicOrbit} from '../mathematical-engine/models/system-periodic.mjs';
const scalar=(expr,x=0,parameters={})=>prepareSystem({nodeFields:['x'],edgeFields:[],nodes:[[x]],edges:[],parameters,nodeRates:{x:expr},edgeRates:{},fluxes:{}});
for(const e of [16,20,24,28,32])for(const sign of [-1,1]){
 const system=scalar('('+sign+')*x*(x^2-1e-'+e+')/(x^2+1e-'+e+')');
 const local=localStability(system),periodic=analysePeriodicOrbit(system,{period:1,steps:24});
 // Exact derivative = -sign; a conservative withholding is acceptable.
 const wrong=sign===-1?'stable':'unstable';
 assert.notEqual(local.status,wrong,JSON.stringify(local));
 assert.notEqual(periodic.status,wrong,JSON.stringify(periodic));
}
const narrow=scalar('-x*(x^2-1e-40)/(x^2+1e-40)');
if(typeof narrow.exactJacobian==='function'){
 // Beyond the finite displacement ladder; exact rational derivative essential.
 assert.notEqual(localStability(narrow).status,'stable');
 assert.notEqual(analysePeriodicOrbit(narrow,{period:1,steps:24}).status,'stable');
 const multi=prepareSystem({nodeFields:['x','y'],edgeFields:[],nodes:[[0,0]],edges:[],parameters:{},nodeRates:{x:'-x*(x^2-1e-40)/(x^2+1e-40)',y:'-y'},edgeRates:{},fluxes:{}});
 const multiResult=analysePeriodicOrbit(multi,{period:1,steps:24});
 // True generator eigenvalues +1,-1, return multipliers e,e^-1.
 assert.notEqual(multiResult.status,'stable');
 assert.ok(multiResult.equilibriumJacobianCheck);
}
const fake={initial:[0],weights:[],parameters:{},autonomous:true,rhs:(_,x)=>[-x[0]*(x[0]**2-1e-40)/(x[0]**2+1e-40)],exactJacobian:()=>({ok:true,matrix:[[1]],lower:[[1]],upper:[[1]]})};
const cross=localStability(fake);assert.equal(cross.status,'unresolved');assert.equal(cross.jacobian.exactCrossCheck.status,'inconsistent');
const fold=continueEquilibria(scalar('a-x^2',1,{a:1}),{parameter:'a',values:[1,.1,.01,0],tolerance:1e-12,maxIterations:80});
assert.equal(fold.rows.at(-1).equilibrium.status,'converged');
assert.ok(!['stable','unstable'].includes(fold.rows.at(-1).stability.status));
for(const rate of ['-x','x']){
 const expected=rate==='-x'?'stable':'unstable',s=scalar(rate);
 assert.equal(localStability(s).status,expected);
 assert.equal(analysePeriodicOrbit(s,{period:1,steps:24}).status,expected);
}
console.log('PASS narrow rational derivative scale reversal, optional exact derivative cross-check, fold location sensitivity and ordinary linear controls.');
