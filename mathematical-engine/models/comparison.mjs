// Common-grid comparison of real functions and numerical intersection candidates.
// Uses the existing constrained expression parser and domain screen, not eval.
import {compile} from '../parser/expression.mjs?v=90';
import {grid} from '../parser/coordinates.mjs';
export const INTERVALS=Object.freeze([100,200,400,600,1200]);
export const COLORS=Object.freeze(['#1765a5','#ae4c22','#5c449b','#087c62']);
export const DEFAULT_COMPARISON=Object.freeze({expressions:['x^2','2*x'],visible:[true,true],parameters:{},lo:-3,hi:4,intervals:600});
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const sample=(e,p,x)=>{try{const v=e.evaluate({...p,x});return Number.isFinite(v)?v:null}catch{return null}};
const compare=(a,b)=>a===null||b===null?null:a<b?-1:a>b?1:0;
const val=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
export function comparisonEngines(expressions){
 if(!Array.isArray(expressions)||expressions.length<2||expressions.length>4||expressions.some(s=>typeof s!=='string'))throw Error('Enter two to four real expressions.');
 const engines=expressions.map((s,i)=>{try{return compile(s)}catch(e){throw Error('f'+(i+1)+': '+e.message)}});
 const names=[...new Set(engines.flatMap(e=>e.variables).filter(n=>n!=='x'))].sort();
 if(names.length>12)throw Error('Use at most 12 shared parameters.');
 return {engines,names};
}
export function validateComparison(s){
 if(!isObject(s))throw Error('Invalid comparison settings.');
 const {names}=comparisonEngines(s.expressions);
 if(!Array.isArray(s.visible)||s.visible.length!==s.expressions.length||s.visible.some(v=>typeof v!=='boolean'))throw Error('Invalid comparison visibility.');
 if(!isObject(s.parameters)||Object.keys(s.parameters).length!==names.length||!names.every(n=>Object.hasOwn(s.parameters,n)&&val(s.parameters[n],-10,10)&&Math.round(s.parameters[n]*100)/100===s.parameters[n]))throw Error('Invalid shared parameters (steps of 0.01 within ±10).');
 if(!Number.isFinite(s.lo)||!Number.isFinite(s.hi)||s.hi<=s.lo||!Number.isFinite(s.hi-s.lo)||!INTERVALS.includes(s.intervals))throw Error('Enter a finite increasing domain and supported sample count.');
 const at=grid(s.lo,s.hi,s.intervals);let prev=at(0);
 for(let i=1;i<=s.intervals;i++){const x=at(i);if(x<=prev)throw Error('Domain too narrow for distinct samples.');prev=x}
 return {expressions:[...s.expressions],visible:[...s.visible],parameters:Object.fromEntries(names.map(n=>[n,s.parameters[n]])),lo:s.lo,hi:s.hi,intervals:s.intervals};
}
function screen(e,box,a,b){try{return e.screen({...box,x:[a,b]})}catch{return false}}
function bisect(e,f,p,box,a,b,sa){
 // Screening is heuristic, not interval certification. Preserve the sign bracket.
 const ok=(l,r)=>screen(e,box,l,r)&&screen(f,box,l,r);
 if(!ok(a,b))return null;
 for(let iter=0;iter<60;iter++){
  const m=a+(b-a)/2;
  if(m===a||m===b)break;
  const y=sample(e,p,m),z=sample(f,p,m),sm=compare(y,z);
  if(sm===null)return null;
  if(sm===0)return {x:m,y,other:z,lo:a,hi:b,mode:'equal evaluated values'};
  if(sm===sa)a=m;else b=m;
  if(b-a<=Math.max(1e-12,16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))))break;
 }
 const x=a+(b-a)/2,y=sample(e,p,x),z=sample(f,p,x);
 if(y===null||z===null||!ok(a,b))return null;
 // Reject unresolved residuals, including sign changes at a discontinuity.
 const scale=Math.max(Math.abs(y),Math.abs(z),1);
 if(Math.abs(y/scale-z/scale)>1e-8)return null;
 return {x,y,other:z,lo:a,hi:b,mode:'sign-change estimate'};
}
export function calculateComparison(input){
 const state=validateComparison(input),{engines}=comparisonEngines(state.expressions),p=state.parameters;
 const box=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[v,v]])),at=grid(state.lo,state.hi,state.intervals);
 const rows=[],safe=[];
 for(let i=0;i<=state.intervals;i++){
  const x=at(i);rows.push([x,...engines.map(e=>sample(e,p,x))]);
  safe.push(engines.map(e=>i>0&&screen(e,box,rows[i-1][0],x)));
 }
 const pairs=[];
 for(let j=0;j<engines.length;j++)for(let k=j+1;k<engines.length;k++){
  const a=engines[j],b=engines[k],candidates=[],signs=rows.map(row=>compare(row[j+1],row[k+1]));
  const nFinite=signs.filter(x=>x!==null).length;
  let unresolved=0,screenedGaps=0,limit=false;
  // Do not report hundreds of coincident samples as distinct roots.
  if(state.expressions[j]===state.expressions[k]||nFinite>0&&signs.every(x=>x===null||x===0)){
   pairs.push({j,k,candidates,unresolved,screenedGaps,limit,coincident:true,nFinite});continue;
  }
  for(let i=0;i<rows.length;i++){
   if(candidates.length>=80){limit=true;break}
   const s=signs[i],row=rows[i];
   if(s===0){if(i&&signs[i-1]===0){unresolved++;continue}
    if(i+1<rows.length&&signs[i+1]===0){unresolved++;continue}
    candidates.push({x:row[0],y:row[j+1],other:row[k+1],lo:row[0],hi:row[0],mode:'sampled equality'});continue;
   }
   if(!i||s===null||signs[i-1]===null||signs[i-1]===0||s===signs[i-1])continue;
   if(!safe[i][j]||!safe[i][k]){screenedGaps++;continue}
   const q=bisect(a,b,p,box,rows[i-1][0],row[0],signs[i-1]);
   if(q)candidates.push(q);else unresolved++;
  }
  pairs.push({j,k,candidates,unresolved,screenedGaps,limit,coincident:false,nFinite});
 }
 return {state,rows,safe,pairs};
}
export function comparisonCSV(result){
 return ['x,'+result.state.expressions.map((_,i)=>'f'+(i+1)).join(','),...result.rows.map(row=>row.map(v=>v===null?'':String(v)).join(','))].join('\n')+'\n';
}
