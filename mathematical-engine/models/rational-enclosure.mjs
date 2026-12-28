// Verified exact rational interval arithmetic over a closed real-variable box.
// This narrow workspace provides a containment proof, not an exact optimiser,
// symbolic simplifier, sampled range, or a guarantee of machine evaluation.
import {compile} from '../parser/expression.mjs?v=92';
export function encloseRationalBox(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['expression','bindings'].includes(k))||typeof input.expression!=='string'||!Object.hasOwn(input,'bindings'))
  return {ok:false,reason:'Enter an expression and one closed box interval for every named variable.'};
 try{
  const e=compile(input.expression);
  const enclosure=e.exactEnclosure(input.bindings);
  return {...enclosure,expression:input.expression,variables:e.variables};
 }catch(err){return {ok:false,expression:input.expression,reason:'Expression withheld: '+String(err?.message||err)}}
}
