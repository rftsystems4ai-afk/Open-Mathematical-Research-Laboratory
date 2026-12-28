// One-parameter least-squares search: sampled bounded grid and optional local refinement.
import {compile} from '../parser/expression.mjs?v=91';
import {grid} from '../parser/coordinates.mjs';
import {sum} from '../parser/sampling.mjs';
export const MAX_BOUNDED_ROWS=250;
export function boundedSettings(s){
 if(s.data.length>MAX_BOUNDED_ROWS)throw Error('Bounded parameter fitting supports at most 250 rows.');
 if(typeof s.expression!=='string'||!s.expression.trim()||s.expression.length>256)throw Error('Enter an expression of at most 256 characters in x and p.');
 const e=compile(s.expression);
 if(!e.variables.includes('p')||e.variables.some(v=>v!=='p'&&v!=='x'))throw Error('Use p as the only fitted parameter, x for observations, and numeric constants for other quantities.');
 if(!Number.isFinite(s.pLo)||!Number.isFinite(s.pHi)||s.pLo>=s.pHi||Math.max(Math.abs(s.pLo),Math.abs(s.pHi))>1e6)throw Error('Use increasing parameter bounds within ±1,000,000.');
 if(![21,41,81].includes(s.samples))throw Error('Choose 21, 41 or 81 parameter samples.');
 const at=grid(s.pLo,s.pHi,s.samples-1),ps=Array.from({length:s.samples},(_,i)=>at(i));
 if(ps.some((p,i)=>i&&!(p>ps[i-1])))throw Error('Parameter samples are not numerically distinguishable.');
 return {expression:s.expression,pLo:s.pLo,pHi:s.pHi,samples:s.samples};
}
export function boundedSearch(state,train){
 const e=compile(state.expression),at=grid(state.pLo,state.pHi,state.samples-1),ps=Array.from({length:state.samples},(_,i)=>at(i));
 function prediction(x,p){const y=e.evaluate({x,p});if(!Number.isFinite(y)||Math.abs(y)>1e100)throw Error('Prediction outside supported range.');return y}
 function score(p){
  try{const residuals=train.map(r=>r.y-prediction(r.x,p)),scale=Math.max(...residuals.map(Math.abs))||1;return scale*Math.sqrt(sum(residuals.map(v=>(v/scale)**2))/residuals.length)}
  catch{return null}
 }
 let evaluations=0;const evaluate=p=>{evaluations++;return {p,rmse:score(p)}};
 const candidates=ps.map(evaluate),finite=candidates.filter(c=>c.rmse!==null);
 if(!finite.length)throw Error('No parameter sample gives a finite prediction at every training row.');
 let best=finite.reduce((a,b)=>b.rmse<a.rmse?b:a),gridBest=best;
 const maxScore=Math.max(...finite.map(c=>c.rmse)),minScore=best.rmse;
 const scale=Math.max(maxScore,...train.map(r=>Math.abs(r.y)),1e-300);
 const flat=maxScore-minScore<=1e-12*scale;
 if(finite.length===candidates.length&&flat)throw Error('Sampled objective is numerically flat; p is not identified by these training data and bounds.');
 const index=candidates.indexOf(best);let local=null,refinement='No screened interior bracket; selected sampled result.';
 if(index>0&&index<candidates.length-1&&candidates[index-1].rmse!==null&&candidates[index+1].rmse!==null&&!flat){
  const a0=ps[index-1],b0=ps[index+1];
  let screened=false;try{screened=train.every(r=>e.screen({x:[r.x,r.x],p:[a0,b0]}))}catch{}
  if(screened){
   let a=a0,b=b0,k=(Math.sqrt(5)-1)/2,c=evaluate(b-k*(b-a)),d=evaluate(a+k*(b-a)),valid=true;
   for(let i=0;i<48;i++){
    if(c.rmse===null||d.rmse===null){valid=false;break}
    if(c.rmse<best.rmse)best=c;if(d.rmse<best.rmse)best=d;
    if(c.rmse<=d.rmse){b=d.p;d=c;c=evaluate(b-k*(b-a))}else{a=c.p;c=d;d=evaluate(a+k*(b-a))}
    if(!(a<c.p&&c.p<d.p&&d.p<b))break;
   }
   if(valid){local=[a,b];refinement='48-step maximum golden-section refinement of the best sampled neighbourhood.'}
   else {best=gridBest;refinement='Local refinement encountered undefined evaluations; retained sampled result.'}
  }
 }
 const ties=finite.filter(c=>Math.abs(c.rmse-gridBest.rmse)<=1e-12*scale).length;
 const info={parameter:best.p,objective:best.rmse,gridBest,candidates,evaluations,refinement,local,invalid:candidates.length-finite.length,ties,boundary:best.p===state.pLo||best.p===state.pHi};
 return {info,predict:x=>prediction(x,best.p),screen:(a,b)=>e.screen({x:[a,b],p:[best.p,best.p]})};
}
export function searchCSV(result){return ['kind,parameter,training_rmse',...result.search.candidates.map(c=>['grid',c.p,c.rmse??''].join(',')),['selected',result.search.parameter,result.search.objective].join(',')].join('\n')+'\n'}
