import {grid} from './coordinates.mjs';
// Finite differences on both sides at two scales. Return no estimate for
// missing samples, indistinguishable abscissae, corners or unstable slopes.
export function slope(f,x,h,constant=false) {
  const a=x-h,b=x-h/2,c=x+h/2,d=x+h;
  if(!(a<b&&b<x&&x<c&&c<d))return null;
  const [l,m,y,n,r]=[a,b,x,c,d].map(f);
  if(![l,m,y,n,r].every(Number.isFinite))return null;
  if(constant)return 0;
  if(l===y&&m===y&&n===y&&r===y)return null;
  const left=2*((y-m)/(x-b))-(y-l)/(x-a);
  const right=2*((n-y)/(c-x))-(r-y)/(d-x);
  const raw=(r-l)/(d-a),fine=(n-m)/(c-b);
  if(![left,right,raw,fine].every(Number.isFinite))return null;
  // A fixed absolute tolerance would turn small corners into horizontal tangents.
  const change=Math.max(Math.abs(l-y),Math.abs(m-y),Math.abs(n-y),Math.abs(r-y));
  const noise=Number.EPSILON*Math.max(Math.abs(l),Math.abs(m),Math.abs(y),Math.abs(n),Math.abs(r));
  if(!Number.isFinite(change)||change<=16*noise)return null;
  const tolerance=(1e-5*change+8*noise)/h;
  if(!Number.isFinite(tolerance))return null;
  if(Math.abs(left-right)>tolerance||Math.abs(raw-fine)>tolerance)return null;
  return raw;
}
export function sum(values){
  let total=0,correction=0;
  for(const v of values){
    if(!Number.isFinite(v))return NaN;
    const next=total+v;
    correction+=Math.abs(total)>=Math.abs(v)?(total-next)+v:(v-next)+total;
    total=next;
  }
  return total+correction;
}
export function trapezoid(f,a,b,n){
  const step=(b-a)/n,at=grid(a,b,n);
  const values=Array.from({length:n+1},(_,i)=>{
    const v=f(at(i));
    if(!Number.isFinite(v))return NaN;
    const part=v*(i===0||i===n?step/2:step);
    return part===0&&v!==0&&a!==b?NaN:part;
  });
  return sum(values);
}
