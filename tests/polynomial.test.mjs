import assert from 'node:assert/strict';
import {solve} from '../mathematical-engine/polynomial/quadratic.mjs';
let count=0, repeated=0, priorErrors=0;
for(let A=-50;A<=50;A++)for(let B=-50;B<=50;B++)for(let C=-50;C<=50;C++){
  const a=A/10,b=B/10,c=C/10,r=solve(a,b,c);
  const D=BigInt(B)**2n-4n*BigInt(A)*BigInt(C);
  assert.equal(r.kind,A?(D<0n?'empty':D===0n?'double':'pair'):B?'linear':C?'empty':'all');
  assert.equal(r.roots.length,r.kind==='pair'?2:['double','linear'].includes(r.kind)?1:0);
  if(A){
    const [x,y]=r.vertex;
    assert.ok(Math.abs(2*A*x+B)<1e-12);
    assert.ok(Math.abs((A*x+B)*x+C-10*y)<1e-10);
    if(!D){repeated++; if(b*b!==4*a*c)priorErrors++}
    if(D>0n){
      const [u,v]=r.roots;
      assert.ok(u<v&&Math.abs(A*(u+v)+B)<1e-11&&Math.abs(A*u*v-C)<1e-11);
    }
  }
  for(const x of r.roots) assert.ok(Math.abs((A*x+B)*x+C)<1e-10);
  count++;
}
for(const v of [NaN,Infinity,'1',5.1,.05,null]) assert.throws(()=>solve(v,1,1));
console.log({count,repeated,priorErrors});
