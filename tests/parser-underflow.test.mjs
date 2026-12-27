import assert from 'node:assert/strict';
import {compile} from '../mathematical-engine/parser/expression.mjs';
for(const e of ["1e-200*1e-200","1e-300/1e100","exp(-1000)","10^-999","1e-300^2","(1e-200*1e-200)^0","1/(1e-200*1e-200)"])assert.throws(()=>compile(e).evaluate(),undefined,e);
for(const [e,v] of [["0*1e-300",0],["0/1e100",0],["0^2",0],["1e-100*1e-100",1e-200],["exp(0)",1],["1e-300/1e-100",1e-200]])assert.ok(Math.abs(compile(e).evaluate()-v)<=Math.abs(v)*1e-14,e);
console.log('13 underflow checks passed');
