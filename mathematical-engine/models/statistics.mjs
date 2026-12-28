import {validate} from './grid.mjs';
import {binomial,fraction,counts} from '../discrete/finite.mjs';
export const distributionGrid={offset:[-3,3],scale:[1,4],threshold:[-6,12,10]};
const phi=z=>Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
// Integrate the Gaussian density around zero. Evaluate the smaller tail
// directly via the continued fraction for Mills' ratio away from the centre.
export function normalTail(z){
  if(!Number.isFinite(z)||z<0||z>30)throw Error('Normal argument outside supported range');
  if(z<2){
    let term=z,sum=z;
    for(let k=1;k<=48;k++){term*=-z*z/(2*k);sum+=term/(2*k+1)}
    return .5-sum/Math.sqrt(2*Math.PI);
  }
  let f=0;
  for(let j=160;j>=1;j--)f=j/(z+f);
  return phi(z)/(z+f);
}
function poisson(mean,k){
  if(k<0)return [0,1,0];
  let mass=Math.exp(-mean),cdf=mass;
  for(let j=1;j<=k;j++){mass*=mean/j;cdf+=mass}
  let term=mass,upper=0;
  for(let j=k+1;j<200;j++){
    term*=mean/j;upper+=term;
    if(term<upper*Number.EPSILON)break;
  }
  return [cdf<.5?cdf:1-upper,upper<.5?upper:1-cdf,mass];
}
export function distribution(s){
  validate(s,distributionGrid,{family:['normal','uniform','exponential','poisson']});
  const {family,offset:m,scale:d,threshold:x}=s;
  const k=Math.round(x*10)-10*m,z=k/(10*d);
  let lower,upper,height,mean,variance,rows,formula;
  if(family==='normal'){
    const tail=normalTail(Math.abs(z));
    lower=z<0?tail:1-tail;upper=z<0?1-tail:tail;
    height=phi(z)/d;mean=m;variance=d*d;formula='Normal · centre '+m+', standard deviation '+d;
    const l=Math.min(m-4*d,x),h=Math.max(m+4*d,x);
    rows=Array.from({length:401},(_,i)=>{const t=l+(h-l)*i/400;return [t,phi((t-m)/d)/d]});
  }else if(family==='uniform'){
    lower=Math.min(1,Math.max(0,z));upper=Math.min(1,Math.max(0,(10*d-k)/(10*d)));
    height=z>=0&&z<=1?1/d:0;mean=m+d/2;variance=d*d/12;
    formula='Uniform on ['+m+', '+(m+d)+']';
    rows=[[Math.min(m-1,x),0],[m,0],[m,1/d],[m+d,1/d],[m+d,0],[Math.max(x,m+d+1),0]];
  }else if(family==='exponential'){
    lower=z>0?-Math.expm1(-z):0;upper=z>0?Math.exp(-z):1;
    height=z<0?0:upper/d;mean=m+d;variance=d*d;formula='Exponential · starts at '+m+', mean excess '+d;
    const h=Math.max(x,m+6*d);
    rows=[[Math.min(x,m-1),0],[m,0],...Array.from({length:401},(_,i)=>{
      const u=(h-m)*i/400;return [m+u,Math.exp(-u/d)/d];
    })];
  }else{
    [lower,upper,height]=poisson(d,Math.floor(k/10));
    if(k%10)height=0;
    mean=m+d;variance=d;formula='Poisson · shifted by '+m+', rate '+d;
    rows=Array.from({length:Math.max(18,Math.ceil(x)-m)+1},(_,j)=>[m+j,poisson(d,j)[2]]);
  }
  if(![lower,upper,height,mean,variance].every(Number.isFinite)||Math.abs(lower+upper-1)>1e-13||
      Math.min(lower,upper)<0||Math.max(lower,upper)>1)throw Error('Probability check failed.');
  return {lower,upper,height,mean,variance,rows,formula};
}
export const testGrid={n:[1,60],k:'n',p:[0,100],alpha:[1,20]};
const D=100000000n;
// Invert P_p(X >= k) = alpha/200 on a fixed grid using integer comparisons.
// Round each endpoint outwards. The upper endpoint follows by symmetry.
function lowerLimit(n,k,alpha){
  if(k===0)return 0n;
  const coeff=Array.from({length:n+1},(_,j)=>counts(n,j).unordered);
  let lo=0n,hi=D;
  const cutoff=BigInt(alpha)*D**BigInt(n);
  while(hi-lo>1n){
    const mid=(lo+hi)/2n;
    let sum=0n;
    for(let i=k;i<=n;i++)sum+=coeff[i]*mid**BigInt(i)*(D-mid)**BigInt(n-i);
    if(200n*sum<=cutoff)lo=mid;else hi=mid;
  }
  return lo;
}
export function inference(s){
  validate(s,{...testGrid,k:[0,s.n]});
  const {n,k,p,alpha}=s,law=binomial({n,k,p,event:'le'});
  const lower=law.probability;
  const upper=k===0?fraction(1n,1n):fraction(law.rows[k-1].cdf.den-law.rows[k-1].cdf.num,law.rows[k-1].cdf.den);
  const tail=lower.num*upper.den<upper.num*lower.den?lower:upper;
  const pvalue=tail.num*2n>=tail.den?fraction(1n,1n):fraction(2n*tail.num,tail.den);
  const reject=pvalue.num*100n<BigInt(alpha)*pvalue.den;
  const interval=[Number(lowerLimit(n,k,alpha))/Number(D),Number(D-lowerLimit(n,n-k,alpha))/Number(D)];
  const rows=law.rows.map((r,i)=>{
    const left=r.cdf,right=i?law.rows[i-1].cdf:null;
    return {i,mass:r.mass,reject:200n*left.num<BigInt(alpha)*left.den||
      !!right&&200n*(right.den-right.num)<BigInt(alpha)*right.den};
  });
  if(rows[k].reject!==reject)throw Error('Decision check failed');
  return {interval,lower,upper,pvalue,reject,rows};
}
