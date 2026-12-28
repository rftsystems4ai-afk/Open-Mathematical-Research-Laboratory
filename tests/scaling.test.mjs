import assert from 'node:assert/strict';
import {slope,trapezoid} from '../mathematical-engine/parser/sampling.mjs';
import {compile} from '../mathematical-engine/parser/expression.mjs';
let cases=0;
for(const k of [1e-200,1e-60,1e-12,1e-8,1,1e8,1e60,1e200]){
  const bind=s=>{
    const fn=compile('k*('+s+')');
    return x=>fn.evaluate({x,k});
  };
  for(const h of [1e-3,1e-4,1e-5]){
    for(const s of ['abs(x)','-abs(x)','abs(x)+2*x','abs(x)+1']){
      assert.equal(slope(bind(s),0,h),null,s+' at '+k);cases++;
    }
    for(const [s,x,d] of [['x',0,1],['x^2',0,0],['x^2',1,2],['sin(x)',0,1],['cos(x)',0,0],['exp(x)',0,1],['log(x)',1,1]]){
      const v=slope(bind(s),x,h);
      assert.ok(v!==null&&Math.abs(v/k-d)<1e-6,s+' at scale '+k+' step '+h+' returned '+v); cases++;
    }
  }
  for(const [s,j] of [['x^2',2/3],['abs(x)',1],['x',0],['sin(x)',0],['cos(x)',2*Math.sin(1)]]){
    for(const dir of [1,-1]){
      const v=trapezoid(bind(s),-dir,dir,1000);
      assert.ok(Math.abs(v/k-dir*j)<2e-6,s+' at '+k);cases++;
    }
  }
}
console.log(cases,'scaled derivative and integral checks passed');
