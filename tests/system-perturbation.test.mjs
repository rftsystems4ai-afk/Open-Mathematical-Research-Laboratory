import assert from 'node:assert/strict';
import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs?v=91';
import {runPerturbationCampaign,campaignUniform,CAMPAIGN_LIMITS} from '../mathematical-engine/models/system-perturbation.mjs';

// Independent unsigned modular BigInt implementation of the published PRNG.
const mask=(1n<<32n)-1n;
function referenceUniform(seed){
 let a=BigInt(seed);
 return ()=>{
  a=(a+0x6d2b79f5n)&mask;
  let t=((a^(a>>15n))*(a|1n))&mask;
  t=(t^((t+((t^(t>>7n))*(61n|t)&mask))&mask))&mask;
  const u=(t^(t>>14n))&mask;
  return (Number(u)+.5)/2**32;
 };
}
for(const seed of [0,1,42,0xffffffff]){
 const f=campaignUniform(seed),g=referenceUniform(seed);
 for(let i=0;i<1024;i++){const a=f();assert.equal(a,g());assert.ok(a>0&&a<1);}
}
const diff=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[1],[0]],edges:[{from:0,to:1,weight:.8,state:[]}],parameters:{},nodeRates:{u:'0'},edgeRates:{},fluxes:{u:'w*(a_u-b_u)'}});
const settings={duration:1.3,steps:100,method:'rk4',seed:42,trials:32,weightRelative:.4,initialAbsolute:.08,threshold:.05,refine:true,refinementTolerance:1e-6};
let r=runPerturbationCampaign(diff,settings);
assert.deepEqual(r,runPerturbationCampaign(diff,settings));assert.equal(r.baseline.status,'ok');
const f=referenceUniform(settings.seed);
function endpoint(y,w){const mean=(y[0]+y[1])/2;const d=(y[0]-y[1])/2*Math.exp(-2*w*settings.duration);return [mean+d,mean-d];}
function near(a,b,tol=1e-7){assert.ok(Math.abs(a-b)<=tol, a+' versus '+b);}
const base=endpoint(diff.initial,diff.weights[0]);
r.baseline.final.forEach((v,i)=>near(v,base[i]));
for(const t of r.runs){
 const wDraw=2*f()-1,id=[2*f()-1,2*f()-1];
 assert.deepEqual(t.weightDraws,[wDraw]);assert.deepEqual(t.initialDraws,id);
 assert.equal(t.weights[0],.8*(1+.4*wDraw));assert.ok(t.weights[0]>0);
 assert.deepEqual(t.initial,diff.initial.map((x,i)=>x+.08*id[i]));
 const exact=endpoint(t.initial,t.weights[0]);
 const d=Math.hypot(...exact.map((v,i)=>v-base[i]));
 t.final.forEach((x,i)=>near(x,exact[i]));near(t.finalDistance,d);
 assert.equal(t.withinThreshold,d<=settings.threshold);
 assert.equal(t.status,d<=settings.threshold?'within-threshold':'exceeds-threshold');
 assert.ok(t.refinementDifference<=settings.refinementTolerance);
}
assert.equal(Object.values(r.summary).reduce((a,b)=>a+b),settings.trials);
assert.ok(r.summary.withinThreshold>0&&r.summary.exceedsThreshold>0);
const first=r.runs[0];
r=runPerturbationCampaign(diff,{...settings,trials:1,threshold:first.finalDistance});
assert.equal(r.runs[0].status,'withheld');assert.equal(r.runs[0].withinThreshold,null);
r=runPerturbationCampaign(diff,{...settings,trials:3,initialAbsolute:0,weightRelative:0,threshold:0});
assert.equal(r.summary.withinThreshold,3);assert.ok(r.runs.every(t=>t.finalDistance===0));
r=runPerturbationCampaign(diff,{...settings,trials:3,refinementTolerance:0});assert.equal(r.baseline.status,'withheld');assert.equal(r.summary.withheld,3);assert.ok(r.runs.every(t=>t.coarseFinal&&t.fineFinal));

// Independent edge draws, deterministic even after changing radius to zero.
const two=prepareSystem({...diff.spec,edges:[{from:0,to:1,weight:.8,state:[]},{from:0,to:1,weight:1.2,state:[]}]});
let a=runPerturbationCampaign(two,{...settings,trials:5,steps:20,weightRelative:1,refine:false});
let b=runPerturbationCampaign(two,{...settings,trials:5,steps:20,weightRelative:0,refine:false});
for(let j=0;j<5;j++){
 assert.ok(a.runs[j].weights.every(w=>w>0));assert.notEqual(a.runs[j].weightDraws[0],a.runs[j].weightDraws[1]);
 assert.deepEqual(a.runs[j].weightDraws,b.runs[j].weightDraws);assert.deepEqual(a.runs[j].initialDraws,b.runs[j].initialDraws);
}
const one=(u)=>prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[u]],edges:[],parameters:{},nodeRates:{u:'sqrt(u)'},edgeRates:{},fluxes:{}});
const badOptions={...settings,steps:20,trials:32,refine:false,initialAbsolute:.3};
a=runPerturbationCampaign(one(.1),badOptions);
assert.equal(a.baseline.status,'ok');assert.ok(a.summary.failed>0);
assert.ok(a.runs.filter(t=>t.status==='failed').every(t=>t.error&&t.initial.length===1&&t.withinThreshold===null));
b=runPerturbationCampaign(one(-.1),badOptions);
assert.equal(b.baseline.status,'failed');assert.ok(b.summary.failed>0&&b.summary.withheld>0);
assert.ok(b.runs.every(t=>t.withinThreshold===null));
assert.deepEqual(a.runs.map(t=>t.initialDraws),b.runs.map(t=>t.initialDraws));
assert.doesNotThrow(()=>JSON.stringify(b));
const signed=prepareSystem({...diff.spec,edges:[{from:0,to:1,weight:-.8,state:[]}]});
assert.throws(()=>runPerturbationCampaign(signed,settings),/positive/i);
a=runPerturbationCampaign(signed,{...settings,trials:1,refine:false,positiveWeights:false});assert.ok(a.runs[0].weights[0]<0);
for(const extra of [{seed:-1},{seed:2**32},{steps:0},{steps:2001},{steps:1001,refine:true},{trials:0},{trials:129},{duration:Infinity},{duration:0},{duration:1e7},{method:'euler'},{weightRelative:-1},{weightRelative:1.001},{initialAbsolute:NaN},{threshold:-1},{refinementTolerance:-1},{positiveWeights:1},{refine:1},{unknown:1}]){
 assert.throws(()=>runPerturbationCampaign(diff,{...settings,...extra}),undefined,JSON.stringify(extra));
}
// This workload exceeds aggregate expression cost before integration.
const larger=prepareSystem({...diff.spec,nodes:Array.from({length:40},()=>[1]),edges:Array.from({length:80},(_,i)=>({from:i%39,to:i%39+1,weight:1,state:[]})),fluxes:{u:'w*(a_u-b_u)*(1+0.0001*(a_u-b_u)^2)'}});
assert.throws(()=>runPerturbationCampaign(larger,{...settings,steps:1000,trials:128,refine:true}),/workload/i);
console.log('PASS: 4096 independent PRNG comparisons, 32 analytic refined two-node diffusion trials, independent edge draws, replay, classification, failures, signed weights, invalid settings and work bounds.');
