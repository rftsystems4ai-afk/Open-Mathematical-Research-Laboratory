import assert from 'node:assert/strict';
import {compile} from '../mathematical-engine/parser/expression.mjs';
import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs?v=92';
let seed=202612281732;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed};const r=()=>rand()%9-4;
let compares=0;
for(let k=0;k<200;k++){
 const N=3+rand()%3,params={p:r(),q:r()},nodes=Array.from({length:N},()=>[r(),r()]),edges=Array.from({length:N},(_,i)=>({from:i,to:(i+1)%N,weight:r(),state:[r()]}));
 const spec={nodeFields:['u','v'],edgeFields:['g'],nodes,edges,parameters:params,nodeRates:{u:'p*u^2+q*v',v:'-u+v^3'},edgeRates:{g:'a_u*b_v-g'},fluxes:{u:'w*g*(a_u-b_u)',v:'w*(a_v-b_v)^3'}};
 const s=prepareSystem(spec),J=s.exactJacobian(0,s.initial),d=s.initial.length,ref=Array.from({length:d},()=>Array(d).fill(0));
 assert.equal(J.ok,true);
 for(let i=0;i<N;i++){const [u,v]=nodes[i];ref[2*i][2*i]=2*params.p*u;ref[2*i][2*i+1]=params.q;ref[2*i+1][2*i]=-1;ref[2*i+1][2*i+1]=3*v*v;}
 edges.forEach((e,j)=>{const a=2*e.from,b=2*e.to,g=2*N+j,w=e.weight,z=e.state[0],du=nodes[e.from][0]-nodes[e.to][0],dv=nodes[e.from][1]-nodes[e.to][1];
 for(const [col,value] of [[a,w*z],[b,-w*z],[g,w*du]]){ref[a][col]-=value;ref[b][col]+=value}
 for(const [col,value] of [[a+1,3*w*dv**2],[b+1,-3*w*dv**2]]){ref[a+1][col]-=value;ref[b+1][col]+=value}
 ref[g][a]+=nodes[e.to][1];ref[g][b+1]+=nodes[e.from][0];ref[g][g]-=1;
 });
 for(let i=0;i<d;i++)for(let j=0;j<d;j++){assert.equal(J.matrix[i][j],ref[i][j]+0);assert.equal(J.lower[i][j],ref[i][j]+0);assert.equal(J.upper[i][j],ref[i][j]+0);compares+=3}
}
const narrow=prepareSystem({nodeFields:['x'],edgeFields:[],nodes:[[0]],edges:[],parameters:{},nodeRates:{x:'-x*(x^2-1e-24)/(x^2+1e-24)'},fluxes:{x:'0'},edgeRates:{}});
assert.deepEqual(narrow.exactJacobian(0,[0]).matrix,[[1]]);
assert.equal(compile('abs(x)').exactPartials({x:0}).ok,false);
assert.equal(compile('exp(x)').exactPartials({x:0}).unsupported,true);
const p=compile('x^-2').exactPartials({x:3});assert.equal(p.ok,true);assert.deepEqual(p.partials.x,[-2n,27n]);
console.log('Exact derivative/graph assembly: 200 synthetic configurations, '+compares+' exact entries; sharp rational derivative +1; unsupported/nonsmooth withholding verified.');
