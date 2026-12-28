// Graph Jacobian of the declared mathematical RHS. Exact rational assembly
// and floating chain-rule assembly are distinct; neither proves stability.
import {op,number} from '../parser/arithmetic.mjs';
import {numericEnclosure} from '../parser/exact-range.mjs';
import {sum} from '../parser/sampling.mjs';
const zero=[0n,1n];
const neg=r=>[-r[0],r[1]];
const sparse=M=>M.map(row=>row.flatMap((v,j)=>v===0?[]:[[j,v]]));
export const GRAPH_LINEARISATION_LIMITS=Object.freeze({dimension:192,exactDimension:32,exactWork:5000000,smoothWork:24000000});

// Common operator traversal: signed fluxes and independent endpoint terms
// differ only in their explicitly declared output row/sign.
function visit(ctx,t,y,override,apply){
 const n=ctx.nodeFields.length,m=ctx.edgeFields.length,offset=ctx.nodes.length*n;
 for(let i=0;i<ctx.nodes.length;i++){
  const bindings={...override.parameters,t},indices=[];
  for(let k=0;k<n;k++){bindings[ctx.nodeFields[k]]=y[i*n+k];indices.push(i*n+k)}
  for(let k=0;k<n;k++)apply(ctx.nodeRates[ctx.nodeFields[k]],bindings,ctx.nodeFields,indices,[[i*n+k,1]]);
 }
 for(let i=0;i<ctx.edges.length;i++){
  const {from,to}=ctx.edges[i],bindings={...override.parameters,t,w:override.weights[i]},keys=[],indices=[];
  for(let j=0;j<n;j++){const a='a_'+ctx.nodeFields[j],b='b_'+ctx.nodeFields[j];bindings[a]=y[from*n+j];bindings[b]=y[to*n+j];keys.push(a,b);indices.push(from*n+j,to*n+j)}
  for(let j=0;j<m;j++){const k=ctx.edgeFields[j];bindings[k]=y[offset+i*m+j];keys.push(k);indices.push(offset+i*m+j)}
  for(let k=0;k<n;k++){
   const key=ctx.nodeFields[k];
   apply(ctx.fluxes[key],bindings,keys,indices,[[from*n+k,-1],[to*n+k,1]]);
   apply(ctx.sourceRates[key],bindings,keys,indices,[[from*n+k,1]]);
   apply(ctx.targetRates[key],bindings,keys,indices,[[to*n+k,1]]);
  }
  for(let k=0;k<m;k++)apply(ctx.edgeRates[ctx.edgeFields[k]],bindings,keys,indices,[[offset+i*m+k,1]]);
 }
}
function projectionRows(ctx,k){const n=ctx.nodeFields.length;return ctx.nodes.map((_,i)=>i*n+k)}
function derivativeError(p){const e=Error(p.reason||'Derivative unavailable');e.unsupported=!!p.unsupported;throw e}
function formulaValue(v){if(!Number.isFinite(v)||Math.abs(v)>1e100)throw Error('Formula value outside supported RHS range.')}
export function graphExactJacobian(ctx,t,y,override){
 const d=y.length,L=GRAPH_LINEARISATION_LIMITS;
 if(d>L.exactDimension)return {ok:false,unsupported:true,reason:'Exact rational Jacobian is limited to 32 components.'};
 const J=Array.from({length:d},()=>Array.from({length:d},()=>zero));
 let work=0;
 const add=(i,j,v)=>{if(v[0]!==0n)J[i][j]=op('+',J[i][j],v)};
 try{
  visit(ctx,t,y,override,(formula,bindings,keys,indices,targets)=>{
   if(formula.zero)return;
   work+=Math.max(1,formula.source.length)**2*keys.length;
   if(work>L.exactWork)throw Error('Exact derivative work budget exhausted.');
   formulaValue(formula.engine.evaluate(bindings));
   const p=formula.engine.exactPartials(bindings,keys);
   if(!p.ok)derivativeError(p);
   for(const [row,sign] of targets)for(let j=0;j<keys.length;j++){
    const z=p.partials[keys[j]];add(row,indices[j],sign<0?neg(z):z);
   }
  });
  // Differentiate P F(z) as P J(z), i.e. subtract each projected field's
  // arithmetic row mean in every column, in exact rational arithmetic.
  for(const k of ctx.projected){
   const ids=projectionRows(ctx,k);
   for(let j=0;j<d;j++){
    let total=zero;for(const i of ids)total=op('+',total,J[i][j]);
    const mean=op('/',total,[BigInt(ids.length),1n]);
    for(const i of ids)J[i][j]=op('-',J[i][j],mean);
   }
  }
  const B=J.map(row=>row.map(r=>numericEnclosure([r,r])));
  if(B.some(row=>row.some(b=>!b)))throw Error('Derivative is outside finite numeric enclosure.');
  return {ok:true,matrix:J.map(row=>row.map(number)),lower:B.map(row=>row.map(b=>b[0])),upper:B.map(row=>row.map(b=>b[1]))};
 }catch(e){return {ok:false,unsupported:!!e.unsupported,reason:'Exact graph derivative withheld: '+e.message}}
}
export function graphLinearisation(ctx,t,y,override){
 const d=y.length,L=GRAPH_LINEARISATION_LIMITS;
 if(d>L.dimension)return {ok:false,unsupported:true,reason:'Analytic graph linearisation is limited to 192 components.'};
 if(d<=L.exactDimension){
  const exact=graphExactJacobian(ctx,t,y,override);
  if(exact.ok){const rows=sparse(exact.matrix);return {...exact,rows,dimension:d,nonzeros:rows.reduce((p,r)=>p+r.length,0),method:'exact-rational'}}
 }
 const raw=Array.from({length:d},()=>new Map());
 let work=0,transcendental=false,validatedPrecisionFallbacks=0;
 const add=(i,j,v)=>{
  if(!Number.isFinite(v))throw Error('Analytic derivative is nonfinite.');
  if(v===0)return;
  const entry=raw[i].get(j);if(entry)entry.push(v);else raw[i].set(j,[v]);
 };
 function resolvedSum(entries){
  const v=sum(entries);if(!Number.isFinite(v))throw Error('Analytic derivative accumulation is nonfinite.');return v;
 }
 try{
  visit(ctx,t,y,override,(formula,bindings,keys,indices,targets)=>{
   if(formula.zero)return;
   work+=Math.max(1,formula.source.length)**2*keys.length;
   if(work>L.smoothWork)throw Error('Analytic derivative work budget exhausted.');
   const p=formula.engine.smoothPartials(bindings,keys);
   if(!p.ok)derivativeError(p);formulaValue(p.value);
   if(p.method!=='exact-rational')transcendental=true;
   if(p.method==='validated-precision-cancellation')validatedPrecisionFallbacks++;
   for(const [row,sign] of targets)for(let j=0;j<keys.length;j++)add(row,indices[j],sign*p.partials[keys[j]]);
  });
  const J=raw.map(row=>new Map([...row].map(([j,p])=>[j,resolvedSum(p)]).filter(([,v])=>v!==0)));
  for(const k of ctx.projected){
   const ids=projectionRows(ctx,k),cols=new Set(ids.flatMap(i=>[...J[i].keys()]));
   for(const j of cols){
    const total=resolvedSum(ids.map(i=>J[i].get(j)??0)),mean=total/ids.length;
    if(mean===0&&total!==0)throw Error('Analytic projection mean outside representable range.');
    for(const i of ids){
     const v=resolvedSum([J[i].get(j)??0,-mean]);
     if(v===0)J[i].delete(j);else J[i].set(j,v);
    }
   }
  }
  const rows=J.map(row=>[...row].sort((a,b)=>a[0]-b[0]));
  const out={ok:true,dimension:d,rows,nonzeros:rows.reduce((s,r)=>s+r.length,0),
    method:transcendental?'analytic-chain-rule':'analytic-rounded-exact-partials',work,validatedPrecisionFallbacks,
    limitations:'Point derivative assembled numerically; no certified enclosure or stability proof.'};
  if(d<=L.exactDimension)out.matrix=J.map(row=>Array.from({length:d},(_,j)=>row.get(j)??0));
  return out;
 }catch(e){return {ok:false,unsupported:!!e.unsupported,reason:'Analytic graph derivative withheld: '+e.message}}
}
