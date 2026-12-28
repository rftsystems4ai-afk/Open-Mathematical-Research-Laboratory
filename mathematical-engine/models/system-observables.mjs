// Generic local observable and rate sums on stored graph trajectories.
// This is a numerical diagnostic, not a conservation theorem or error bound.
import {compile} from '../parser/expression.mjs?v=92';
import {sum} from '../parser/sampling.mjs';
import {prepareSystem,SYSTEM_PROFILES} from './coupled-system.mjs?v=92';

export const OBSERVABLE_LIMITS=Object.freeze({definitions:8,errorsPerDefinition:100,expressionLength:512});
const L=OBSERVABLE_LIMITS;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const own=(x,k)=>Object.hasOwn(x,k);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const bounded=x=>finite(x)&&Math.abs(x)<=1e100;
function dense(a){if(!Array.isArray(a))return false;for(let i=0;i<a.length;i++)if(!own(a,i))return false;return true}
function keysOnly(x,keys,label){if(!record(x)||Object.keys(x).some(k=>!keys.includes(k)))throw Error('Invalid '+label+' keys.')}
function makeFormula(src,scope,label){
 if(typeof src!=='string'||!src.trim()||src.length>L.expressionLength)throw Error('Invalid '+label+' expression.');
 const e=compile(src),bad=e.variables.find(v=>!scope.has(v));
 if(bad!==undefined)throw Error(label+': unavailable variable '+bad+'.');
 return {engine:e,source:src,zero:e.exactValue==='0'};
}
function normalise(system,run,definitions,overrides){
 // Canonical spec is revalidated; this also rejects malformed direct-JS inputs.
 if(!system||!record(system.spec))throw Error('Use a prepared graph system.');
 const graph=prepareSystem(system.spec,{profile:system.profile??'browser'}),{spec,profile}=graph,profileLimits=SYSTEM_PROFILES[profile];
 keysOnly(run,['times','states','final'],'trajectory');
 const {times,states}=run;
 if(!Array.isArray(times)||times.length<1||times.length>profileLimits.steps+1||!dense(times)||
    !times.every((v,i)=>finite(v)&&v>=0&&v<=profileLimits.maxDuration&&(!i||v>times[i-1])))throw Error('Trajectory times must be finite, nonnegative, strictly increasing and within the profile duration limit.');
 if(!Array.isArray(states)||states.length!==times.length||!dense(states)||times.length*graph.initial.length>profileLimits.outputValues||
    states.some(a=>!Array.isArray(a)||a.length!==graph.initial.length||!dense(a)||!a.every(bounded)))throw Error('Invalid trajectory state dimensions, values or storage size.');
 if(own(run,'final')&&(!Array.isArray(run.final)||run.final.length!==graph.initial.length||!dense(run.final)||run.final.some((v,i)=>v!==states.at(-1)[i])))throw Error('Trajectory final state does not match the last stored state.');
 keysOnly(overrides,['weights','parameters'],'observable override');
 const weights=own(overrides,'weights')?overrides.weights:graph.weights;
 if(!Array.isArray(weights)||weights.length!==spec.edges.length||!dense(weights)||!weights.every(bounded))throw Error('Invalid observable edge weight overrides.');
 const parameters={...spec.parameters};
 if(own(overrides,'parameters')){
  keysOnly(overrides.parameters,Object.keys(parameters),'observable parameter override');
  for(const [k,v] of Object.entries(overrides.parameters)){if(!bounded(v))throw Error('Invalid observable parameter '+k+'.');parameters[k]=v}
 }
 if(!Array.isArray(definitions)||definitions.length<1||definitions.length>L.definitions||!dense(definitions))throw Error('Choose 1–8 observable definitions.');
 const ns=new Set(['t',...Object.keys(parameters),...spec.nodeFields]);
 const es=new Set(['t','w',...Object.keys(parameters),...spec.edgeFields,...spec.nodeFields.flatMap(f=>['a_'+f,'b_'+f])]);
 const defs=definitions.map(d=>{
  keysOnly(d,['name','node','edge','rateNode','rateEdge'],'observable definition');
  if(typeof d.name!=='string'||d.name!==d.name.trim()||!/^\p{L}[\p{L}\p{N} _.-]{0,63}$/u.test(d.name))throw Error('Observable name must contain 1–64 letters, numbers, spaces, underscores, dots or hyphens.');
  const node=makeFormula(d.node,ns,d.name+' node'),edge=makeFormula(d.edge,es,d.name+' edge');
  const balance=own(d,'rateNode')||own(d,'rateEdge');
  return {name:d.name,node,edge,balance,...(balance?{rateNode:makeFormula(own(d,'rateNode')?d.rateNode:'0',ns,d.name+' node rate'),rateEdge:makeFormula(own(d,'rateEdge')?d.rateEdge:'0',es,d.name+' edge rate')}:{})};
 });
 if(new Set(defs.map(d=>d.name.toLowerCase())).size!==defs.length)throw Error('Observable names must be distinct.');
 let evaluations=0,work=0;
 for(const d of defs)for(const [f,count] of [[d.node,spec.nodes.length],[d.edge,spec.edges.length],...(d.balance?[[d.rateNode,spec.nodes.length],[d.rateEdge,spec.edges.length]]:[])]){
  if(!f.zero){evaluations+=count*times.length;work+=f.source.length*count*times.length;}
 }
 if(evaluations>profileLimits.formulaEvaluations||work>profileLimits.expressionWork)throw Error('Observable evaluation exceeds the profile expression-work limit; reduce definitions or stored samples.');
 return {spec,times,states,defs,weights,parameters,evaluations,work};
}
function localValue(f,b,label){
 if(f.zero)return 0;
 try{const v=f.engine.evaluate(b);if(!bounded(v))throw Error('Local value outside finite magnitude limit 10^100.');return v}
 catch(e){throw Error(label+': '+e.message)}
}
function evaluatePair(ctx,t,y,node,edge){
 const {spec,weights,parameters}=ctx,n=spec.nodeFields.length,m=spec.edgeFields.length,offset=spec.nodes.length*n,parts=[];
 if(!node.zero)for(let i=0;i<spec.nodes.length;i++){
  const b={...parameters,t};spec.nodeFields.forEach((f,j)=>b[f]=y[i*n+j]);parts.push(localValue(node,b,'Node '+i));
 }
 if(!edge.zero)for(let i=0;i<spec.edges.length;i++){
  const {from,to}=spec.edges[i],b={...parameters,t,w:weights[i]};
  spec.nodeFields.forEach((f,j)=>{b['a_'+f]=y[from*n+j];b['b_'+f]=y[to*n+j]});
  spec.edgeFields.forEach((f,j)=>b[f]=y[offset+i*m+j]);
  parts.push(localValue(edge,b,'Edge '+i));
 }
 const v=sum(parts);if(!finite(v))throw Error('Observable sum nonfinite.');return v;
}
function drift(values){
 const initial=values[0],final=values.at(-1);
 if(values.includes(null))return {initial,final,maxAbsDrift:null,maxRelativeDrift:null,relativeScale:null};
 const relativeScale=Math.max(...values.map(Math.abs)),maxAbsDrift=Math.max(...values.map(v=>Math.abs(v-initial)));
 return {initial,final,maxAbsDrift,maxRelativeDrift:relativeScale?maxAbsDrift/relativeScale:0,relativeScale};
}
function balance(times,values,rates,relativeScale){
 const method='Composite trapezoid on stored time samples';
 const unresolved=reason=>({status:'unresolved',method,reason,integratedRate:null,residuals:null,maxAbsResidual:null,maxRelativeResidual:null,relativeScale:null});
 if(values.includes(null)||rates.includes(null))return unresolved('One or more observable values or specified rates are undefined; whole balance withheld.');
 let total=0,correction=0;const integratedRate=[0];
 for(let i=1;i<times.length;i++){
  const a=rates[i-1],b=rates[i],combined=sum([a,b]),mean=combined/2,dt=times[i]-times[i-1],increment=dt*mean;
  if((combined!==0&&mean===0)||!finite(increment)||(mean!==0&&increment===0))return unresolved('Rate quadrature increment outside finite representable range.');
  const next=total+increment;correction+=Math.abs(total)>=Math.abs(increment)?(total-next)+increment:(increment-next)+total;total=next;
  const value=total+correction;if(!finite(value))return unresolved('Rate quadrature accumulation nonfinite.');
  integratedRate.push(value);
 }
 const residuals=values.map((v,i)=>sum([v,-values[0],-integratedRate[i]]));
 if(!residuals.every(finite))return unresolved('Balance residual outside finite numerical range.');
 const scale=Math.max(relativeScale,...integratedRate.map(Math.abs)),maxAbsResidual=Math.max(...residuals.map(Math.abs));
 return {status:'resolved',method,intervals:times.length-1,integratedRate,residuals,maxAbsResidual,maxRelativeResidual:scale?maxAbsResidual/scale:0,relativeScale:scale};
}
export function evaluateObservables(system,run,definitions,overrides={}){
 const ctx=normalise(system,run,definitions,overrides),{times,states,defs}=ctx;
 const observables=defs.map(d=>{
  const values=[],rates=[],errors=[];let errorCount=0;
  function sample(i,kind,node,edge){
   try{return evaluatePair(ctx,times[i],states[i],node,edge)}
   catch(e){errorCount++;if(errors.length<L.errorsPerDefinition)errors.push({sample:i,time:times[i],kind,reason:e.message});return null}
  }
  for(let i=0;i<times.length;i++){values.push(sample(i,'observable',d.node,d.edge));if(d.balance)rates.push(sample(i,'specified rate',d.rateNode,d.rateEdge))}
  const metrics=drift(values),b=d.balance?balance(times,values,rates,metrics.relativeScale):undefined;
  return {name:d.name,status:values.includes(null)||b?.status==='unresolved'?'unresolved':'resolved',values,...metrics,
   ...(d.balance?{rates,balance:b}:{}),errors,errorCount,errorsTruncated:errorCount>errors.length};
 });
 return {times:[...times],observables,evaluations:ctx.evaluations,expressionWork:ctx.work,limitations:[
  'Observable and rate expressions are supplied by the user; the tool does not derive or verify a conservation law.',
  'Drift is measured against the first stored sample; relative scale is maximum absolute stored observable value (zero for an all-zero series).',
  'Balance residual is observed change minus the composite-trapezoid integral of the supplied rate. Relative balance scale is the larger of observable amplitude and maximum absolute accumulated rate.',
  'Parameter and edge weight overrides must match the trajectory settings; the diagnostic cannot independently infer them from state rows.',
  'Only stored samples are assessed. Sparse output, large step sizes, quadrature error, unresolved intermediate domains and floating-point rounding can affect results. These diagnostics are not rigorous error bounds or proofs.'
 ]};
}
