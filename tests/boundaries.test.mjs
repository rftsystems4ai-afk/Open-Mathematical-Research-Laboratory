import assert from 'node:assert/strict';
import {exact} from '../mathematical-engine/parser/exact.mjs';
import {compile} from '../mathematical-engine/parser/expression.mjs';
import {number} from '../mathematical-engine/parser/arithmetic.mjs';
for(const base of [-512,-256,256,512])
  assert.equal(exact('('+base+')^1700').value,String(BigInt(base)**1700n));
for(const sign of ['','-']){
  assert.equal(exact(sign+'(2^1000)^16*2^383').value,sign+String(1n<<16383n));
  assert.equal(exact(sign+'1/((2^1000)^16*2^383)').denominator,String(1n<<16383n));
  assert.throws(()=>exact(sign+'(2^1024)^16'),/size/);
}
for(const f of [compile,exact]) {
  assert.doesNotThrow(()=>f(' '.repeat(511)+'1'));
  assert.throws(()=>f(' '.repeat(512)+'1'));
  assert.doesNotThrow(()=>f('-'.repeat(255)+'1'));
  assert.throws(()=>f('-'.repeat(256)+'1'));
  for(const s of ['1..0','.','1+()',')1','()','1 2','1e+','0^-2','1/(0.1+0.2-0.3)','(-1)^1.00000000000000001'])
    assert.throws(()=>f(s),undefined,s);
}
for(const e of ['1/sin(pi)','1/cos(pi/2)','tan(101*pi/2)','acos(1.00000000000000001)','1/((x+.2)-.3)','NaN','Infinity'])
  assert.throws(()=>compile(e).evaluate({x:.1}),undefined,e);
for(const [e,v] of [['(1e16+x)-1e16',1],['9007199254740993-9007199254740992',1],['(1e16+1)-1e16',1],['1/3+1/6',.5],['4^.5',2],['sqrt((1e16+1)-1e16)',1]])
  assert.equal(compile(e).evaluate({x:1}),v,e);
assert.equal(number([(1n<<53n)+1n,1n<<53n]),1);
assert.equal(number([(1n<<53n)+3n,1n<<53n]),1+2*Number.EPSILON);
assert.equal(number([3n,1n<<1075n]),2*Number.MIN_VALUE);
assert.throws(()=>number([1n,1n<<1075n]));
assert.equal(number([(1n<<15000n)+1n,(1n<<15000n)-1n]),1);
for(const e of ['(1e16+pi)-1e16','(1e16+sqrt(2))-1e16','(1-cos(1e-10))/1e-20'])
  assert.throws(()=>compile(e).evaluate(),/cancellation/);
assert.equal(compile('(1e16+sqrt(1))-1e16').evaluate(),1);
