import {decimalDot,eliminate,inverseAndDeterminant} from './elimination.mjs';
import {decimal,op,number,rat} from '../parser/arithmetic.mjs';
export function analyse(a,b,c,d) {
  const {det,inverse}=inverseAndDeterminant([[a,b],[c,d]]);
  const [A,B,C,D]=[a,b,c,d].map(v=>decimal(String(v)));
  const tr=number(op('+',A,D)),delta=op('-',A,D);
  const disc=number(op('+',op('*',delta,delta),op('*',rat(4n),op('*',B,C))));
  const q=tr/2+(tr<0?-1:1)*Math.sqrt(Math.abs(disc))/2;
  const eigen=disc<0?[[tr/2,Math.sqrt(-disc)/2],[tr/2,-Math.sqrt(-disc)/2]]:
    disc===0?[[tr/2,0],[tr/2,0]]:[[q,0],[det/q,0]];
  return {det,tr,eigen,inverse};
}
export function investigate(m,p,q){
const [a,b,c,d]=m,r=analyse(...m),scale=Math.max(...m.map(Math.abs)),tol=1e-10;
const directions=[];for(const [l,im] of r.eigen){if(im!==0)continue;const rows=[[a-l,b],[c,d-l]].sort((u,v)=>Math.hypot(...v)-Math.hypot(...u)),[u,v]=rows[0],n=Math.hypot(u,v);if(n<=tol*scale)continue;const x=-v/n,y=u/n,residual=Math.hypot(a*x+b*y-l*x,c*x+d*y-l*y);if(!directions.some(e=>Math.abs(e.x*y-e.y*x)<tol))directions.push({x,y,l,residual})}
const {rank,solution,consistent,residual}=eliminate([[a,b],[c,d]],[p,q]);
const status=!consistent?'Inconsistent for the stored decimals':rank===2?'Unique solution (rounded)':rank===0?'Every vector is a solution':'Consistent, free variable set to zero';
return {rank,directions,status,solution,residual:solution?residual:null,scalar:a===d&&b===0&&c===0};
}
export function transform2([a,b,c,d],v){return [decimalDot([a,b],v),decimalDot([c,d],v)]}
export function multiply(A,[e,f,g,h]){
  const [a,c]=transform2(A,[e,g]),[b,d]=transform2(A,[f,h]);
  return [a,b,c,d];
}
export function interpolate(M,t){const T=decimal(String(t));
  return M.map((v,i)=>number(op('+',i===0||i===3?op('-',rat(1n),T):rat(0n),op('*',T,decimal(String(v))))))}

export function stability(m){const scale=Math.max(...m.map(Math.abs));if(!scale)return {singular:[0,0],condition:Infinity,rank:0,nullBasis:[[1,0],[0,1]],columnBasis:[],residual:0};const [a,b,c,d]=m.map(v=>v/scale),u=Math.hypot(a+d,b-c),v=Math.hypot(a-d,b+c),hi=(u+v)/2,lo=Math.abs(analyse(...m).det)/scale/scale/hi,rank=lo/hi>1e-10?2:1;const rows=[[a,b],[c,d]].sort((x,y)=>Math.hypot(...y)-Math.hypot(...x)),cols=[[a,c],[b,d]].sort((x,y)=>Math.hypot(...y)-Math.hypot(...x)),unit=x=>x.map(v=>v/Math.hypot(...x));const [r,s]=unit(rows[0]),n=[-s,r];return {singular:[hi*scale,lo*scale],condition:lo===0?Infinity:hi/lo,rank,nullBasis:rank===1?[n]:[],columnBasis:rank===1?[unit(cols[0])]:[[1,0],[0,1]],residual:rank===1?Math.hypot(m[0]*n[0]+m[1]*n[1],m[2]*n[0]+m[3]*n[1]):0}}
