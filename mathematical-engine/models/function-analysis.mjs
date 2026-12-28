// Numerical analysis of a supported real expression. Candidates are not proofs.
import {compile} from '../parser/expression.mjs?v=92';
import {slope,sum} from '../parser/sampling.mjs';
import {calculateComparison,validateComparison} from './comparison.mjs';
export const ANALYSIS_INTERVALS=Object.freeze([100,200,600]);
const finite=Number.isFinite;
export function validateAnalysis(s){
 if(!s||typeof s!=='object'||typeof s.expression!=='string'||!ANALYSIS_INTERVALS.includes(s.intervals)||!finite(s.point)||s.point<s.lo||s.point>s.hi)throw Error('Enter valid analysis settings and a tangent point inside the domain.');
 const v=validateComparison({expressions:[s.expression,'0'],visible:[true,true],parameters:s.parameters,lo:s.lo,hi:s.hi,intervals:2*s.intervals});
 return {expression:s.expression,parameters:v.parameters,lo:v.lo,hi:v.hi,intervals:s.intervals,point:s.point};
}
const sample=(e,p,x)=>{try{const y=e.evaluate({...p,x});return finite(y)?y:null}catch{return null}};
const screen=(e,box,a,b)=>{try{return e.screen({...box,x:[a,b]})}catch{return false}};
// Golden-section bracket refinement assumes a single local extremum.
// Do not label the output stationary or claim a rigorous enclosure.
function refine(e,p,box,a,b,kind){
 if(!screen(e,box,a,b))return null;
 const sign=kind==='minimum'?1:-1,ratio=(Math.sqrt(5)-1)/2;
 let best=null;
 for(let i=0;i<64;i++){
  if(b-a<=Math.max(1e-10,32*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))))break;
  const l=b-ratio*(b-a),r=a+ratio*(b-a);
  if(!(a<l&&l<r&&r<b))break;
  const yl=sample(e,p,l),yr=sample(e,p,r);
  if(yl===null||yr===null)return null;
  for(const [x,y] of [[l,yl],[r,yr]])if(!best||sign*y<sign*best.y)best={x,y};
  if(sign*yl<sign*yr)b=r;else if(sign*yl>sign*yr)a=l;else{a=l;b=r}
 }
 const x=a+(b-a)/2,y=sample(e,p,x);
 if(y===null)return null;
 if(best&&best.x>=a&&best.x<=b&&sign*best.y<sign*y)return {...best,lo:a,hi:b,kind};
 return {x,y,lo:a,hi:b,kind};
}
function turns(e,p,box,rows,safe){
 const candidates=[];let unresolved=0,limited=false;
 for(let i=1;i<rows.length-1;i++){
  if(candidates.length>=80){limited=true;break}
  const y=rows[i][1];let j=i;
  if(y===null||rows[i-1][1]===null)continue;
  while(j+1<rows.length&&rows[j+1][1]===y)j++;
  if(j+1===rows.length){i=j;continue}
  const left=rows[i-1][1],right=rows[j+1][1];
  const kind=right===null?null:(left>y&&right>y?'minimum':left<y&&right<y?'maximum':null);
  if(kind){
   if(j-i>1||safe.slice(i,j+2).some(q=>!q[0]))unresolved++;
   else{
    const q=refine(e,p,box,rows[i-1][0],rows[j+1][0],kind);
    if(q)candidates.push(q);else unresolved++;
   }
  }
  i=j;
 }
 return {candidates,unresolved,limited};
}
function tangent(e,p,box,s){
 const x=s.point,y=sample(e,p,x);
 if(y===null)return {ok:false,reason:'Function value is undefined or unresolved.'};
 const h=Math.min((s.hi-s.lo)/100,Math.max(1e-4,Math.abs(x)*1e-6),(x-s.lo)/2,(s.hi-x)/2);
 if(!(h>0)||!screen(e,box,x-h,x+h))return {ok:false,reason:'Need a screened two-sided neighbourhood inside the analysis domain.'};
 const f=t=>sample(e,p,t),constant=!e.variables.includes('x'),m1=slope(f,x,h,constant),m2=slope(f,x,h/2,constant);
 if(m1===null||m2===null||!finite(m1)||!finite(m2)||!finite(m2-m1))return {ok:false,reason:'Two-sided slope unresolved or unstable at this scale (possible corner or numerical limit).'};
 return {ok:true,x,y,slope:m2,coarseSlope:m1,step:h/2,difference:Math.abs(m2-m1)};
}
function simpson(rows,stride,span){
 const n=(rows.length-1)/stride,values=rows.filter((_,i)=>i%stride===0).map(r=>r[1]);
 if(n%2||values.some(v=>v===null))return null;
 const scale=Math.max(...values.map(Math.abs));if(scale===0)return 0;
 const terms=values.map((v,i)=>v/scale*(i===0||i===n?1:i%2?4:2)),mean=sum(terms)/(3*n);
 const ans=(scale*mean)*span;
 if(!finite(ans)||(ans===0&&mean!==0))return null;
 return ans;
}
function integral(s,rows,safe){
 if(rows.some(r=>r[1]===null)||safe.slice(1).some(a=>!a[0]))return {ok:false,reason:'Integral withheld: an undefined sample or screened interval prevents ordinary composite quadrature.'};
 const coarse=simpson(rows,2,s.hi-s.lo),fine=simpson(rows,1,s.hi-s.lo);
 if(coarse===null||fine===null||!finite(fine-coarse))return {ok:false,reason:'Integral unresolved at machine precision.'};
 return {ok:true,coarse,fine,difference:Math.abs(fine-coarse),coarseIntervals:s.intervals,fineIntervals:2*s.intervals};
}
export function analyseFunction(input){
 const state=validateAnalysis(input),e=compile(state.expression),p=state.parameters,box=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[v,v]]));
 const r=calculateComparison({expressions:[state.expression,'0'],visible:[true,true],parameters:p,lo:state.lo,hi:state.hi,intervals:2*state.intervals});
 return {state,rows:r.rows.map(row=>row.slice(0,2)),safe:r.safe.map(q=>q[0]),roots:r.pairs[0],turns:turns(e,p,box,r.rows,r.safe),tangent:tangent(e,p,box,state),integral:integral(state,r.rows,r.safe)};
}
