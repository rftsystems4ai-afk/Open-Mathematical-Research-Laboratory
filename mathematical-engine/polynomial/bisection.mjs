// Coordinates stay rational. Coefficients and initial bounds are integer
// millionths, so the sign of every Horner evaluation is exact.
import {decimal,rat,number} from '../parser/arithmetic.mjs';
const scale=1000000n;
function fixed(s){
  if(typeof s==='string')s=s.replace(/^([ \t]*)−/,'$1-');
  if(typeof s!=='string'||/[\r\n]/.test(s)||!/^[-+]?(?:\d{1,6}(?:\.\d{0,6})?|\.\d{1,6})$/.test(s.trim()))
    throw Error('Use ordinary decimals with at most six digits before and after the point.');
  const [a,b]=decimal(s.trim());
  return a*(scale/b);
}
function sign(x){return x>0n?1:x<0n?-1:0}
function digits(x,d){
  const s=x<0n?'-':'';
  let v=x<0n?-x:x;
  const whole=v/d;
  v%=d;
  let rest='';
  while(v){v*=10n;rest+=String(v/d);v%=d}
  return s+whole+(rest?'.'+rest:'');
}
export function bisect({coefficients,lo,hi,steps}){
  if(typeof coefficients!=='string'||coefficients.length>180||/[\r\n]/.test(coefficients)||
     !Number.isInteger(steps)||steps<0||steps>60)throw Error('Use up to 180 characters and 0–60 bisections.');
  const c=coefficients.split(',').map(fixed);
  if(c.length>9)throw Error('The maximum polynomial degree is eight.');
  if(c.every(x=>!x))throw Error('The zero polynomial vanishes everywhere. There is no isolated root to locate.');
  const left=fixed(lo),right=fixed(hi);
  if(right<=left)throw Error('The left bound must be smaller than the right bound.');
  // Return d^degree times the scaled polynomial at x/d.
  const value=(x,d)=>{
    let v=c[0],power=1n;
    for(const k of c.slice(1)){power*=d;v=v*x+k*power}
    return v;
  };
  let a=left,b=right,d=scale,l=sign(value(a,d)),h=sign(value(b,d));
  const rows=[];
  for(let i=0;i<=steps;i++){
    const m=a+b,md=2n*d,mid=sign(value(m,md));
    const exact=!l?2n*a:!h?2n*b:!mid?m:null;
    const kind=exact!==null?'exact':l!==h?'bracket':'unresolved';
    const x=exact??m;
    rows.push({i,lo:digits(a,d),hi:digits(b,d),l,h,mid:digits(m,md),sign:mid,kind,
      estimate:kind==='unresolved'?null:digits(x,md),
      error:kind==='unresolved'?null:digits(exact!==null?0n:b-a,md),
      from:number([(a*scale-left*d),(right-left)*d]),
      to:number([(b*scale-left*d),(right-left)*d]),
      fraction:kind==='unresolved'?null:number([(x*scale-left*md),(right-left)*md])});
    if(kind!=='bracket')break;
    a*=2n;b*=2n;d=md;
    if(mid===l){a=m;l=mid}else{b=m;h=mid}
  }
  const sampleDen=scale*160n;
  const values=Array.from({length:161},(_,i)=>{
    const v=value(left*160n+(right-left)*BigInt(i),sampleDen);
    return number(rat(v,scale*sampleDen**BigInt(c.length-1)));
  });
  const terms=[];
  for(const [i,k] of c.entries()){
    if(!k)continue;
    const deg=c.length-i-1,v=k<0n?-k:k;
    terms.push((k<0n?' − ':terms.length?' + ':'')+(v===scale&&deg?'':digits(v,scale))+
      (deg===0?'':deg===1?'x':'x^'+deg));
  }
  return {rows,last:rows.at(-1),values,formula:terms.join('').trim()};
}
