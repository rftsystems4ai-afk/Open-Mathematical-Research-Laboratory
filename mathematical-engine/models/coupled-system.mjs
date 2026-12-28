// Generic graph-coupled initial-value problems. Uses the existing expression
// parser; no code execution and no claim of validated/stiff integration.
import {compile} from '../parser/expression.mjs?v=92';
import {allowPrecisionCancellation} from '../parser/precision-fallback.mjs';
import {graphExactJacobian,graphLinearisation} from './rational-jacobian.mjs?v=92';
import {number as rationalNumber} from '../parser/arithmetic.mjs';

export const SYSTEM_LIMITS=Object.freeze({
  nodes:40,edges:80,nodeFields:6,edgeFields:3,parameters:12,steps:2000,
  maxValue:1e100,maxDuration:1e6,minDuration:1e-12,
  outputValues:120000,formulaEvaluations:1000000,expressionWork:12000000
});
// Explicit opt-in for local/offline research. The browser profile is unchanged.
// These limits bound storage and work; they do not guarantee integration stability.
export const HEADLESS_SYSTEM_LIMITS=Object.freeze({
  ...SYSTEM_LIMITS,nodes:256,edges:1024,steps:12000,outputValues:2000000,
  formulaEvaluations:12000000,expressionWork:180000000,structuralWork:100000000
});
export const SYSTEM_PROFILES=Object.freeze({browser:SYSTEM_LIMITS,headless:HEADLESS_SYSTEM_LIMITS});
const L=SYSTEM_LIMITS;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&
  (Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const numeric=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=L.maxValue;
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const own=(x,k)=>Object.hasOwn(x,k);
const reserved=new Set(['t','w','pi','e','sin','cos','tan','exp','log','sqrt','cbrt','abs','asin','acos','atan','sinh','cosh','tanh',
  'constructor','prototype','toString','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString']);
const brand=new WeakMap();
function fail(message){throw Error(message)}
function keysOnly(obj,allowed,label){
  if(!record(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))fail('Invalid '+label+' keys.');
}
function named(name){
  return typeof name==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(name)&&
    !reserved.has(name)&&!/^(?:a_|b_|infinity$|nan$)/i.test(name);
}
function dense(x){return Array.isArray(x)&&Array.from({length:x.length},(_,i)=>own(x,i)).every(Boolean)}
function names(x,min,max,label){
  if(!Array.isArray(x)||x.length<min||x.length>max||!dense(x)||!x.every(named)||new Set(x).size!==x.length)
    fail('Use '+min+'–'+max+' distinct valid '+label+' names; t, w, constants, functions and a_/b_ prefixes are reserved.');
  return [...x];
}
function values(x,n,label){
  if(!Array.isArray(x)||x.length!==n||!dense(x)||!x.every(numeric))fail('Invalid '+label+' length or value (finite magnitude ≤ 10^100 required).');
  return [...x];
}
function formulas(map,fields,scope,label){
  keysOnly(map,fields,label);
  return Object.fromEntries(fields.map(name=>{
    const src=own(map,name)?map[name]:'0';
    if(typeof src!=='string'||!src.trim()||src.length>512)fail('Invalid '+label+' formula for '+name+'.');
    let e;
    try{e=allowPrecisionCancellation(compile(src),src)}catch(err){fail(label+' '+name+': '+err.message)}
    const bad=e.variables.find(v=>!scope.has(v));
    if(bad!==undefined)fail(label+' '+name+': unavailable variable '+bad+'.');
    return [name,{source:src,engine:e,zero:e.exactValue==='0'}];
  }));
}
function freeze(x){
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}
  return x;
}
function finite(x,label){
  if(!numeric(x))fail(label+' outside finite magnitude limit (10^100).');
  return x;
}
function normaliseOverrides(ctx,overrides={}){
  keysOnly(overrides,['weights','parameters'],'override');
  const weights=own(overrides,'weights')?values(overrides.weights,ctx.edges.length,'weight overrides'):ctx.weights;
  const parameters={...ctx.parameters};
  if(own(overrides,'parameters')){
    keysOnly(overrides.parameters,Object.keys(ctx.parameters),'parameter override');
    for(const [k,v] of Object.entries(overrides.parameters))parameters[k]=finite(v,'Parameter '+k);
  }
  return {weights,parameters};
}
function evaluate(formula,bindings,where){
  if(formula.zero)return 0;
  try{return finite(formula.engine.evaluate(bindings),where+' rate')}
  catch(e){fail(where+': '+e.message)}
}
// Nonoverlapping floating expansions: each TwoSum preserves the exact
// sum of two binary64 inputs. Bounded graph terms cannot overflow binary64.
// Final rounding follows the half-even correction used in accurate fsum.
function addPartial(partials,x){
  let k=0;
  for(let y of partials){
    if(Math.abs(x)<Math.abs(y))[x,y]=[y,x];
    const hi=x+y,lo=y-(hi-x);
    if(lo!==0)partials[k++]=lo;
    x=hi;
  }
  partials.length=k;
  if(x!==0)partials.push(x);
}
function finishPartials(partials){
  let n=partials.length;if(n===0)return 0;
  let hi=partials[--n],lo=0;
  while(n>0){
    const x=hi,y=partials[--n];
    hi=x+y;lo=y-(hi-x);
    if(lo!==0)break;
  }
  if(n>0&&((lo<0&&partials[n-1]<0)||(lo>0&&partials[n-1]>0))){
    const y=2*lo,x=hi+y;
    if(x-hi===y)hi=x;
  }
  return hi;
}
function accurateSum(values){
  const p=[];for(const v of values)addPartial(p,v);return finishPartials(p);
}
const MIN_NORMAL=2**-1022;
const binary64=new DataView(new ArrayBuffer(8));
function binaryParts(x){
  binary64.setFloat64(0,x,false);
  const bits=binary64.getBigUint64(0,false),exponent=Number((bits>>52n)&2047n);
  const unsigned=(bits&((1n<<52n)-1n))+(exponent?1n<<52n:0n);
  return [bits>>63n?-unsigned:unsigned,exponent?exponent-1023-52:-1074];
}
function exactScaledProduct(x,h,d){
  const [a,e]=binaryParts(x),[b,f]=binaryParts(h),power=e+f,numerator=a*b,denominator=BigInt(d);
  try{return power>=0?rationalNumber([numerator<<BigInt(power),denominator]):rationalNumber([numerator,denominator<<BigInt(-power)])}
  catch(e){throw Error('Integration increment outside representable numerical range: '+e.message)}
}
function scaledIncrement(x,h,d=1){
  if(x===0||h===0)return 0;
  const product=x*h,out=product/d;
  // Rescale before division; when any intermediate is subnormal, round
  // the exact product and rational divisor once, rather than flushing to zero.
  if(Math.abs(product)<MIN_NORMAL||Math.abs(out)<MIN_NORMAL)return exactScaledProduct(x,h,d);
  return out;
}
function derivative(ctx,t,y,override){
  const {nodes,edges,nodeFields:nf,edgeFields:ef,nodeRates:nr,edgeRates:er,fluxes:fl,sourceRates,targetRates,projected}=ctx;
  const n=nf.length,m=ef.length,offset=nodes.length*n;
  const out=Array(y.length).fill(0),partials=Array(y.length);
  // Each oriented flux contributes -F at its tail and +F at its head.
  // Accumulate binary64 terms with error-free transforms; round once per node.
  // This removes order-dependent loss in cancellation, not all integration error.
  function accumulate(i,x){
    if(!partials[i])partials[i]=out[i]===0?[]:[out[i]];
    addPartial(partials[i],x);
  }
  if(ctx.localActive)for(let i=0;i<nodes.length;i++){
    const bindings={...override.parameters,t};
    for(let k=0;k<n;k++)bindings[nf[k]]=y[i*n+k];
    for(let k=0;k<n;k++)out[i*n+k]=evaluate(nr[nf[k]],bindings,'Node '+i+' '+nf[k]);
  }
  if(ctx.edgeActive)for(let i=0;i<edges.length;i++){
    const {from,to}=edges[i],bindings={...override.parameters,t,w:override.weights[i]};
    for(let k=0;k<n;k++){bindings['a_'+nf[k]]=y[from*n+k];bindings['b_'+nf[k]]=y[to*n+k]}
    for(let k=0;k<m;k++)bindings[ef[k]]=y[offset+i*m+k];
    for(let k=0;k<n;k++){
      const f=evaluate(fl[nf[k]],bindings,'Edge '+i+' flux '+nf[k]);
      if(f!==0){accumulate(from*n+k,-f);accumulate(to*n+k,f)}
      const a=evaluate(sourceRates[nf[k]],bindings,'Edge '+i+' source '+nf[k]);
      const b=evaluate(targetRates[nf[k]],bindings,'Edge '+i+' target '+nf[k]);
      if(a!==0)accumulate(from*n+k,a);
      if(b!==0)accumulate(to*n+k,b);
    }
    for(let k=0;k<m;k++)out[offset+i*m+k]=evaluate(er[ef[k]],bindings,'Edge '+i+' '+ef[k]);
  }
  for(let i=0;i<offset;i++)if(partials[i])out[i]=finite(finishPartials(partials[i]),'Accumulated derivative');
  // Orthogonal mean-zero projection is a declared system operator, applied to
  // the entire assembled derivative, including local and endpoint terms.
  for(const k of projected){
    const total=accurateSum(nodes.map((_,i)=>out[i*n+k])),mean=total/nodes.length;
    if(mean===0&&total!==0)fail('Projection mean outside representable numerical range.');
    for(let i=0;i<nodes.length;i++)out[i*n+k]=finite(out[i*n+k]-mean,'Projected derivative');
  }
  return out;
}

