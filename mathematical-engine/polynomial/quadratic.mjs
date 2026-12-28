// The three controls take exact tenths in [-5,5]. All integer products
// used for classification are below 2^53. Root coordinates are numerical.
function coefficients(a,b,c) {
  return [a,b,c].map(x=>{
    if(!Number.isFinite(x)||Math.abs(x)>5||!Number.isInteger(10*x))
      throw Error('Coefficients must be tenths between −5 and 5');
    return Math.round(x*10);
  });
}
export function solve(a,b,c){
  const [A,B,C]=coefficients(a,b,c);
  if(!A) return {kind:B?'linear':C?'empty':'all', roots:B?[-C/B]:[]};
  const D=B*B-4*A*C,vertex=[-B/(2*A),-D/(40*A)];
  const result={discriminant:D/100,vertex};
  if(D<0) return {...result,kind:'empty',roots:[]};
  if(!D) return {...result,kind:'double',roots:[vertex[0]]};
  const q=-.5*(B+(B>=0?1:-1)*Math.sqrt(D));
  return {...result,kind:'pair',roots:[q/A,C/q].sort((x,y)=>x-y)};
}

import {decimal,number} from '../parser/arithmetic.mjs';
// Keep Horner evaluation and the derivative on the coefficient lattice.
// Reuse these identical samples for the graph, pointer and CSV.
export function polynomial(a,b,c){
  const [A,B,C]=coefficients(a,b,c).map(BigInt);
  return x=>{
    const [p,q]=decimal(String(x));
    return [x,number([(A*p+B*q)*p+C*q*q,10n*q*q]),number([2n*A*p+B*q,10n*q])];
  };
}
