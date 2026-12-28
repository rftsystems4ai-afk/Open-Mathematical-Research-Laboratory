import assert from 'node:assert/strict';
import {prepareSystem,prepareHeadlessSystem,integrate,compareRefinement,HEADLESS_SYSTEM_LIMITS} from '../mathematical-engine/models/coupled-system.mjs?v=92';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=92';
import {runPerturbationCampaign} from '../mathematical-engine/models/system-perturbation.mjs?v=92';
let count=0;
const check=fn=>{fn();count++};
const scalar=(rate='0',n=1)=>({nodeFields:['u'],edgeFields:[],nodes:Array.from({length:n},()=>[0]),edges:[],parameters:{},nodeRates:{u:rate},edgeRates:{},fluxes:{}});
const perms=a=>a.length<=1?[a]:a.flatMap((x,i)=>perms(a.filter((_,j)=>i!==j)).map(r=>[x,...r]));
for(const w of perms([1e90,1,-1e90])){
 check(()=>{let spec=scalar('0',4);spec.edges=w.map((v,i)=>({from:i+1,to:0,weight:v,state:[]}));spec.fluxes={u:'w'};const s=prepareSystem(spec);assert.equal(s.rhs(0,s.initial)[0],1);assert.equal(integrate(s,{duration:1,steps:1}).final[0],1);assert.equal(integrate(s,{duration:1,steps:1,method:'heun'}).final[0],1)});
}
check(()=>{let spec=scalar('1e100',4);spec.edges=[{from:1,to:0,weight:1e100,state:[]},{from:2,to:0,weight:-1e100,state:[]},{from:0,to:3,weight:1e100,state:[]}];spec.fluxes={u:'w'};spec.nodeRates={u:'0'};const s=prepareSystem(spec);assert.equal(s.rhs(0,s.initial)[0],-1e100)});
for(const method of ['rk4','heun']){
 check(()=>{const s=prepareSystem(scalar('5e-324'));const expected=5e-324*1e6;assert.equal(integrate(s,{duration:1e6,steps:1,method}).final[0],expected);assert.equal(compareRefinement(s,{duration:1e6,steps:1,method}).maxAbs,0)});
 check(()=>{const s=prepareSystem(scalar('5e-324'));assert.throws(()=>integrate(s,{duration:1e-12,steps:1,method}),/unrepresentable|representable numerical range|underflow/)});
}
check(()=>{const spec=scalar('k*u');spec.parameters={k:-1};const r=runResearchAction(spec,'equilibrium',{parameters:{k:1}},'headless');assert.equal(r.result.stability.status,'unstable')});
check(()=>{const spec=scalar('-u',2);spec.edges=[{from:0,to:1,weight:1,state:[]}];spec.fluxes={u:'w*(a_u-b_u)'};const r=runResearchAction(spec,'equilibrium',{weights:[-2]},'headless');assert.equal(r.result.stability.status,'unstable')});
check(()=>{const s=scalar('0',41);assert.throws(()=>prepareSystem(s),/1–40/);assert.equal(prepareHeadlessSystem(s).initial.length,41)});
check(()=>{assert.equal(prepareHeadlessSystem(scalar('0',256)).initial.length,256);assert.throws(()=>prepareHeadlessSystem(scalar('0',257)),/256/)});
check(()=>{const s=prepareHeadlessSystem(scalar('0'));assert.equal(integrate(s,{duration:1,steps:12000,sampleEvery:12000}).final[0],0);assert.throws(()=>integrate(s,{duration:1,steps:12001,sampleEvery:12001}))});
check(()=>{const s=prepareSystem(scalar('0'));assert.throws(()=>integrate(s,{duration:1,steps:2001,sampleEvery:2001}))});
check(()=>{const spec=scalar('0',256);spec.edges=Array.from({length:1024},(_,i)=>({from:i%256,to:(i+1)%256,weight:1,state:[]}));const s=prepareHeadlessSystem(spec);assert.equal(s.weights.length,1024);spec.edges.push(spec.edges[0]);assert.throws(()=>prepareHeadlessSystem(spec),/1024/)});
check(()=>{const s=prepareHeadlessSystem(scalar('0',256));assert.throws(()=>integrate(s,{duration:1,steps:12000,sampleEvery:1}),/sample limit/)});
check(()=>{const spec=scalar('0',256);spec.nodeFields=['u','v','x','z'];spec.nodes=Array.from({length:256},()=>[0,0,0,0]);spec.edgeFields=['g','h','j'];spec.edges=Array.from({length:1024},(_,i)=>({from:i%256,to:(i+1)%256,weight:1,state:[0,0,0]}));const s=prepareHeadlessSystem(spec);assert.throws(()=>integrate(s,{duration:1,steps:12000,sampleEvery:12000}),/structural-work/)});
check(()=>{const spec=scalar('u+u+u+u+u+u+u+u+u+u',256);const s=prepareHeadlessSystem(spec);assert.throws(()=>integrate(s,{duration:1,steps:12000,sampleEvery:12000}),/expression-work/)});
check(()=>{const spec=scalar('1/(u-1)');spec.nodes=[[1]];assert.throws(()=>integrate(prepareSystem(spec),{duration:1,steps:10}),/step 1/)});
check(()=>{const s=prepareSystem(scalar('1e100'));assert.throws(()=>integrate(s,{duration:10,steps:1}),/magnitude limit/)});
check(()=>{const spec=scalar('-u',2);spec.edges=[{from:0,to:1,weight:1,state:[]}];spec.fluxes={u:'w*(a_u-b_u)'};const s=prepareSystem(spec);const r=runPerturbationCampaign(s,{duration:1,steps:10,trials:4,seed:123,weightRelative:.1,initialAbsolute:.1,threshold:.1,refine:true,positiveWeights:true});assert.deepEqual(r,runPerturbationCampaign(s,{duration:1,steps:10,trials:4,seed:123,weightRelative:.1,initialAbsolute:.1,threshold:.1,refine:true,positiveWeights:true}));assert.throws(()=>runPerturbationCampaign(s,{duration:1,steps:2000,trials:128,weightRelative:.1,initialAbsolute:.1,threshold:.1,refine:true}),/doubles/)});
check(()=>{const spec=scalar('0',2);spec.nodes=[[1],[2]];spec.edges=[{from:0,to:1,weight:1,state:[]}];spec.fluxes={u:'w*(a_u-b_u)'};const s=prepareSystem(spec);const opts={duration:1,steps:12,trials:3,seed:42,weightRelative:1e-20,initialAbsolute:1e-20,threshold:0,refine:true};const r=runPerturbationCampaign(s,opts);assert.equal(r.summary.withheld,3);assert.equal(r.summary.withinThreshold,0);for(const t of r.runs){assert.deepEqual(t.unresolvedWeightIndices,[0]);assert.deepEqual(t.unresolvedInitialIndices,[0,1]);assert.equal(t.withinThreshold,null);assert.equal(t.final,null)}assert.deepEqual(r,runPerturbationCampaign(s,opts))});
check(()=>{const spec=scalar('0',2);spec.edges=[{from:0,to:1,weight:0,state:[]}];spec.fluxes={u:'w*(a_u-b_u)'};const s=prepareSystem(spec);const r=runPerturbationCampaign(s,{duration:1,steps:2,trials:2,seed:42,weightRelative:.1,initialAbsolute:0,threshold:0,positiveWeights:false});assert.equal(r.summary.withinThreshold,2);assert.deepEqual(r.runs[0].unresolvedWeightIndices,[])});
console.log(count+' targeted candidate regression and profile/limit gates passed');
