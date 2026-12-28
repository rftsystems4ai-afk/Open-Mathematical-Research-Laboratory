import assert from 'node:assert/strict';
import {exact} from '../mathematical-engine/parser/exact.mjs';
for(const [e,v] of [["(1e16+1)-1e16","1"],["9007199254740993-9007199254740992","1"],["0.1+0.2","3/10"],["1/3+1/6","1/2"],["2^3^2","512"],["-2^2","-4"],["2^-3","1/8"],["(-2)^3","-8"],["1e-3","1/1000"],["0/3","0"],["1/(-2)","-1/2"],["(2/3)^-2","9/4"]])assert.equal(exact(e).value,v,e);
for(const e of ["0^0","1/0","0^-1","2^.5","2^2001","1e2001","sin(1)","2x","1+","(1","(2^2000)^2000"])assert.throws(()=>exact(e),undefined,e);
console.log('23 exact arithmetic checks passed');
