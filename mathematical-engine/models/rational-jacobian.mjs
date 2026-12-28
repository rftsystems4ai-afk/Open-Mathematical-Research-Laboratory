// Exact rational graph Jacobian at finite decimal-spelled state/parameters.
// The derivative is of the supplied mathematical equations, not a proof of
// existence or stability of an equilibrium. Unsupported terms are withheld.
import {op,number} from '../parser/arithmetic.mjs';
import {numericEnclosure} from '../parser/exact-range.mjs';
const zero=[0n,1n];
const neg=r=>[-r[0],r[1]];
export function graphExactJacobian(ctx,t,y,override){
 const n=ctx.nodeFields.length,m=ctx.edgeFields.length,offset=ctx.nodes.length*n,d=y.length;
 if(d>32)return {ok:false,unsupported:true,reason:'Exact rational Jacobian is limited to 32 components.'};
 const J=Array.from({length:d},()=>Array.from({length:d},()=>zero));
 let work=0;const LIMIT=5000000;
 const add=(i,j,v)=>{J[i][j]=op('+',J[i][j],v)};
 function get(formula,bindings,keys){
   work+=Math.max(1,formula.source.length)**2*keys.length;if(work>LIMIT)throw Error('Exact derivative work budget exhausted.');
   const partial=formula.engine.exactPartials(bindings,keys);
   if(!partial.ok){const error=Error(partial.reason);error.unsupported=!!partial.unsupported;throw error}
   return partial.partials;
 }
 try{
   for(let i=0;i<ctx.nodes.length;i++){
     const bindings={...override.parameters,t};for(let k=0;k<n;k++)bindings[ctx.nodeFields[k]]=y[i*n+k];
     for(let k=0;k<n;k++){
       const p=get(ctx.nodeRates[ctx.nodeFields[k]],bindings,ctx.nodeFields);
       for(let j=0;j<n;j++)add(i*n+k,i*n+j,p[ctx.nodeFields[j]]);
     }
   }
   for(let i=0;i<ctx.edges.length;i++){
     const {from,to}=ctx.edges[i],bindings={...override.parameters,t,w:override.weights[i]};
     const keys=[],indices=[];
     for(let j=0;j<n;j++){const a='a_'+ctx.nodeFields[j],b='b_'+ctx.nodeFields[j];bindings[a]=y[from*n+j];bindings[b]=y[to*n+j];keys.push(a,b);indices.push(from*n+j,to*n+j)}
     for(let j=0;j<m;j++){const k=ctx.edgeFields[j];bindings[k]=y[offset+i*m+j];keys.push(k);indices.push(offset+i*m+j)}
     for(let k=0;k<n;k++){
       const p=get(ctx.fluxes[ctx.nodeFields[k]],bindings,keys);
       for(let j=0;j<keys.length;j++){const v=p[keys[j]];add(from*n+k,indices[j],neg(v));add(to*n+k,indices[j],v)}
     }
     for(let k=0;k<m;k++){
       const p=get(ctx.edgeRates[ctx.edgeFields[k]],bindings,keys);
       for(let j=0;j<keys.length;j++)add(offset+i*m+k,indices[j],p[keys[j]])
     }
   }
   const B=J.map(row=>row.map(r=>numericEnclosure([r,r])));
   if(B.some(row=>row.some(b=>!b)))throw Error('Derivative is outside finite numeric enclosure.');
   return {ok:true,matrix:J.map(row=>row.map(number)),lower:B.map(row=>row.map(b=>b[0])),upper:B.map(row=>row.map(b=>b[1]))};
 }catch(e){return {ok:false,unsupported:!!e.unsupported,reason:'Exact graph derivative withheld: '+e.message}}
}
