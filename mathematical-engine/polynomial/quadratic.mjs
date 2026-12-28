// The three controls take exact tenths in [-5,5]. All integer products
// used for classification are below 2^53. Root coordinates are numerical.
export function solve(a,b,c) {
  const [A,B,C]=[a,b,c].map(x=>{
    if(!Number.isFinite(x)||Math.abs(x)>5||!Number.isInteger(10*x))
      throw Error('Coefficients must be tenths between −5 and 5');
    return Math.round(x*10);
  });
  if(!A) return {kind:B?'linear':C?'empty':'all', roots:B?[-C/B]:[]};
  const D=B*B-4*A*C,vertex=[-B/(2*A),-D/(40*A)];
  const result={discriminant:D/100,vertex};
  if(D<0) return {...result,kind:'empty',roots:[]};
  if(!D) return {...result,kind:'double',roots:[vertex[0]]};
  const q=-.5*(B+(B>=0?1:-1)*Math.sqrt(D));
  return {...result,kind:'pair',roots:[q/A,C/q].sort((x,y)=>x-y)};
}
