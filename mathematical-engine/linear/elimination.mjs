import {decimal,number,op,rat} from '../parser/arithmetic.mjs';
const asRat=x=>decimal(String(x));
const nonzero=x=>x[0]!==0n;
const dot=(a,x)=>a.reduce((s,v,j)=>op('+',s,op('*',asRat(v),asRat(x[j]))),rat(0n));
export function decimalDot(a,x){
  if(a.length!==x.length||!a.every(Number.isFinite)||!x.every(Number.isFinite))throw Error('Invalid dot product');
  return number(dot(a,x));
}
export function validate(A,b) {
  if(!Array.isArray(A)||!A.length||A.length>8||!Array.isArray(A[0])||!A[0].length||A[0].length>8||
     Array.from(A).some(r=>!Array.isArray(r)||r.length!==A[0].length||!Array.from(r).every(Number.isFinite))||
     (b!==undefined&&(!Array.isArray(b)||b.length!==A.length||!Array.from(b).every(Number.isFinite))))
    throw Error('Expected a finite rectangular matrix, dimensions 1–8, and a matching target if supplied');
}
// Exact Gauss-Jordan reduction on the decimal representations of accepted values.
// Only display copies, solution coordinates and residual norms are floating point.
function reduce(A,B,show) {
  const n=A.length,m=A[0].length,steps=[],pivots=[];
  const R=A.map((r,i)=>[...r,...B[i]].map(asRat));
  const record=label=>{if(show)steps.push({label,matrix:R.map(r=>r.map(number))})};
  record('Initial augmented matrix');
  let det=rat(1n);
  for(let j=0,k=0;j<m&&k<n;j++){
    let p=k;
    for(let i=k+1;i<n;i++) {
      const [a,b]=R[i][j], [c,d]=R[p][j];
      if((a<0n?-a:a)*d>(c<0n?-c:c)*b) p=i;
    }
    if(!nonzero(R[p][j])) continue;
    if(p!==k){
      [R[p],R[k]]=[R[k],R[p]];
      det[0]=-det[0];
      record('Swap rows '+(p+1)+' and '+(k+1));
    }
    const q=R[k][j];
    det=op('*',det,q);
    R[k]=R[k].map(v=>op('/',v,q));
    record('Normalise row '+(k+1));
    for(let i=0;i<n;i++) if(i!==k&&nonzero(R[i][j])){
      const t=R[i][j];
      R[i]=R[i].map((v,h)=>op('-',v,op('*',t,R[k][h])));
      record('Eliminate column '+(j+1)+' in row '+(i+1));
    }
    pivots.push(j); k++;
  }
  return {R,steps,pivots,det:pivots.length===n?det:rat(0n)};
}
export function inverseAndDeterminant(A){
  validate(A);
  if(A.length!==A[0].length) throw Error('Square matrix required');
  const {R,det}=reduce(A,A.map((r,i)=>r.map((_,j)=>+(i===j))),false);
  return {det:number(det),inverse:nonzero(det)?R.flatMap(r=>r.slice(A.length).map(number)):null};
}
export function eliminate(A,b){
  validate(A,b);
  if(!Array.isArray(b)) throw Error('Missing target');
  const m=A[0].length,{R,steps,pivots}=reduce(A,b.map(v=>[v]),true);
  const rank=pivots.length,consistent=!R.slice(rank).some(r=>nonzero(r[m]));
  const x=Array(m).fill(0);
  pivots.forEach((j,i)=>x[j]=number(R[i][m]));
  const residual=Math.hypot(...A.map((r,i)=>number(op('-',dot(r,x),asRat(b[i])))));
  if(!Number.isFinite(residual)) throw Error('Residual outside numerical range');
  return {steps,rank,nullity:m-rank,consistent,solution:consistent?x:null,residual};
}
