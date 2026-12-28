import {validate} from './grid.mjs';
import {rat} from '../parser/arithmetic.mjs';

// Only accept integer components before reducing. No rounded candidate comparisons.
function ratio(a,b=1){
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))throw Error('Integer range exceeded');
  const [p,q]=rat(BigInt(a),BigInt(b));
  return {value:Number(p)/Number(q),exact:q===1n?String(p):p+'/'+q,p,q};
}
export const optimisationGrid={a:[-4,4],b:[-8,8],c:[-5,5],probe:[-4,4,10]};
export function optimum(s){
  validate(s,optimisationGrid,{goal:['min','max']});
  const {a,b,c,probe,goal}=s;
  const point=(p,q=1)=>({x:ratio(p,q),y:ratio(a*p*p+b*p*q+c*q*q,q*q)});
  const candidates=[point(-4),point(4)];
  if(a&&Math.abs(b)<8*Math.abs(a))candidates.splice(1,0,point(-b,2*a));
  const cmp=(u,v)=>(u.y.p*v.y.q-v.y.p*u.y.q)*(goal==='min'?1n:-1n);
  const best=candidates.reduce((u,v)=>cmp(u,v)<0n?u:v);
  const winners=candidates.filter(u=>cmp(u,best)===0n);
  const t=Math.round(probe*10);
  return {candidates,winners,constant:!a&&!b,probe:point(t,10),slope:ratio(2*a*t+10*b,10),
    rows:Array.from({length:321},(_,i)=>{const x=(i-160)/40;return [x,(a*x+b)*x+c]})};
}
export const quadratureGrid={left:[-3,3],right:[-3,3],pairs:[1,20]};
export function quadrature(s){
  validate(s,quadratureGrid,{curve:['linear','cubic','quartic','absolute'],method:['mid','trap','simpson']});
  const {curve,left:l,right:r,pairs}=s;
  const [formula,F,P]={
    linear:['2x − 1',(x,d)=>(2*x-d)*d**3,x=>60*(x*x-x)],
    cubic:['x³ − x',(x,d)=>x**3*d-x*d**3,x=>15*x**4-30*x*x],
    quartic:['x⁴',(x,d)=>x**4,x=>12*x**5],
    absolute:['|x|',(x,d)=>Math.abs(x)*d**3,x=>30*x*Math.abs(x)]
  }[curve];
  // F(p,d) = d^4 f(p/d), P = 60 times an antiderivative.
  const n=2*pairs,d=2*n,h=r-l;
  const samples=Array.from({length:d+1},(_,i)=>{
    const p=l*d+i*h;
    return {x:p/d,mass:F(p,d),y:F(p,d)/d**4};
  });
  const total=type=>samples.reduce((sum,{mass},i)=>{
    const j=i/2;
    if(i%2)return sum+(type==='mid'?mass:0);
    if(type==='mid')return sum;
    const w=!j||j===n?1:type==='trap'?2:j%2?4:2;
    return sum+w*mass;
  },0);
  const exact=ratio(P(r)-P(l),60);
  const results=['mid','trap','simpson'].map((method,i)=>{
    const value=ratio(h*total(method),n*d**4*[1,2,3][i]);
    const delta=value.p*exact.q-exact.p*value.q;
    const error=rat(delta<0n?-delta:delta,value.q*exact.q);
    return {method,value,error:error[1]===1n?String(error[0]):error.join('/')};
  });
  const trace=Array.from({length:361},(_,i)=>{
    const p=Math.min(l,r)*360+i*Math.abs(h);
    return [p/360,F(p,360)/360**4];
  });
  return {formula,n,samples,results,exact,trace};
}
