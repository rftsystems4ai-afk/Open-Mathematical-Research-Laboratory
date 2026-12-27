import {compile} from '../mathematical-engine/parser/expression.mjs';
import assert from 'node:assert/strict';
const cases=[['2+3*4',{},14],['(2+3)*4',{},20],['-2^2',{},-4],['2^3^2',{},512],['2^-2',{},.25],['8/4/2',{},1],['sin(pi/2)',{},1],['log(e)',{},1],['sqrt(9)',{},3],['A*x+y',{A:2,x:3,y:4},10],['1e-3',{},.001],['abs(-3)',{},3]];
for(const [s,v,w] of cases)assert.ok(Math.abs(compile(s).evaluate(v)-w)<1e-12,s);
for(const s of ['','2+','sin(','2x','x.foo','alert(1)','1;2','1e999','('.repeat(257)])assert.throws(()=>compile(s),undefined,s);
for(const s of ['1/0','sqrt(-1)','log(0)','exp(1000)','x'])assert.throws(()=>compile(s).evaluate(),undefined,s);
assert.deepEqual(compile('b*x+a*x').variables,['a','b','x']);
console.log('27 regression checks passed');
