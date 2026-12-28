// Bounded independent perturbation experiments for prepared dynamical systems.
// These finite-time numerical comparisons are NOT stability proofs.
// Mulberry32 PRNG, unsigned 32-bit state. Open uniforms remove exact endpoint draws.
import {integrate,SYSTEM_LIMITS} from './coupled-system.mjs?v=92';

export const CAMPAIGN_LIMITS=Object.freeze({trials:128,steps:SYSTEM_LIMITS.steps,stageEvaluations:2000000,scalarStageEvaluations:16000000,expressionWork:30000000});
const finite=Number.isFinite;
const nonnegative=x=>finite(x)&&x>=0;
const vector=x=>Array.isArray(x)&&x.every(finite);
const integer=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
export function campaignUniform(seed){
 if(!integer(seed,0,0xffffffff))throw Error('Seed must be an unsigned 32-bit integer.');
 let a=seed>>>0;
 return ()=>{
  a=(a+0x6d2b79f5)>>>0;
  let t=Math.imul(a^(a>>>15),1|a);
  t^=t+Math.imul(t^(t>>>7),61|t);
  const u=(t^(t>>>14))>>>0;
  return (u+.5)/4294967296;
 };
}
function distance(a,b){
 if(!vector(a)||!vector(b)||a.length!==b.length)return null;
 const d=a.map((x,i)=>x-b[i]);
 if(!d.every(finite))return null;
 // Stable scaled Euclidean norm; do not square large components directly.
 const max=d.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
 if(max===0)return {distance:0,maxComponent:0};
 let z=0;
 for(const v of d)z+=(v/max)**2;
 const norm=max*Math.sqrt(z);
 return finite(norm)?{distance:norm,maxComponent:max}:null;
}
function validate(system,options){
 if(!system||typeof system.rhs!=='function'||!system.spec||!vector(system.initial)||!system.initial.length||!vector(system.weights))
  throw Error('A prepared coupled system with finite initial states and edge weights is required.');
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['duration','steps','method','seed','trials','weightRelative','initialAbsolute','threshold','positiveWeights','refine','refinementTolerance'].includes(k)))throw Error('Invalid campaign settings.');
 const {duration,steps,method='rk4',seed=0,trials,weightRelative=0,initialAbsolute=0,threshold,positiveWeights=true,refine=false,refinementTolerance=1e-5}=options;
 if(!finite(duration)||duration<SYSTEM_LIMITS.minDuration||duration>SYSTEM_LIMITS.maxDuration||!integer(steps,1,CAMPAIGN_LIMITS.steps)||!['rk4','heun'].includes(method))
  throw Error('Enter positive finite duration, supported integration method and step count.');
 if(!integer(seed,0,0xffffffff)||!integer(trials,1,CAMPAIGN_LIMITS.trials))
  throw Error('Enter an unsigned 32-bit seed and 1–128 trials.');
 if(typeof positiveWeights!=='boolean'||typeof refine!=='boolean')throw Error('Invalid campaign flags.');
 if(!nonnegative(weightRelative)||weightRelative>1||!nonnegative(initialAbsolute)||!nonnegative(threshold)||!nonnegative(refinementTolerance))
  throw Error('Enter a relative weight radius between 0 and 1 and finite nonnegative initial radius, threshold and refinement tolerance.');
 if(positiveWeights&&system.weights.some(w=>!(w>0)))throw Error('Positive edge-weight mode requires strictly positive original edge weights.');
 if(refine&&steps*2>CAMPAIGN_LIMITS.steps)throw Error('Refinement doubles the steps and would exceed the per-solve limit.');
 const stages=(method==='rk4'?4:2)*steps*(trials+1)*(refine?3:1);
 const spec=system.spec;
 // Charge all nontrivial source characters, weighted by node/edge multiplicity;
 // this intentionally overestimates work for expressions that simplify to zero.
 const sourceCost=m=>Object.values(m).reduce((sum,src)=>sum+(src.trim()==='0'?0:src.length),0);
 const expressionCost=spec.nodes.length*sourceCost(spec.nodeRates)+spec.edges.length*(sourceCost(spec.fluxes)+sourceCost(spec.edgeRates));
 if(stages*expressionCost>CAMPAIGN_LIMITS.expressionWork)throw Error('Campaign exceeds the bounded expression workload. Reduce trials, steps, graph size or formula complexity.');
 if(stages>CAMPAIGN_LIMITS.stageEvaluations||stages*system.initial.length>CAMPAIGN_LIMITS.scalarStageEvaluations)
  throw Error('Campaign exceeds the bounded numerical workload. Reduce trials, step count, system dimension or refinement.');
 return {duration,steps,method,seed,trials,weightRelative,initialAbsolute,threshold,positiveWeights,refine,refinementTolerance};
}
function solve(system,settings,initial,weights){
 const {duration,steps,method,refine,refinementTolerance}=settings;
 const output={status:'ok',error:null,coarseFinal:null,fineFinal:null,final:null,refinementDifference:null};
 const run=n=>{
  const r=integrate(system,{duration,steps:n,method,initial:[...initial],weights:[...weights],sampleEvery:n});
  if(!vector(r?.final)||r.final.length!==initial.length)throw Error('Integration returned no finite complete endpoint.');
  return [...r.final];
 };
 try{
  output.coarseFinal=run(steps);
  if(!refine){output.final=output.coarseFinal;return output;}
  output.fineFinal=run(steps*2);
  output.final=output.fineFinal;
  const d=distance(output.fineFinal,output.coarseFinal);
  output.refinementDifference=d?.distance??null;
  if(!d||d.distance>refinementTolerance){
   output.status='withheld';output.error='Coarse/fine endpoint difference unresolved or above refinement tolerance.';
  }
 }catch(e){
  output.status='failed';output.error=String(e?.message||e).slice(0,300);
 }
 return output;
}
function plan(system,s,random){
 const signed=()=>2*random()-1;
 // Always draw every edge and component, even when its radius is zero. This
 // keeps later trials aligned across radius changes and independent of failures.
 const weightDraws=system.weights.map(signed),initialDraws=system.initial.map(signed);
 const weights=system.weights.map((w,i)=>w*(1+s.weightRelative*weightDraws[i]));
 const initial=system.initial.map((x,i)=>x+s.initialAbsolute*initialDraws[i]);
 const weightDeltas=weights.map((x,i)=>x-system.weights[i]),initialDeltas=initial.map((x,i)=>x-system.initial[i]);
 const valid=[weights,initial,weightDeltas,initialDeltas].every(vector)&&(!s.positiveWeights||weights.every(w=>w>0));
 // An independently requested nonzero perturbation that rounds away does
 // not test the requested direction. Zero relative weights intentionally
 // stay zero, and zero radii intentionally leave that family unchanged.
 const unresolvedWeightIndices=weightDeltas.flatMap((d,i)=>s.weightRelative>0&&system.weights[i]!==0&&weightDraws[i]!==0&&d===0?[i]:[]);
 const unresolvedInitialIndices=initialDeltas.flatMap((d,i)=>s.initialAbsolute>0&&initialDraws[i]!==0&&d===0?[i]:[]);
 // JSON-safe evidence even for overflowed draws; no silent nonfinite values.
 const safe=a=>a.map(x=>finite(x)?x:null);
 return {weightDraws,initialDraws,weights:safe(weights),initial:safe(initial),weightDeltas:safe(weightDeltas),initialDeltas:safe(initialDeltas),unresolvedWeightIndices,unresolvedInitialIndices,valid};
}
export function runPerturbationCampaign(system,options){
 const settings=validate(system,options),random=campaignUniform(settings.seed);
 const baseline={initial:[...system.initial],weights:[...system.weights],...solve(system,settings,system.initial,system.weights)};
 const runs=[],summary={withinThreshold:0,exceedsThreshold:0,withheld:0,failed:0};
 for(let index=0;index<settings.trials;index++){
  const {valid,...perturbation}=plan(system,settings,random);
  const unresolved=perturbation.unresolvedWeightIndices.length||perturbation.unresolvedInitialIndices.length;
  const r=valid&&!unresolved?solve(system,settings,perturbation.initial,perturbation.weights):
   {status:valid?'withheld':'failed',error:valid?'A requested nonzero perturbation rounded away at working precision; this trial did not test all requested directions.':'Perturbation overflow, underflow to a nonpositive weight, or unrepresentable increment.',coarseFinal:null,fineFinal:null,final:null,refinementDifference:null};
  const record={index,...perturbation,...r,finalDistance:null,maxComponentDeviation:null,withinThreshold:null};
  if(r.final&&baseline.final){
   const d=distance(r.final,baseline.final);
   if(d){record.finalDistance=d.distance;record.maxComponentDeviation=d.maxComponent;}
  }
  if(r.status==='failed')summary.failed++;
  else if(r.status==='withheld'||baseline.status!=='ok'||record.finalDistance===null){
   record.status='withheld';
   if(!record.error)record.error=baseline.status!=='ok'?'Baseline endpoint unavailable or withheld.':'Endpoint deviation is unrepresentable.';
   summary.withheld++;
  }else{
   // A refinement-sensitive threshold comparison is withheld, rather than
   // interpreting approximate agreement as an error certificate.
   const diagnostic=settings.refine?baseline.refinementDifference+r.refinementDifference:0;
   const identical=record.weightDeltas.every(d=>d===0)&&record.initialDeltas.every(d=>d===0);
   if(!identical&&diagnostic>0&&(!finite(diagnostic)||Math.abs(record.finalDistance-settings.threshold)<=diagnostic)){
    record.status='withheld';record.error='Threshold classification is sensitive to the observed endpoint refinement differences.';summary.withheld++;
   }else{
    record.withinThreshold=record.finalDistance<=settings.threshold;
    record.status=record.withinThreshold?'within-threshold':'exceeds-threshold';
    if(record.withinThreshold)summary.withinThreshold++;else summary.exceedsThreshold++;
   }
  }
  runs.push(record);
 }
 return {settings,labels:[...system.labels],systemSpec:system.spec,baseline,runs,summary};
}
