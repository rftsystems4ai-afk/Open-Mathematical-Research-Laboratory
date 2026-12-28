// Candidate equation libraries: unweighted linear-in-coefficients least squares.
// A selected term is not a proof of necessity, causality or a governing equation.
import {compile} from '../parser/expression.mjs';
import {sum} from '../parser/sampling.mjs';
export const RECONSTRUCTION_LIMITS=Object.freeze({rows:500,variables:8,terms:8,maxTerms:4,candidates:162,condition:1e7});
const L=RECONSTRUCTION_LIMITS;
// Array iteration methods skip holes; require all expected elements to exist.
// Otherwise malformed direct-JavaScript input could yield missing targets or
// fewer actual training observations than the validated row count.
const dense=a=>{for(let i=0;i<a.length;i++)if(!Object.hasOwn(a,i))return false;return true;};
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e100&&(v===0||Math.abs(v)>=1e-100);
const reserved=new Set(['pi','e','sin','cos','tan','exp','log','sqrt','cbrt','abs','asin','acos','atan','sinh','cosh','tanh','constructor','prototype','Infinity','NaN']);
const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
const norm=a=>Math.hypot(...a);
const limits=Object.freeze([
 'Candidate expressions are supplied, not derived. Only coefficients are fitted; nonlinear coefficient interactions are outside this model.',
 'Rank and condition checks concern the scaled training design, not physical identifiability. Correlated terms, omitted variables, noise and limited sampling can yield different compatible equations.',
 'Holdout observations do not affect fitting. Repeatedly choosing models using this holdout makes it exploratory; use fresh independent observations for confirmation.',
 'No causal inference, symbolic proof, error bars, derivative estimation or physical validation. Supply independently justified target/derivative observations.',
 'Numeric domain and size limits apply; undefined training terms invalidate containing subsets. Undefined holdout terms withhold their complete holdout score.'
]);
export function validateReconstruction(input){
 if(!input||!Array.isArray(input.variables)||input.variables.length<1||input.variables.length>L.variables||!dense(input.variables)||input.variables.some(v=>typeof v!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(v)||reserved.has(v)||/^(infinity|nan)$/i.test(v))||new Set(input.variables).size!==input.variables.length)throw Error('Choose 1–8 distinct valid predictor variable names; constants and functions are reserved.');
 const variables=[...input.variables];
 if(!Array.isArray(input.terms)||input.terms.length<1||input.terms.length>L.terms||!dense(input.terms)||input.terms.some(t=>typeof t!=='string'||!t.trim()||t.length>256))throw Error('Enter 1–8 candidate expressions of up to 256 characters.');
 const terms=input.terms.map(t=>t.trim());if(new Set(terms).size!==terms.length)throw Error('Duplicate candidate terms.');
 // Validate identifier references globally; syntax or undefined domain are recorded per term/subset below.
 if(!Array.isArray(input.rows)||input.rows.length<3||input.rows.length>L.rows||!dense(input.rows)||input.rows.some(r=>!Array.isArray(r)||r.length!==variables.length+1||!dense(r)||!r.every(valid)))throw Error('Provide 3–500 rows of finite predictor values followed by one target value (nonzero magnitude 10^-100 to 10^100).');
 const rows=input.rows.map(r=>[...r]);let roles,trainCount;
 if(input.roles!==undefined){
  if(input.trainCount!==undefined)throw Error('Use either explicit row roles or trainCount, not both.');
  if(!Array.isArray(input.roles)||input.roles.length!==rows.length||!dense(input.roles)||input.roles.some(r=>r!=='training'&&r!=='holdout'))throw Error('Each row must be marked training or holdout.');
  roles=[...input.roles];trainCount=roles.filter(r=>r==='training').length;
 }else{
  trainCount=input.trainCount;if(!Number.isInteger(trainCount)||trainCount<2||trainCount>=rows.length)throw Error('Supply a training row count of at least 2 and reserve at least one held-out row.');
  roles=rows.map((_,i)=>i<trainCount?'training':'holdout');
 }
 if(trainCount<2||trainCount>=rows.length)throw Error('At least two training rows and one holdout row are required.');
 const maxTerms=input.maxTerms??Math.min(3,terms.length);
 if(!Number.isInteger(maxTerms)||maxTerms<1||maxTerms>Math.min(L.maxTerms,terms.length))throw Error('Choose a subset size of 1–4, no larger than the supplied library.');
 return {variables,terms,rows,roles,maxTerms};
}
function subsets(n,max){const out=[];function visit(a,start,k){if(!k){out.push(a);return}for(let i=start;i<=n-k;i++)visit([...a,i],i+1,k-1)}for(let k=1;k<=max;k++)visit([],0,k);return out;}
function metric(rows){if(!rows.length||rows.some(r=>r.residual===null))return null;const r=rows.map(x=>Math.abs(x.residual)),maxAbs=Math.max(...r),s=maxAbs||1,u=r.map(x=>x/s);return {n:r.length,rmse:s*Math.sqrt(dot(u,u)/r.length),mae:s*sum(u)/r.length,maxAbs};}
// Column-equilibrated, column-pivoted Householder QR. Never solve through rank loss.
function qr(A,b){
 const n=A.length,p=A[0].length,scales=Array.from({length:p},(_,j)=>Math.max(...A.map(r=>Math.abs(r[j]))));
 const perm=Array.from({length:p},(_,j)=>j),R=A.map(r=>r.map((v,j)=>scales[j]?v/scales[j]:0)),z=[...b];let rank=0;
 const threshold=1e-12*Math.max(1,...Array.from({length:p},(_,j)=>norm(R.map(r=>r[j]))));
 for(let j=0;j<Math.min(n,p);j++){
  let k=j,h=-1;for(let c=j;c<p;c++){const s=norm(R.slice(j).map(r=>r[c]));if(s>h){k=c;h=s}}
  if(!(h>threshold))break;
  if(k!==j){for(const r of R)[r[j],r[k]]=[r[k],r[j]];[perm[j],perm[k]]=[perm[k],perm[j]];}
  const v=R.slice(j).map(r=>r[j]);v[0]+=(v[0]>=0?1:-1)*h;const vn=norm(v);for(let i=0;i<v.length;i++)v[i]/=vn;
  for(let c=j;c<p;c++){const t=2*dot(v,R.slice(j).map(r=>r[c]));for(let i=j;i<n;i++)R[i][c]-=t*v[i-j];}
  const t=2*dot(v,z.slice(j));for(let i=j;i<n;i++)z[i]-=t*v[i-j];
  for(let i=j+1;i<n;i++)R[i][j]=0;rank++;
 }
 if(rank<p)return {rank,condition:null,reason:n<p?'Insufficient training rows or unresolved rank.':'Training design rank deficient or numerically unresolved.'};
 function solve(rhs){const w=Array(p).fill(0);for(let i=p-1;i>=0;i--)w[i]=(rhs[i]-dot(R[i].slice(i+1,p),w.slice(i+1)))/R[i][i];return w;}
 const inv=Array.from({length:p},(_,j)=>solve(Array.from({length:p},(_,i)=>+(i===j))));
 const condition=Math.max(...R.slice(0,p).map(r=>sum(r.map(Math.abs))))*Math.max(...Array.from({length:p},(_,i)=>sum(inv.map(w=>Math.abs(w[i])))));
 if(!Number.isFinite(condition)||condition>L.condition)return {rank,condition:Number.isFinite(condition)?condition:null,reason:'Scaled QR condition indicator exceeds 10^7; coefficients withheld.'};
 const w=solve(z),weights=Array(p);perm.forEach((index,i)=>weights[index]=w[i]);return {rank,condition,weights,scales};
}
export function reconstructEquations(input){
 const spec=validateReconstruction(input),{rows,variables,terms,roles,maxTerms}=spec;
 const train=rows.flatMap((_,i)=>roles[i]==='training'?[i]:[]),target=rows.map(r=>r.at(-1));
 const yScale=Math.max(...train.map(i=>Math.abs(target[i])))||1;
 const evaluated=terms.map(term=>{
  try{
   const e=compile(term);if(e.variables.some(v=>!variables.includes(v)))throw Error('Term uses an unknown predictor variable.');
   return {values:rows.map(r=>{try{const x=e.evaluate(Object.fromEntries(variables.map((v,i)=>[v,r[i]])));return valid(x)?x:null}catch{return null}})};
  }catch(e){return {values:rows.map(()=>null),reason:e.message};}
 });
 const candidates=subsets(terms.length,maxTerms).map(ids=>{
  const metadata={termIndices:ids,terms:ids.map(i=>terms[i])};const items=rows.map((r,i)=>({index:i+1,role:roles[i],target:target[i],predicted:null,residual:null}));
  const unresolved=(reason,rank=null,condition=null)=>({...metadata,status:'unresolved',reason,rank,condition,coefficients:null,training:null,holdout:null,holdoutUnresolved:roles.filter(r=>r==='holdout').length,rows:items});
  const bad=ids.find(i=>train.some(j=>evaluated[i].values[j]===null));if(bad!==undefined)return unresolved('Term '+(bad+1)+': '+(evaluated[bad].reason??'undefined or outside supported range on a training row.'));
  const A=train.map(i=>ids.map(j=>evaluated[j].values[i]));const q=qr(A,train.map(i=>target[i]/yScale));if(q.reason)return unresolved(q.reason,q.rank,q.condition);
  const coefficients=q.weights.map((w,j)=>w/q.scales[j]*yScale);if(coefficients.some((v,j)=>!Number.isFinite(v)||(v===0&&q.weights[j]!==0)))return unresolved('A coefficient is outside representable range.',q.rank,q.condition);
  // Predict with the exported coefficients; preserve direct equation reproducibility.
  const predictions=rows.map((_,i)=>{const a=ids.map(j=>evaluated[j].values[i]);if(a.includes(null))return null;const predicted=dot(a,coefficients);return Number.isFinite(predicted)&&Math.abs(predicted)<=1e100?predicted:null;});
  if(train.some(i=>predictions[i]===null))return unresolved('A training prediction is undefined or outside supported range.',q.rank,q.condition);
  const output=items.map((r,i)=>({...r,predicted:predictions[i],residual:predictions[i]===null?null:target[i]-predictions[i]}));const hold=output.filter(r=>r.role==='holdout');
  return {...metadata,status:'fitted',rank:q.rank,condition:q.condition,coefficients,training:metric(output.filter(r=>r.role==='training')),holdout:metric(hold),holdoutUnresolved:hold.filter(r=>r.predicted===null).length,rows:output};
 });
 return {spec,candidates,limitations:[...limits]};
}
