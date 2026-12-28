// One-parameter numerical investigation of a frozen real function.
import {compile} from '../parser/expression.mjs?v=90';
import {grid} from '../parser/coordinates.mjs';
import {slope,sum} from '../parser/sampling.mjs';
export const P_INTERVALS=Object.freeze([10,20,40]);
export const X_INTERVALS=Object.freeze([50,100,200]);
const finite=Number.isFinite,object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function sweepNames(source){
 const names=compile(source).variables.filter(v=>v!=='x');
 if(!names.length||names.length>12)throw Error('Use a function with 1–12 named parameters other than x.');
 return names;
}
function coordinates(lo,hi,n,spacing='linear'){
 const at=spacing==='log'?i=>i===0?lo:i===n?hi:Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*i/n):grid(lo,hi,n);
 const xs=Array.from({length:n+1},(_,i)=>at(i));
 if(xs.some((x,i)=>!finite(x)||(i&&x<=xs[i-1])))throw Error('Grid has unresolved or duplicate coordinates.');
 return xs;
}
export function validateSweep(s){
 if(!object(s)||typeof s.expression!=='string')throw Error('Invalid sweep settings.');
 const names=sweepNames(s.expression);
 if(!object(s.parameters)||Object.keys(s.parameters).length!==names.length||!names.every(n=>Object.hasOwn(s.parameters,n)&&finite(s.parameters[n])&&Math.abs(s.parameters[n])<=10&&Math.round(s.parameters[n]*100)/100===s.parameters[n])||!names.includes(s.parameter))throw Error('Invalid baseline parameter bindings or sweep parameter.');
 if(!finite(s.lo)||!finite(s.hi)||s.hi<=s.lo||!finite(s.hi-s.lo)||!finite(s.probe)||s.probe<s.lo||s.probe>s.hi)throw Error('Enter a finite increasing x domain and a probe inside it.');
 if(!finite(s.pLo)||!finite(s.pHi)||s.pLo>=s.pHi||Math.abs(s.pLo)>1e6||Math.abs(s.pHi)>1e6||!['linear','log'].includes(s.spacing))throw Error('Enter an increasing parameter range within ±1,000,000.');
 if(s.spacing==='log'&&(s.pLo<1e-12||s.pHi<=0))throw Error('Log spacing requires positive bounds, minimum at least 10^-12.');
 if(!P_INTERVALS.includes(s.pIntervals)||!X_INTERVALS.includes(s.xIntervals)||!Number.isInteger(s.selected)||s.selected<0||s.selected>s.pIntervals)throw Error('Invalid sample counts or selected scenario.');
 coordinates(s.lo,s.hi,s.xIntervals);coordinates(s.pLo,s.pHi,s.pIntervals,s.spacing);
 return {expression:s.expression,parameters:Object.fromEntries(names.map(n=>[n,s.parameters[n]])),parameter:s.parameter,lo:s.lo,hi:s.hi,probe:s.probe,pLo:s.pLo,pHi:s.pHi,spacing:s.spacing,pIntervals:s.pIntervals,xIntervals:s.xIntervals,selected:s.selected};
}
function evaluate(e,p,x){try{const y=e.evaluate({...p,x});return finite(y)?y:null}catch{return null}}
function screen(e,box){try{return e.screen(box)}catch{return false}}
function curve(e,p,xs){
 const box=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,[v,v]])),ys=xs.map(x=>evaluate(e,p,x));
 const safe=xs.map((x,i)=>i>0&&screen(e,{...box,x:[xs[i-1],x]}));
 const valid=ys.filter(v=>v!==null);
 return {ys,safe,valid:valid.length,min:valid.length?Math.min(...valid):null,max:valid.length?Math.max(...valid):null,screenedGaps:safe.slice(1).filter(v=>!v).length};
}
function rmsDifference(a,b){
 if(a.length!==b.length||a.some((x,i)=>x===null||b[i]===null))return null;
 const dif=a.map((x,i)=>x-b[i]);
 if(dif.some(v=>!finite(v)))return null;
 const scale=Math.max(...dif.map(Math.abs));if(scale===0)return 0;
 const mean=sum(dif.map(v=>(v/scale)**2))/dif.length,r=scale*Math.sqrt(mean);
 return finite(r)&&r!==0?r:null;
}
function sensitivity(e,s,p,probeBox){
 // Absolute derivative d f(x_probe,p)/dp, holding other inputs fixed.
 const h=Math.min((s.pHi-s.pLo)/100,Math.max(s.spacing==='log'?1e-12:1e-4,Math.abs(p)*1e-6),(p-s.pLo)/2,(s.pHi-p)/2);
 if(!(h>0)||!screen(e,{...probeBox,[s.parameter]:[p-h,p+h]}))return {value:null,step:null,difference:null};
 const f=v=>evaluate(e,{...s.parameters,[s.parameter]:v},s.probe);
 const m1=slope(f,p,h),m2=slope(f,p,h/2);
 if(m1===null||m2===null||!finite(m1)||!finite(m2)||!finite(m2-m1))return {value:null,step:null,difference:null};
 return {value:m2,step:h/2,difference:Math.abs(m2-m1)};
}
export function calculateSweep(input){
 const state=validateSweep(input),e=compile(state.expression),xs=coordinates(state.lo,state.hi,state.xIntervals),ps=coordinates(state.pLo,state.pHi,state.pIntervals,state.spacing);
 const baseline=curve(e,state.parameters,xs),baselineProbe=evaluate(e,state.parameters,state.probe);
 const probeBox={...Object.fromEntries(Object.entries(state.parameters).map(([k,v])=>[k,[v,v]])),x:[state.probe,state.probe]};
 const scenarios=ps.map((p,i)=>{
  const binding={...state.parameters,[state.parameter]:p};
  const q=curve(e,binding,xs);
  return {p,...q,probe:evaluate(e,binding,state.probe),sensitivity:sensitivity(e,state,p,probeBox),rms:rmsDifference(q.ys,baseline.ys),probeSafe:i>0&&screen(e,{...probeBox,[state.parameter]:[ps[i-1],p]})};
 });
 return {state,xs,baseline:{...baseline,probe:baselineProbe},scenarios};
}
export function sweepCSV(result){
 const header=['parameter_value','probe_value','sensitivity','sensitivity_step','sensitivity_refinement_difference','sampled_min','sampled_max','finite_samples','total_samples','screened_curve_gaps','rms_difference_from_baseline'];
 const rows=result.scenarios.map(q=>[q.p,q.probe,q.sensitivity.value,q.sensitivity.step,q.sensitivity.difference,q.min,q.max,q.valid,result.xs.length,q.screenedGaps,q.rms]);
 return [header.join(','),...rows.map(row=>row.map(x=>x===null?'':String(x)).join(','))].join('\n')+'\n';
}
export function scenarioCSV(result){
 const q=result.scenarios[result.state.selected];
 return ['x,baseline,selected_scenario',...result.xs.map((x,i)=>[x,result.baseline.ys[i],q.ys[i]].map(v=>v===null?'':String(v)).join(','))].join('\n')+'\n';
}
