// Coordinates derived from decimal inputs. Evaluate the affine formula as
// integers before making a single binary64 conversion. No cumulative steps.
import {decimal, number, op} from './arithmetic.mjs';
const dec=x=>decimal(String(x));
export const product=(x,y)=>number(op('*',dec(x),dec(y)));
export const offset=(x,h)=>number(op('+',dec(x),dec(h)));

function sequence([a,b],[c,d],n) {
  if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid grid size');
  const start=a*d*BigInt(n), delta=c*b-a*d, den=b*d*BigInt(n);
  return i=>number([start+delta*BigInt(i),den]);
}
export const grid=(lo,hi,n)=>sequence(dec(lo),dec(hi),n);
export function centred(centre,width,n){
  const c=dec(centre),w=dec(width);
  return sequence(op('-',c,w),op('+',c,w),n);
}
// Match a pointer to the exact sample when it actually lands on one.
export function inspect(at,n,fraction) {
  if(!Number.isFinite(fraction)||fraction<0||fraction>1)return null;
  const i=fraction*n,j=Math.round(i);
  if(Math.abs(i-j)<=32*Number.EPSILON*n)return at(j);
  const lo=dec(at(0)),hi=dec(at(n));
  return number(op('+',lo,op('*',op('-',hi,lo),dec(fraction))));
}
// Preserve decimal precision for narrow views where short tick labels coincide.
export function labels(values) {
  for(let p=4;p<=16;p++){
    const t=values.map(v=>String(Number(v.toPrecision(p))));
    if(new Set(t).size===t.length)return t;
  }
  return values.map(String);
}
