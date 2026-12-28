import assert from 'node:assert/strict';
import {prepareSystem,integrate,compareRefinement,exampleSystem,SYSTEM_LIMITS} from '../mathematical-engine/models/coupled-system.mjs';
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)), a+' != '+b);
const clone=x=>JSON.parse(JSON.stringify(x));
const scalar=(rate='-k*u')=>({nodeFields:['u'],edgeFields:[],nodes:[[1]],edges:[],parameters:{k:1},nodeRates:{u:rate},edgeRates:{},fluxes:{}});
const graph=exampleSystem('diffusion');
const p=prepareSystem(graph);
assert.deepEqual(p.initial,[1,0,0]);assert.deepEqual(p.labels,['node[0].u','node[1].u','node[2].u']);
assert.deepEqual(p.weights,[1,1]);assert.equal(p.autonomous,true);
assert.deepEqual(p.rhs(0,p.initial),[-1,1,0]);assert.deepEqual(p.rhs(0,p.initial,{weights:[2,0],parameters:{k:3}}),[-6,6,0]);
assert.deepEqual(p.rhs(0,p.initial),[-1,1,0]);
assert.ok(Object.isFrozen(p.spec.nodes[0]));assert.ok(Object.isFrozen(p.weights));
graph.nodes[0][0]=200;graph.edges[0].weight=9;
assert.deepEqual(p.rhs(0,p.initial),[-1,1,0]);
const y=integrate(p,{duration:1,steps:100,sampleEvery:13});
assert.equal(y.times.length,9);assert.equal(y.times[0],0);assert.equal(y.times.at(-1),1);
assert.deepEqual(y.states.at(-1),y.final);
for(const r of y.states)near(r.reduce((a,b)=>a+b,0),1,1e-13);
const expected=[1/3+Math.exp(-1)/2+Math.exp(-3)/6,1/3-Math.exp(-3)/3,1/3-Math.exp(-1)/2+Math.exp(-3)/6];
y.final.forEach((v,i)=>near(v,expected[i],2e-9));
for(const method of ['rk4','heun']){
  const s=prepareSystem(scalar());
  const q=compareRefinement(s,{method,duration:1,steps:20,sampleEvery:7});
  assert.equal(q.coarseSteps,20);assert.equal(q.fineSteps,40);assert.deepEqual(q.coarse.times,q.fine.times);
  near(q.maxAbs,Math.abs(q.fine.final[0]-q.coarse.final[0]),1e-15);
  near(q.rms,q.maxAbs,1e-15);
  const e1=Math.abs(q.coarse.final[0]-Math.exp(-1)),e2=Math.abs(q.fine.final[0]-Math.exp(-1));
  assert.ok(e1/e2>(method==='rk4'?14:3.8));
}
const nonauto=prepareSystem(scalar('t'));assert.equal(nonauto.autonomous,false);
for(const method of ['rk4','heun'])near(integrate(nonauto,{duration:2,steps:17,method}).final[0],3,1e-13);
const adapt=prepareSystem({nodeFields:['u','v'],edgeFields:['g'],nodes:[[2,1],[1,3]],
  edges:[{from:0,to:1,weight:2,state:[0.5]}],parameters:{k:3},
  nodeRates:{u:'-v',v:'u'},edgeRates:{g:'a_u+b_v-g+t'},fluxes:{u:'k*w*g*(a_u-b_u)',v:'a_v-b_v'}});
assert.deepEqual(adapt.initial,[2,1,1,3,0.5]);assert.deepEqual(adapt.rhs(1,adapt.initial),[-4,4,0,-1,5.5]);
assert.equal(adapt.autonomous,false);
const signed=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[1],[0]],edges:[
  {from:0,to:1,weight:2,state:[]},{from:1,to:0,weight:-1,state:[]}],parameters:{},nodeRates:{},edgeRates:{},fluxes:{u:'w*(a_u-b_u)'}});
