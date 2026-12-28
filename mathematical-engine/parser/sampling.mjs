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
  const tolerance=1e-5*Math.max(1,Math.abs(left),Math.abs(right),Math.abs(fine));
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
  const step=(b-a)/n;
  const values=Array.from({length:n+1},(_,i)=>{
    const v=f(i===n?b:a+(b-a)*(i/n));
    if(!Number.isFinite(v))return NaN;
    const part=v*(i===0||i===n?step/2:step);
    return part===0&&v!==0&&a!==b?NaN:part;
  });
  return sum(values);
}
