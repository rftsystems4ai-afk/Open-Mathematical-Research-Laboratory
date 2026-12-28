// Narrow fallback: only an explicit cancellation failure of the original
// evaluator may be retried. Resolve only if an outward interval yields one
// non-underflowing binary64 result. No general relaxation of other guards.
import {compilePrecision} from './precision-enclosure.mjs';
const cancellation=e=>/Unresolved cancellation in (?:approximate arithmetic|smooth derivative)/.test(String(e?.message??e));
export function allowPrecisionCancellation(engine,source){
 let precise,attempted=false;
 function get(){if(!attempted){attempted=true;try{precise=compilePrecision(source)}catch{}}if(!precise)throw Error('Expression is outside the validated precision subset.');return precise}
 function bindings(v){return Object.fromEntries(engine.variables.map(n=>[n,v[n]]))}
 function resolve(p){if(p.rounded===null)throw Error('Outward interval does not select one non-underflowing rounded result.');return p.rounded}
 return {...engine,
  evaluate(v={}){
   try{return engine.evaluate(v)}catch(e){
    if(!cancellation(e))throw e;
    try{return resolve(get().point(bindings(v),320))}catch(f){throw Error(e.message+'; precision retry withheld: '+f.message)}
   }
  },
  smoothPartials(v={},keys=engine.variables){
   const ordinary=engine.smoothPartials(v,keys);
   if(ordinary.ok||!cancellation(ordinary.reason))return ordinary;
   try{
    const p=get().partials(bindings(v),keys,320),value=resolve(p.value),partials=Object.create(null),lower=Object.create(null),upper=Object.create(null);
    for(const k of keys){partials[k]=resolve(p.partials[k]);lower[k]=p.partials[k].lower;upper[k]=p.partials[k].upper;}
    return {ok:true,value,partials,lower,upper,method:'validated-precision-cancellation'};
   }catch(e){return {ok:false,reason:ordinary.reason+'; precision retry withheld: '+e.message}}
  }
 };
}