assert.deepEqual(signed.rhs(0,signed.initial),[-1,1]);
const reversed=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[1],[0]],edges:[
  {from:1,to:0,weight:1,state:[]}],parameters:{},nodeRates:{},edgeRates:{},fluxes:{u:'w*(a_u-b_u)'}});
assert.deepEqual(reversed.rhs(0,reversed.initial),[-1,1]);
for(const name of ['diffusion','oscillator','adaptation']){
  const s=prepareSystem(exampleSystem(name)),q=integrate(s,{duration:1,steps:40});
  assert.ok(q.final.every(Number.isFinite));
}
const invalid=[];
function bad(change){const s=scalar();change(s);invalid.push(s)}
bad(s=>s.nodeFields=['u','u']);bad(s=>s.nodeFields=['t']);bad(s=>s.nodeFields=['sin']);bad(s=>s.nodeFields=['constructor']);bad(s=>s.nodeFields=['a_u']);bad(s=>s.parameters={u:1});bad(s=>s.parameters={w:1});bad(s=>s.nodes=[]);bad(s=>s.nodes=[[Infinity]]);bad(s=>s.nodes=[['1']]);bad(s=>s.nodes=[[1,2]]);bad(s=>s.nodes=[Array(1)]);bad(s=>s.nodes=Array(1));bad(s=>s.nodeRates={u:'a_u'});bad(s=>s.nodeRates={u:'w'});bad(s=>s.fluxes={u:'u'});bad(s=>s.nodeRates={u:'document.cookie'});bad(s=>s.nodeRates={u:'globalThis'});bad(s=>s.nodeRates={u:'1/0'});bad(s=>s.nodeRates={u:'unknown'});bad(s=>s.nodeRates={u:'x',v:'0'});bad(s=>s.nodeRates={u:''});bad(s=>s.nodeRates={u:'1'.repeat(513)});bad(s=>s.edges=[{from:0,to:0,weight:1,state:[]}]);bad(s=>s.edges=[{from:0,to:3,weight:1,state:[]}]);bad(s=>s.extra=1);bad(s=>s.parameters=JSON.parse('{"__proto__":1}'));
for(const s of invalid)assert.throws(()=>prepareSystem(s));
for(const opts of [{duration:0},{duration:Infinity},{steps:0},{steps:2001},{steps:1.5},{method:'euler'},{initial:[1]},{initial:[1,0,NaN]},{weights:[1]},{weights:[1,Infinity]},{parameters:{wrong:1}},{sampleEvery:0},{sampleEvery:101},{extra:true}])
  assert.throws(()=>integrate(p,opts));
assert.throws(()=>p.rhs(NaN,p.initial));assert.throws(()=>p.rhs(0,[1,2]));assert.throws(()=>p.rhs(0,p.initial,{parameters:{k:NaN}}));
assert.throws(()=>integrate(prepareSystem(scalar('1/(u-1)')),{steps:1}),/step 1.*Node 0/);
assert.throws(()=>integrate(prepareSystem(scalar('1e100')),{duration:2,steps:1}),/step 1.*limit/);
assert.throws(()=>compareRefinement(p,{steps:1001}));
const large=scalar('0');large.nodes=Array.from({length:40},()=>[1]);
large.nodeFields=['a','b','c','d'];large.nodes=large.nodes.map(()=>[1,1,1,1]);large.nodeRates={};large.fluxes={};
const z=prepareSystem(large);
assert.throws(()=>integrate(z,{steps:1000}),/sample limit/);
assert.ok(integrate(z,{steps:1000,sampleEvery:10}).final.every(x=>x===1));
const expensive=scalar('k*u');expensive.nodes=Array.from({length:40},()=>[1]);expensive.nodeRates={u:'k*u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u+u'};
assert.throws(()=>integrate(prepareSystem(expensive),{steps:2000,sampleEvery:100}),/expression-work/);
console.log('Coupled system deterministic unit checks passed: exact flux sign, scope, ordering, time-dependence, refinement, safety, limits; '+invalid.length+' malformed specs rejected.');
