import assert from 'node:assert/strict';
import {compile} from '../mathematical-engine/parser/expression.mjs?v=91';
import {encloseRationalBox} from '../mathematical-engine/models/rational-enclosure.mjs?v=91';
const run=(expression,bindings={})=>encloseRationalBox({expression,bindings});
function yes(expression,bindings,a,b,sign){
 const r=run(expression,bindings);assert.equal(r.ok,true,JSON.stringify(r));
 assert.deepEqual([r.exactLower,r.exactUpper,r.sign],[a,b,sign],expression);return r;
}
function no(expression,bindings={}){const r=run(expression,bindings);assert.equal(r.ok,false,JSON.stringify(r));assert.ok(typeof r.reason==='string'&&r.reason);}
yes('x^2',{x:[-3,-2]},'4','9','strictly-positive');
yes('x^2',{x:[-3,2]},'0','9','nonnegative');
yes('x^3',{x:[-2,3]},'-8','27','undetermined');
yes('x^(-2)',{x:[-2,-1]},'1/4','1','strictly-positive');
yes('x^(-3)',{x:[-2,-1]},'-1','-1/8','strictly-negative');
yes('x^(-3)',{x:[1,2]},'1/8','1','strictly-positive');
yes('x^0',{x:[-2,-1]},'1','1','strictly-positive');
yes('x^(2+1)',{x:[-2,0]},'-8','0','nonpositive');
yes('abs(x)',{x:[-3,2]},'0','3','nonnegative');
yes('-abs(x)',{x:[-3,2]},'-3','0','nonpositive');
yes('1/(x^2+1)',{x:[-1,1]},'1/2','1','strictly-positive');
yes('1/x',{x:[-3,-2]},'-1/2','-1/3','strictly-negative');
yes('x*y',{x:[-2,3],y:[-4,5]},'-12','15','undetermined');
yes('0*x',{x:[-2,3]},'0','0','zero');
yes('x-x',{x:[-1,1]},'-2','2','undetermined');
yes('1/(x-x+1)',{x:[0,.1]},'10/11','10/9','strictly-positive');
yes('x+1e16-1e16',{x:['0.10000000000000001','0.10000000000000002']},'10000000000000001/100000000000000000','5000000000000001/50000000000000000','strictly-positive');
const a=yes('0.1+0.2',{},'3/10','3/10','strictly-positive');
assert.equal(a.lower,.3);assert.equal(a.upper,.30000000000000004);
const b=yes('-(0.1+0.2)',{},'-3/10','-3/10','strictly-negative');
assert.equal(b.lower,-.30000000000000004);assert.equal(b.upper,-.3);
yes('x',{x:[.5,.5]},'1/2','1/2','strictly-positive');
yes('x',{x:['1.000000000000000000000000001','1.000000000000000000000000001']},'1000000000000000000000000001/1000000000000000000000000000','1000000000000000000000000001/1000000000000000000000000000','strictly-positive');
yes('x',{x:['5e-324','5e-324']},'1/'+('2'+'0'.repeat(323)),'1/'+('2'+'0'.repeat(323)),'strictly-positive');
for(const [expression,bindings] of [
 ['1/x',{x:[-1,1]}],['1/x',{x:[0,1]}],['x^(-2)',{x:[0,2]}],['x^0',{x:[0,1]}],['0^0',{}],
 ['1/(x-x+1)',{x:[-1,1]}],['1/((x+1e16)-1e16-.503)',{x:[.5,.505]}],
 ['(x*1e308)-(x*1e308)',{x:[2,2]}],['x*1e-300',{x:['1e-100','1e-100']}],['1e309',{}],
 ['x',{x:['1e-500','1e-400']}],['x',{x:['1.00000000000000000001','1.00000000000000000000']}],
 ['sqrt(4)',{}],['sin(pi)',{}],['pi/pi',{}],['exp(0)',{}],['sqrt(4)+x',{x:[0,1]}],
 ['x^sqrt(4)',{x:[0,1]}],['x^0.5',{x:[0,1]}],['x^a',{x:[1,2],a:[2,2]}],
 ['x',{x:[1,0]}],['x',{x:[NaN,1]}],['x',{x:[Infinity,1]}],['x',{x:['1/3','1/2']}],
 ['x',{x:[0,1],extra:[0,1]}],['x',{}],['x',{x:[0]}],['x',{x:'0,1'}],['x',null]
])no(expression,bindings);
// Existing approximate evaluator/screen behaviour and exact workspace scope
// are separate; constant folding remains useful for ordinary plots.
assert.equal(compile('sin(pi)').evaluate(),0);
assert.equal(compile('sin(pi)').screen({}),true);
assert.equal(compile('sin(pi)').exactEnclosure({}).ok,false);
assert.equal(compile('sqrt(4)+x').evaluate({x:3}),5);
assert.ok(compile('sqrt(4)+x').screen({x:[0,1]}));
console.log('PASS rational interval endpoints, exact decimal strings, directed rounding, powers, sign, dependencies, poles, overflow/underflow, unsupported syntax and invalid bindings.');
