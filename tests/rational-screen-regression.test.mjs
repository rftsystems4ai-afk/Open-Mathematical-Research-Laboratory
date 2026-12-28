import assert from 'node:assert/strict';
import {compile} from '../mathematical-engine/parser/expression.mjs';
import {analyseFunction} from '../mathematical-engine/models/function-analysis.mjs';
import {calculateSweep} from '../mathematical-engine/models/parameter-sweep.mjs';
import {calculateComparison} from '../mathematical-engine/models/comparison.mjs';
const shifted='(x+1e16)-1e16-0.503';
const x={x:[.5,.505]};
for(const expression of [`1/(${shifted})`,`1/abs(${shifted})`,`1/((${shifted})^2)`,`1/(exp((x+1e16)-1e16)-exp(.503))`]){
  assert.equal(compile(expression).screen(x),false,expression);
}
for (const expression of [`1/(${shifted})`,`1/abs(${shifted})`]) {
  const s={expression,parameters:{},lo:0,hi:1,point:.2,intervals:100};
  const result=analyseFunction(s);
  assert.equal(result.integral.ok,false,expression);
  assert.equal(result.safe[101],false,expression);
  const cmp=calculateComparison({expressions:[expression,'0'],visible:[true,true],parameters:{},lo:0,hi:1,intervals:200});
  assert.equal(cmp.safe[101][0],false,expression);
  assert.equal(cmp.pairs[0].candidates.length,0,expression);
}
const s=calculateSweep({expression:'1/((x+1e16)-1e16-a-0.503)',parameters:{a:0},parameter:'a',lo:0,hi:1,probe:.2,pLo:-.02,pHi:.02,spacing:'linear',pIntervals:10,xIntervals:100,selected:5});
assert.equal(s.baseline.screenedGaps,1);
assert.ok(s.scenarios.every(r=>r.screenedGaps>=1));
assert.equal(s.scenarios[5].rms,0); // RMS is sampled, not continuous.
for(const [e,b] of [
 ['sqrt(x^2)',{x:[-.1,.1]}],
 ['1/(x^2+0.01)',{x:[-.1,.1]}],
 ['1/((x+1e16)-1e16+0.1)',{x:[.5,.505]}],
 ['1/(x^(-2))',{x:[-2,-1]}],
 ['log((x+1e16)-1e16)',{x:[.5,.505]}],
])assert.equal(compile(e).screen(b),true,e);
console.log('PASS exact rational cancellation and mixed-domain checks, integral/plot/sweep gap propagation, benign controls.');