export function prepareSystem(input,options={}){
  keysOnly(options,['profile'],'system preparation');
  const profile=own(options,'profile')?options.profile:'browser';
  if(typeof profile!=='string'||!own(SYSTEM_PROFILES,profile))fail('Choose the browser or headless profile.');
  const limits=SYSTEM_PROFILES[profile];
  keysOnly(input,['nodeFields','edgeFields','nodes','edges','parameters','nodeRates','edgeRates','fluxes','endpointRates','projectedFields'],'system');
  const nodeFields=names(input.nodeFields,1,limits.nodeFields,'node field');
  const edgeFields=names(input.edgeFields,0,limits.edgeFields,'edge field');
  if(!record(input.parameters)||Object.keys(input.parameters).length>limits.parameters)fail('Invalid parameters.');
  const parameterNames=names(Object.keys(input.parameters),0,limits.parameters,'parameter');
  if(new Set([...nodeFields,...edgeFields,...parameterNames]).size!==nodeFields.length+edgeFields.length+parameterNames.length)
    fail('Field and parameter names must be distinct.');
  const parameters=Object.fromEntries(parameterNames.map(k=>[k,finite(input.parameters[k],'Parameter '+k)]));
  if(!Array.isArray(input.nodes)||input.nodes.length<1||input.nodes.length>limits.nodes||!dense(input.nodes))
    fail('Use 1–'+limits.nodes+' nodes.');
  const nodes=input.nodes.map((r,i)=>values(r,nodeFields.length,'node '+i+' state'));
  if(!Array.isArray(input.edges)||input.edges.length>limits.edges||!dense(input.edges))
    fail('Use 0–'+limits.edges+' edges.');
  const edges=input.edges.map((e,i)=>{
    keysOnly(e,['from','to','weight','state'],'edge '+i);
    if(!integer(e.from,0,nodes.length-1)||!integer(e.to,0,nodes.length-1)||e.from===e.to)
      fail('Edge '+i+' must join two distinct valid node indices.');
    return {from:e.from,to:e.to,weight:finite(e.weight,'Edge '+i+' weight'),state:values(e.state,edgeFields.length,'edge '+i+' state')};
  });
  const localScope=new Set(['t',...parameterNames,...nodeFields]);
  const edgeScope=new Set(['t','w',...parameterNames,...edgeFields,...nodeFields.flatMap(f=>['a_'+f,'b_'+f])]);
  const nodeRates=formulas(input.nodeRates,nodeFields,localScope,'Node rate');
  const edgeRates=formulas(input.edgeRates,edgeFields,edgeScope,'Edge rate');
  const fluxes=formulas(input.fluxes,nodeFields,edgeScope,'Flux');
  const hasEndpoints=own(input,'endpointRates'),hasProjection=own(input,'projectedFields');
  if(hasEndpoints)keysOnly(input.endpointRates,['source','target'],'endpoint rates');
  const sourceRates=formulas(hasEndpoints&&own(input.endpointRates,'source')?input.endpointRates.source:{},nodeFields,edgeScope,'Source endpoint rate');
  const targetRates=formulas(hasEndpoints&&own(input.endpointRates,'target')?input.endpointRates.target:{},nodeFields,edgeScope,'Target endpoint rate');
  const projectedFields=hasProjection?names(input.projectedFields,0,nodeFields.length,'projected field'):[];
  if(projectedFields.some(f=>!nodeFields.includes(f)))fail('Projected fields must be declared node fields.');
  const projected=projectedFields.map(f=>nodeFields.indexOf(f));
  const initial=[...nodes.flat(),...edges.flatMap(e=>e.state)];
  const labels=[...nodes.flatMap((_,i)=>nodeFields.map(f=>'node['+i+'].'+f)),...edges.flatMap((_,i)=>edgeFields.map(f=>'edge['+i+'].'+f))];
  const weights=edges.map(e=>e.weight);
  const all=[...Object.values(nodeRates),...Object.values(edgeRates),...Object.values(fluxes),...Object.values(sourceRates),...Object.values(targetRates)];
  const sources=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,v.source]));
  // Do not insert absent optional operators into existing canonical exports.
  const spec=freeze({nodeFields,edgeFields,nodes,edges,parameters,nodeRates:sources(nodeRates),edgeRates:sources(edgeRates),fluxes:sources(fluxes),
    ...(hasEndpoints?{endpointRates:{source:sources(sourceRates),target:sources(targetRates)}}:{}),
    ...(hasProjection?{projectedFields}:{} )});
  const weighted=(list,count)=>list.reduce((a,e)=>a+(!e.zero?Math.max(1,e.source.length):0),0)*count;
  const active=(list,count)=>list.filter(e=>!e.zero).length*count;
  const local=Object.values(nodeRates),edge=[...Object.values(edgeRates),...Object.values(fluxes),...Object.values(sourceRates),...Object.values(targetRates)];
  const ctx={profile,limits,nodeFields,edgeFields,nodes,edges,parameters,weights,nodeRates,edgeRates,fluxes,sourceRates,targetRates,projected,
    localActive:local.some(f=>!f.zero),edgeActive:edge.some(f=>!f.zero),
    // Even a zero-rate model must allocate each derivative and stage vector.
    structuralWork:initial.length+nodes.length+edges.length+projected.length*nodes.length,
    evaluations:active(local,nodes.length)+active(edge,edges.length),
    expressionWork:weighted(local,nodes.length)+weighted(edge,edges.length)};
  checkCentred(ctx,initial);
  const system=Object.freeze({spec,profile,initial:Object.freeze(initial),labels:Object.freeze(labels),weights:Object.freeze(weights),parameters,
    projectedIndices:Object.freeze(projected.map(k=>Object.freeze(nodes.map((_,i)=>i*nodeFields.length+k)))),
    linearisationWork:Object.freeze({formulaEvaluations:ctx.evaluations,expressionWork:ctx.expressionWork}),
    autonomous:!all.some(f=>f.engine.variables.includes('t')),
    rhs(t,y,overrides={}){
      finite(t,'Time'); const state=values(y,initial.length,'state');
      return derivative(ctx,t,state,normaliseOverrides(ctx,overrides));
    },
    exactJacobian(t,y,overrides={}){
      finite(t,'Time');const state=values(y,initial.length,'state'),ov=normaliseOverrides(ctx,overrides);
      try{derivative(ctx,t,state,ov)}catch(e){return {ok:false,reason:'Graph RHS withheld: '+e.message}}
      return graphExactJacobian(ctx,t,state,ov);
    },
    linearisation(t,y,overrides={}){
      finite(t,'Time');const state=values(y,initial.length,'state'),ov=normaliseOverrides(ctx,overrides);
      try{derivative(ctx,t,state,ov)}catch(e){return {ok:false,reason:'Graph RHS withheld: '+e.message}}
      return graphLinearisation(ctx,t,state,ov);
    }});
  brand.set(system,ctx);return system;
}
// Check the declared invariant subspace on user-supplied initial states only.
// RHS/Jacobian are ambient-space operators so tangent/finite-difference probes
// remain possible. No silent state corrections are made.
function checkCentred(ctx,y){
  const n=ctx.nodeFields.length;
  for(const k of ctx.projected){
    const a=ctx.nodes.map((_,i)=>y[i*n+k]),total=accurateSum(a),scale=accurateSum(a.map(Math.abs));
    if(Math.abs(total)>1e-12*scale)fail('Initial state for projected field '+ctx.nodeFields[k]+' must have zero sum within relative tolerance 10^-12.');
  }
}
export const prepareHeadlessSystem=input=>prepareSystem(input,{profile:'headless'});
// Oriented periodic ring with explicit scalar or per-edge weights. For a
// uniform finite-difference diffusion stencil, callers may choose weight=1/h².
export function periodicRingEdges(count,weight=1,edgeState=[]){
  if(!integer(count,3,HEADLESS_SYSTEM_LIMITS.nodes))fail('Periodic ring needs 3–'+HEADLESS_SYSTEM_LIMITS.nodes+' nodes.');
  const weights=Array.isArray(weight)?values(weight,count,'ring weights'):Array(count).fill(finite(weight,'Ring weight'));
  if(!Array.isArray(edgeState)||edgeState.length>HEADLESS_SYSTEM_LIMITS.edgeFields||!dense(edgeState)||!edgeState.every(numeric))fail('Invalid ring edge state.');
  return Array.from({length:count},(_,i)=>({from:i,to:(i+1)%count,weight:weights[i],state:[...edgeState]}));
}
function settings(system,options={}){
  const ctx=brand.get(system);
  if(!ctx)fail('Use a system returned by prepareSystem.');
  const limits=ctx.limits;
  keysOnly(options,['duration','steps','method','initial','weights','parameters','sampleEvery'],'integration');
  const {duration=1,steps=100,method='rk4',sampleEvery=1}=options;
  if(!numeric(duration)||duration<limits.minDuration||duration>limits.maxDuration)fail('Duration must be '+limits.minDuration+'–'+limits.maxDuration+'.');
  if(!integer(steps,1,limits.steps))fail('Use 1–'+limits.steps+' integration steps.');
  if(!['rk4','heun'].includes(method))fail('Choose rk4 or heun.');
  if(!integer(sampleEvery,1,steps))fail('Sample interval must be a whole number within the step count.');
  const y=own(options,'initial')?values(options.initial,system.initial.length,'initial override'):[...system.initial];
  checkCentred(ctx,y);
  const ov={};for(const k of ['weights','parameters'])if(own(options,k))ov[k]=options[k];
  const overrides=normaliseOverrides(ctx,ov);
  const stages=method==='rk4'?4:2;
  const samples=1+Math.floor(steps/sampleEvery)+(steps%sampleEvery?1:0);
  if(samples*y.length>limits.outputValues)fail('Output exceeds the sample limit; increase sampleEvery.');
  if(stages*steps*ctx.evaluations>limits.formulaEvaluations||stages*steps*ctx.expressionWork>limits.expressionWork)
    fail('Requested integration exceeds the expression-work limit; reduce graph, steps or formula complexity.');
  if(limits.structuralWork&&stages*steps*ctx.structuralWork>limits.structuralWork)
    fail('Requested integration exceeds the structural-work limit; reduce graph or steps.');
  return {ctx,duration,steps,method,sampleEvery,y,overrides};
}
export function integrate(system,options={}){
  const {ctx,duration,steps,method,sampleEvery,overrides,y:initialState}=settings(system,options);
  let y=initialState;
  const h=duration/steps,times=[0],states=[[...y]];
  const add=(base,k,scale)=>base.map((v,i)=>finite(v+scaledIncrement(k[i],scale),'Integration stage'));
  const rhs=(t,v)=>derivative(ctx,t,v,overrides);
  for(let i=0;i<steps;i++){
    const t=duration*(i/steps),end=duration*((i+1)/steps);
    try{
      const a=rhs(t,y);
      if(method==='heun'){
        const b=rhs(end,add(y,a,h));
        y=y.map((v,j)=>finite(v+scaledIncrement(accurateSum([a[j],b[j]]),h,2),'Integrated state'));
      }else{
        const mid=t+h/2,b=rhs(mid,add(y,a,h/2)),c=rhs(mid,add(y,b,h/2)),d=rhs(end,add(y,c,h));
        y=y.map((v,j)=>finite(v+scaledIncrement(accurateSum([a[j],2*b[j],2*c[j],d[j]]),h,6),'Integrated state'));
      }
    }catch(e){fail(method.toUpperCase()+' step '+(i+1)+' at t='+t+': '+e.message)}
    if((i+1)%sampleEvery===0||i+1===steps){times.push(end);states.push([...y])}
  }
  return {times,states,final:[...y]};
}
// A terminal-state step-halving comparison, not a rigorous error certificate.
export function compareRefinement(system,options={}){
  const ctx=brand.get(system);
  if(!ctx)fail('Use a system returned by prepareSystem.');
  const {steps=100,sampleEvery=1}=options,limit=Math.floor(ctx.limits.steps/2);
  if(!integer(steps,1,limit))fail('Refinement needs at most '+limit+' coarse steps.');
  const fineOptions={...options,steps:2*steps,sampleEvery:2*sampleEvery};
  // Validate both requests before executing either.
  settings(system,options);settings(system,fineOptions);
  const coarse=integrate(system,options),fine=integrate(system,fineOptions);
  const difference=fine.final.map((v,i)=>Math.abs(v-coarse.final[i]));
  const maxAbs=Math.max(...difference),rms=maxAbs?maxAbs*Math.sqrt(difference.reduce((s,v)=>s+(v/maxAbs)**2,0)/difference.length):0;
  return {coarse,fine,difference,maxAbs,rms,coarseSteps:steps,fineSteps:2*steps};
}
export function exampleSystem(name){
  if(name==='diffusion')return {nodeFields:['u'],edgeFields:[],nodes:[[1],[0],[0]],edges:[{from:0,to:1,weight:1,state:[]},{from:1,to:2,weight:1,state:[]}],
    parameters:{k:1},nodeRates:{u:'0'},edgeRates:{},fluxes:{u:'k*w*(a_u-b_u)'}};
  if(name==='oscillator')return {nodeFields:['x','v'],edgeFields:[],nodes:[[1,0],[0,0]],edges:[{from:0,to:1,weight:0.5,state:[]}],
    parameters:{k:1,c:0.1},nodeRates:{x:'v',v:'-k*x-c*v'},edgeRates:{},fluxes:{x:'0',v:'w*(a_x-b_x)'}};
  if(name==='adaptation'||name==='edge-adaptation'||name==='adaptive')return {nodeFields:['u'],edgeFields:['g'],nodes:[[1],[0],[0]],edges:[{from:0,to:1,weight:1,state:[1]},{from:1,to:2,weight:1,state:[1]}],
    parameters:{r:0.5},nodeRates:{u:'0'},edgeRates:{g:'r*((a_u-b_u)^2-g)'},fluxes:{u:'w*g*(a_u-b_u)'}};
  fail('Unknown example system.');
}
