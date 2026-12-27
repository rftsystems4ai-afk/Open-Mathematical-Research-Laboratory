import assert from 'node:assert/strict';
import {compile} from '../mathematical-engine/parser/expression.mjs';
for(const [e,v] of [["cbrt(-8)",-2],["0^2",0],["0e-999",0],["tan(0)",0],["tan(pi/2-0.000001)",999999.999979],["2^(-3)^2",512]])assert.ok(Math.abs(compile(e).evaluate()-v)<=1e-8*Math.max(1,Math.abs(v)),e);
for(const e of ["0^0","1e-999","tan(pi/2)","tan(-pi/2)","tan(3*pi/2)","0^-1","(-8)^(1/3)"])assert.throws(()=>compile(e).evaluate(),undefined,e);
console.log('13 domain cases passed');
