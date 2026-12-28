// Exact rational intervals for rational-only expression chains. Comparisons
// cross-multiply; rational components remain bounded by the evaluator limits.
import {decimal,op,number} from './arithmetic.mjs';
export const rationalBounds=xs=>xs.map(x=>decimal(String(x)));
const zero=[0n,1n], sign=r=>r[0]<0n?-1:r[0]>0n?1:0;
export const compareRationals=(a,b)=>sign([a[0]*b[1]-b[0]*a[1],1n]);
const cmp=compareRationals;
export const rationalText=r=>r[1]===1n?String(r[0]):r.join('/');
const neg=r=>[-r[0],r[1]];
const abs=r=>r[0]<0n?neg(r):r;
const hull=xs=>xs.reduce(([l,h],x)=>[cmp(x,l)<0?x:l,cmp(x,h)>0?x:h],[xs[0],xs[0]]);
export function exactRange(name,a,b) {
 if(!a||(b===null))return null;
 const [l,h]=a, spansZero=sign(l)<=0&&sign(h)>=0;
 if(name==='neg')return [neg(h),neg(l)];
 if(name==='abs')return hull(spansZero?[abs(l),abs(h),zero]:[abs(l),abs(h)]);
 if(!b)return null;
 const [p,q]=b;
 if(name==='+')return [op('+',l,p),op('+',h,q)];
 if(name==='-')return [op('-',l,q),op('-',h,p)];
 if(name==='/'&&sign(p)<=0&&sign(q)>=0)return null;
 if(name==='*'||name==='/')return hull([op(name,l,p),op(name,l,q),op(name,h,p),op(name,h,q)]);
 if(name==='^'){
  if(cmp(p,q)!==0||p[1]!==1n||(spansZero&&sign(p)<=0))return null;
  const v=[op('^',l,p),op('^',h,p)];
  if(spansZero)v.push(zero);
  return hull(v);
 }
 return null;
}
// Convert a finite binary64 to its EXACT rational representation, not its
// shortest decimal spelling, for directed comparisons at mixed transitions.
const buf=new DataView(new ArrayBuffer(8));
function parts(x){
 buf.setFloat64(0,x,false);
 const w=buf.getBigUint64(0,false), sign=w>>63n?-1n:1n;
 const exponent=Number((w>>52n)&2047n), frac=w&((1n<<52n)-1n);
 const mantissa=sign*(exponent?frac+(1n<<52n):frac), power=BigInt((exponent||1)-1075);
 return power>=0n?[mantissa<<power,1n]:[mantissa,1n<<(-power)];
}
function step(x,up){
 if(x===0)return up?Number.MIN_VALUE:-Number.MIN_VALUE;
 buf.setFloat64(0,x,false);
 const w=buf.getBigUint64(0,false);
 buf.setBigUint64(0,w+((x>0)===up?1n:-1n),false);
 return buf.getFloat64(0,false);
}
export function numericEnclosure(r){
 if(!r)return null;
 const a=number(r[0]),b=number(r[1]);
 const lo=cmp(parts(a),r[0])>0?step(a,false):a;
 const hi=cmp(parts(b),r[1])<0?step(b,true):b;
 return Number.isFinite(lo)&&Number.isFinite(hi)?[lo,hi]:null;
}
