// Finite-time linear matrix evolution, sampled mode scans and conditional
// periodic-return diagnostics. No claim of a global spectrum or stability proof.
import {compile} from '../parser/expression.mjs?v=92';
import {compilePrecision} from '../parser/precision-enclosure.mjs';
import {decimal,op} from '../parser/arithmetic.mjs';
import {allowPrecisionCancellation} from '../parser/precision-fallback.mjs';
import {analyseModeSpectrum} from '../linear/mode-spectrum.mjs?v=92';

export const MODE_LIMITS=Object.freeze({dimension:8,parameters:12,backgroundNames:8,backgroundRows:4001,steps:1000,modes:128,
 periodMin:1e-12,periodMax:1e6,maxMode:1e6,maxValue:1e100,
 stageEvaluations:1600000,expressionWork:40000000,matrixWork:80000000});
const L=MODE_LIMITS, finite=x=>typeof x==='number'&&Number.isFinite(x);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const dense=x=>Array.isArray(x)&&Array.from({length:x.length},(_,i)=>Object.hasOwn(x,i)).every(Boolean);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const numeric=x=>finite(x)&&Math.abs(x)<=L.maxValue;
const reserved=new Set(['t','k','pi','e','sin','cos','tan','exp','log','sqrt','cbrt','abs','asin','acos','atan','sinh','cosh','tanh','constructor','prototype','toString','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString']);
const named=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(x)&&!reserved.has(x)&&!/^(?:nan|infinity)$/i.test(x);
function fail(message){throw Error(message)}
function only(x,keys,label){if(!record(x)||Object.keys(x).some(k=>!keys.includes(k)))fail('Invalid '+label+' settings.')}
function bounded(x,label){if(!numeric(x))fail(label+' outside supported finite magnitude.');return x}
function background(bg,period,pnames){
 if(bg===undefined||bg===null)return null;
 only(bg,['names','rows'],'background');
 if(!dense(bg.names)||bg.names.length<1||bg.names.length>L.backgroundNames||!bg.names.every(named)||new Set(bg.names).size!==bg.names.length||bg.names.some(n=>pnames.includes(n)))
  fail('Use 1–8 distinct background names not conflicting with parameters or reserved names.');
 if(!dense(bg.rows)||bg.rows.length<2||bg.rows.length>L.backgroundRows)fail('Use 2–4001 background rows.');
 const rows=bg.rows.map((r,i)=>{
  if(!dense(r)||r.length!==bg.names.length+1||!r.every(numeric))fail('Invalid finite background row '+(i+1)+'.');
  if(i&&!(r[0]>bg.rows[i-1][0]))fail('Background times must be strictly increasing.');
  return [...r];
 });
 if(rows[0][0]!==0||rows.at(-1)[0]!==period)fail('Background must cover exactly [0, period], including both endpoints.');
 return {names:[...bg.names],rows};
}
function prepare(input){
 only(input,['matrix','parameters','background','period'],'mode system');
 const n=input.matrix?.length;
 if(!dense(input.matrix)||!int(n,1,L.dimension)||input.matrix.some(r=>!dense(r)||r.length!==n||r.some(e=>typeof e!=='string'||!e.trim()||e.length>512)))
  fail('Enter a square 1–8 matrix of supported expression strings.');
 if(!finite(input.period)||input.period<L.periodMin||input.period>L.periodMax)fail('Period outside supported duration range.');
 const parameters=input.parameters??{};
 if(!record(parameters)||Object.keys(parameters).length>L.parameters||Object.keys(parameters).some(k=>!named(k)||!numeric(parameters[k])))
  fail('Invalid parameter names or finite values (up to 12).');
 const bg=background(input.background,input.period,Object.keys(parameters));
 const scope=new Set(['t','k',...Object.keys(parameters),...(bg?.names??[])]);
 const compiled=input.matrix.map((r,i)=>r.map((src,j)=>{
  let engine;try{engine=allowPrecisionCancellation(compile(src),src)}catch(e){fail('Matrix entry '+(i+1)+','+(j+1)+': '+e.message)}
  const bad=engine.variables.find(k=>!scope.has(k));if(bad!==undefined)fail('Unavailable variable '+bad+' at matrix entry '+(i+1)+','+(j+1)+'.');
  let precise=null;try{precise=compilePrecision(src)}catch{}
  return {engine,precise,source:src,constant:engine.variables.length===0,value:engine.variables.length===0?bounded(engine.evaluate(),'Constant matrix entry'):null};
 }));
 const usesTime=compiled.some(r=>r.some(e=>e.engine.variables.includes('t')));
 const usesBackground=compiled.some(r=>r.some(e=>e.engine.variables.some(k=>bg?.names.includes(k))));
 const evalCost=compiled.reduce((sum,r)=>sum+r.filter(e=>!e.constant).length,0);
 const expressionCost=compiled.reduce((sum,r)=>sum+r.reduce((v,e)=>v+(e.constant?0:e.source.length),0),0);
 return {precisionBudget:{remaining:160000},spec:{matrix:input.matrix.map(r=>[...r]),parameters:{...parameters},...(bg?{background:bg}:{}),period:input.period},
  n,bg,compiled,usesTime,usesBackground,evalCost,expressionCost};
}
function optionsFor(o,scan){
 only(o,scan?['modes','steps','tolerance','unitMargin','periodicityTolerance']:['mode','steps','tolerance','unitMargin','periodicityTolerance'],'mode analysis');
 const {steps=100,tolerance=1e-5,unitMargin=1e-4,periodicityTolerance=Math.max(1e-8,tolerance)}=o;
 if(!int(steps,4,L.steps))fail('Use 4–1000 coarse steps; refinement doubles every integration segment.');
 if(!finite(tolerance)||tolerance<1e-12||tolerance>1e-2)fail('Use refinement tolerance 1e-12–1e-2.');
 if(!finite(unitMargin)||unitMargin<1e-8||unitMargin>0.1)fail('Use unit-circle margin 1e-8–0.1.');
 if(!finite(periodicityTolerance)||periodicityTolerance<1e-12||periodicityTolerance>1e-2)fail('Use periodicity sampling tolerance 1e-12–1e-2.');
 const modes=scan?o.modes:[o.mode??0];
 if(!dense(modes)||!int(modes.length,1,L.modes)||modes.some(k=>!finite(k)||Math.abs(k)>L.maxMode)||new Set(modes).size!==modes.length)
  fail('Use 1–128 distinct finite mode coordinates within ±1,000,000.');
 return {steps,tolerance,unitMargin,periodicityTolerance,modes:[...modes]};
}
function partition(ctx,steps){
 const T=ctx.spec.period;
 const uniform=Array.from({length:steps+1},(_,i)=>i===steps?T:T*(i/steps));
 // Split at every background knot. Narrow table features must not disappear
 // simply because neither uniform RK grid samples their interval.
 const knots=ctx.usesBackground?ctx.bg.rows.map(r=>r[0]):[0,T];
 const required=new Set(knots);
 const all=[...new Set([...uniform,...knots])].sort((a,b)=>a-b);
 const coarse=[];
 const refinable=(a,b)=>{
  const m=a+(b-a)/2,l=a+(m-a)/2,r=m+(b-m)/2;
  return a<l&&l<m&&m<r&&r<b;
 };
 for(const x of all){
  // A uniform gridpoint can round within a few ulps of an exact supplied
  // knot. Drop only that redundant optional gridpoint, never a data knot.
  let keep=true;
  while(coarse.length&&!refinable(coarse.at(-1),x)){
   const a=coarse.at(-1);
   if(!required.has(x)){keep=false;break}
   if(required.has(a))fail('Background knots are too close for a representable refined integration segment.');
   coarse.pop();
  }
  if(keep)coarse.push(x);
 }
 const fine=[coarse[0]];
 for(let i=1;i<coarse.length;i++){
  const a=coarse[i-1],b=coarse[i],m=a+(b-a)/2;
  if(!(a<m&&m<b)||!finite(m))fail('Integration grid contains a nonrepresentable interval midpoint.');
  fine.push(m,b);
 }
 // Fine RK4 also needs a representable midpoint in each refined segment.
 for(let i=1;i<fine.length;i++)if(!(fine[i-1]<fine[i-1]+(fine[i]-fine[i-1])/2&&fine[i-1]+(fine[i]-fine[i-1])/2<fine[i]))
  fail('Refined integration grid contains a nonrepresentable interval midpoint.');
 return {coarse,fine,coarseSteps:coarse.length-1,fineSteps:fine.length-1};
}
function budget(ctx,s,g){
 const n=ctx.n;
 const stages=4*(g.coarseSteps+g.fineSteps)*s.modes.length;
 // 33 deterministic time checks, two evaluations each. Three coefficient
 // evaluations and a range estimate per RK segment fit the four-stage count.
 // Fixed background and
 // entries carry the same conservative accounting even if some are constant.
 const checks=70*s.modes.length;
 if((stages+checks)*Math.max(1,ctx.evalCost)>L.stageEvaluations||(stages+checks)*Math.max(1,ctx.expressionCost)>L.expressionWork||stages*n*n*n>L.matrixWork)
  fail('Mode analysis exceeds the bounded workload; reduce steps, table rows, matrix size, formula length or mode count.');
 return {stageEvaluations:stages,estimatedExpressionWork:(stages+checks)*Math.max(1,ctx.expressionCost),estimatedMatrixWork:stages*n*n*n};
}
function valuesAt(bg,t){
 if(!bg)return {};
 const rows=bg.rows;
 if(t<0||t>rows.at(-1)[0])fail('Background evaluation outside supplied time interval.');
 let l=0,h=rows.length-1;
 while(h-l>1){const m=(l+h)>>1;if(rows[m][0]<=t)l=m;else h=m}
 if(t===rows[h][0])l=h;
 const a=rows[l],b=rows[h],fraction=a===b?0:(t-a[0])/(b[0]-a[0]);
 if(!finite(fraction)||fraction<0||fraction>1)fail('Background interpolation unresolved.');
 return Object.fromEntries(bg.names.map((name,j)=>[name,bounded(a[j+1]+fraction*(b[j+1]-a[j+1]),'Background interpolation')]));
}
function coefficient(ctx,t,k,bgTime=t){
 const bindings={...ctx.spec.parameters,...valuesAt(ctx.bg,bgTime),t,k};
 return ctx.compiled.map((row,i)=>row.map((e,j)=>{
  try{return e.constant?e.value:bounded(e.engine.evaluate(bindings),'Coefficient')}
  catch(err){fail('Matrix entry '+(i+1)+','+(j+1)+' at t='+t+', k='+k+': '+err.message)}
 }));
}
const relative=(a,b)=>Math.abs(a-b)/Math.max(1,Math.abs(a),Math.abs(b));
function periodicity(ctx,s,k){
 const T=ctx.spec.period, tol=s.periodicityTolerance,bg=ctx.bg;
 const bgMismatch=bg?Math.max(...bg.names.map((_,i)=>relative(bg.rows[0][i+1],bg.rows.at(-1)[i+1]))):0;
 if(bgMismatch>tol)return {status:'sampled-inconsistent',reason:'Background endpoints disagree; no periodic extension or Floquet interpretation.',checks:0,maxMismatch:bgMismatch,backgroundEndpointMismatch:bgMismatch,tolerance:tol};
 if(!ctx.usesTime&&!ctx.usesBackground)return {status:'time-independent',reason:'Matrix coefficients do not depend on time or sampled background.',checks:0,maxMismatch:0,backgroundEndpointMismatch:bgMismatch,tolerance:tol};
 let maxMismatch=0,checks=0;
 try{
  // Finite checks only. Both endpoints and 31 interior samples, offset from a
  // uniform phase grid to lower accidental alignment with oscillatory forcing.
  const times=[0,...Array.from({length:31},(_,i)=>T*(i+.3819660112501051)/31),T];
  for(const t of times){
   const A=coefficient(ctx,t,k,t),B=coefficient(ctx,t+T,k,t);
   for(let i=0;i<ctx.n;i++)for(let j=0;j<ctx.n;j++)maxMismatch=Math.max(maxMismatch,relative(A[i][j],B[i][j]));
   checks++;
  }
  const first=coefficient(ctx,0,k,0),last=coefficient(ctx,T,k,T);
  for(let i=0;i<ctx.n;i++)for(let j=0;j<ctx.n;j++)maxMismatch=Math.max(maxMismatch,relative(first[i][j],last[i][j]));
  const pass=maxMismatch<=tol;
  return {status:pass?'sampled-consistent':'sampled-inconsistent',reason:pass?'Endpoint and sampled time shifts agree; repeating the coefficients/background remains an assumption.':'Coefficient endpoint or sampled time shifts disagree; periodic interpretation withheld.',checks,maxMismatch,backgroundEndpointMismatch:bgMismatch,tolerance:tol};
 }catch(e){return {status:'sampled-unresolved',reason:'Time-shift check withheld: '+e.message,checks,maxMismatch,backgroundEndpointMismatch:bgMismatch,tolerance:tol}}
}
const identity=n=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1:0));
function product(A,Y){
 return A.map((r,i)=>Y[0].map((_,j)=>{
  let sum=0,c=0;
  for(let k=0;k<r.length;k++){const v=r[k]*Y[k][j],q=sum+v;c+=Math.abs(sum)>=Math.abs(v)?(sum-q)+v:(v-q)+sum;sum=q}
  return bounded(sum+c,'Matrix derivative');
 }));
}
function combine(Y,K,h){return Y.map((r,i)=>r.map((v,j)=>bounded(v+h*K[i][j],'RK4 stage')))}
// Exact decimal-rational affine interpolation for a segment lying between
// table knots. This encloses the *prescribed interpolant*, not the unknown
// trajectory that produced the table.
const rational=x=>decimal(String(x));
const lerp=(a,b,t)=>op('+',a,op('*',t,op('-',b,a)));
function affineBindings(ctx,k,a,b){
 const result={t:[rational(a),rational(b)],k:[rational(k),rational(k)]};
 for(const [name,v] of Object.entries(ctx.spec.parameters))result[name]=[rational(v),rational(v)];
 if(ctx.usesBackground){
  const rows=ctx.bg.rows;let l=0,h=rows.length-1;
  while(h-l>1){const m=(l+h)>>1;if(rows[m][0]<=a)l=m;else h=m}
  const lo=rows[l],hi=rows[h];
  if(a<lo[0]||b>hi[0])fail('Certified affine screen requires one background knot interval.');
  const d=op('-',rational(hi[0]),rational(lo[0])),ratio=t=>op('/',op('-',rational(t),rational(lo[0])),d);
  const fa=ratio(a),fb=ratio(b);
  for(let j=0;j<ctx.bg.names.length;j++){const x=rational(lo[j+1]),y=rational(hi[j+1]);result[ctx.bg.names[j]]=[lerp(x,y,fa),lerp(x,y,fb)];}
 }
 return result;
}
function certifiedPathRange(ctx,e,path,smin,smax,diagnostic){
 const v=Object.fromEntries(e.precise.variables.map(n=>[n,path[n]]));
 function enclose(v,depth){
  if(ctx.precisionBudget.remaining<=0)fail('Certified affine screen work limit.');
  ctx.precisionBudget.remaining--;
  let r,error;try{r=e.precise.line(v,96);if(!finite(r.lower)||!finite(r.upper))fail('Finite affine range unresolved.')}catch(e){error=e}
  const width=r?Math.max(1,Math.abs(r.lower),Math.abs(r.upper),Math.abs(smin),Math.abs(smax)):null;
  const excess=r?Math.max(0,smin-r.lower,r.upper-smax):null;
  // An uncertain parent domain may be dependency overestimation. A failed
  // child never disappears: both children must successfully enclose their
  // entire paths. Bisection does not change the RK samples or acceptance limits.
  if(depth<2&&(error||excess>1e-6*width&&r.linearDeviation.upper>1e-6*width)){
   const l={},h={};
   for(const [name,[a,b]] of Object.entries(v)){const m=op('/',op('+',a,b),[2n,1n]);l[name]=[a,m];h[name]=[m,b]}
   const p=enclose(l,depth+1),q=enclose(h,depth+1);diagnostic.precisionSubdivisions++;
   return {lower:Math.min(p.lower,q.lower),upper:Math.max(p.upper,q.upper)};
  }if(error)throw error;return r;
 }
 return enclose(v,0);
}
function screenSegment(ctx,k,a,b,A,B,C,diagnostic){
 const va=valuesAt(ctx.bg,a),vb=valuesAt(ctx.bg,b),box={t:[a,b],k:[k,k]};
 for(const [key,v] of Object.entries(ctx.spec.parameters))box[key]=[v,v];
 for(const key of Object.keys(va))box[key]=[Math.min(va[key],vb[key]),Math.max(va[key],vb[key])];
 let segmentUnseen=0,segmentVariation=0,legacySegmentUnseen=0,path=null;
 for(let i=0;i<ctx.n;i++){
  let rowUnseen=0,rowVariation=0,legacyRowUnseen=0;
  for(let j=0;j<ctx.n;j++){
   const e=ctx.compiled[i][j];
   if(e.constant)continue;
   const legacy=e.engine.rangeEstimate(box),smin=Math.min(A[i][j],B[i][j],C[i][j]),smax=Math.max(A[i][j],B[i][j],C[i][j]);
   let range=legacy;
   const legacyGap=legacy.ok?Math.max(0,smin-legacy.lower,legacy.upper-smax):Infinity;
   const scale=Math.max(1,Math.abs(smin),Math.abs(smax));
   if(e.precise&&legacyGap>1e-11*scale){
    try{
     path??=affineBindings(ctx,k,a,b);
     const r=certifiedPathRange(ctx,e,path,smin,smax,diagnostic);
     range={ok:true,lower:r.lower,upper:r.upper,certifiedAffine:true};diagnostic.precisionRangeChecks++;
    }catch(err){diagnostic.precisionRangeFallbacks++;range=legacy;}
   }
   if(!range.ok)fail('Coefficient domain screen unresolved at matrix entry '+(i+1)+','+(j+1)+': '+range.reason);
   const lo=range.lower,hi=range.upper;
   // Retain legacy evidence, even when a tighter dependent-path enclosure
   // is available. A failed legacy domain screen is recorded separately.
   if(legacy.ok)legacyRowUnseen+=legacyGap;else diagnostic.legacyUnresolvedChecks++;
   if(!finite(lo)||!finite(hi)||lo>hi)fail('Coefficient range unresolved.');
   // This is a resolution heuristic: if box ranges extend far beyond the
   // sampled RK stage values, agreement of two time grids is insufficient.
   const gap=Math.max(0,smin-lo,hi-smax);
   const disagreement=Math.max(0,lo-smin,smax-hi);
   if(disagreement>1e-8*Math.max(1,Math.abs(lo),Math.abs(hi),Math.abs(smin),Math.abs(smax)))
    fail('Coefficient range estimate disagrees with evaluated stage values.');
   rowUnseen+=gap;rowVariation+=hi-lo;
   if(range.exactRational)diagnostic.exactRationalRangeChecks++;else if(!range.certifiedAffine)diagnostic.heuristicRangeChecks++;
  }
  segmentUnseen=Math.max(segmentUnseen,rowUnseen);segmentVariation=Math.max(segmentVariation,rowVariation);legacySegmentUnseen=Math.max(legacySegmentUnseen,legacyRowUnseen);
 }
 const h=b-a,unseen=h*segmentUnseen,variation=h*segmentVariation;
 if(!finite(unseen)||!finite(variation))fail('Coefficient variation outside numerical resolution.');
 diagnostic.maxUnseenContribution=Math.max(diagnostic.maxUnseenContribution,unseen);
 diagnostic.sumUnseenContribution+=unseen;diagnostic.legacySumUnseenContribution+=h*legacySegmentUnseen;
 diagnostic.maxRangeContribution=Math.max(diagnostic.maxRangeContribution,variation);
 diagnostic.checkedSegments++;
}
function integrate(ctx,k,times,diagnostic){
 let Y=identity(ctx.n);let A=coefficient(ctx,times[0],k);
 for(let i=1;i<times.length;i++){
  const a=times[i-1],b=times[i],h=b-a,m=a+h/2;
  try{
   const B=coefficient(ctx,m,k),C=coefficient(ctx,b,k);
   screenSegment(ctx,k,a,b,A,B,C,diagnostic);
   const k1=product(A,Y),k2=product(B,combine(Y,k1,h/2)),k3=product(B,combine(Y,k2,h/2)),k4=product(C,combine(Y,k3,h));
   Y=Y.map((r,i)=>r.map((v,j)=>bounded(v+h*(k1[i][j]/6+k2[i][j]/3+k3[i][j]/3+k4[i][j]/6),'Integrated matrix')));
   A=C;
  }catch(e){fail('RK4 segment '+i+' ['+a+', '+b+']: '+e.message)}
 }
 return Y;
}
function analysePrepared(ctx,s,g,k){
 ctx.precisionBudget.remaining=Math.floor(160000/s.modes.length);
 const out={mode:k,period:ctx.spec.period,status:'failed',reason:null,coarseMatrix:null,fineMatrix:null,coarseSteps:g.coarseSteps,fineSteps:g.fineSteps,
  refinementDifference:null,relativeRefinementDifference:null,uncertainty:null,coefficientResolution:null,periodicity:null,spectrum:null,spectralRadius:null,growth:null,classification:'inconclusive',
  columnAmplifications:null,maxColumnAmplification:null,leadingModes:[],participationNote:'Resolved simple leading right-eigenvectors only. Normalized squared coordinate magnitudes are basis- and unit-dependent, not physical participation factors or energy transfer.',amplificationNote:'Euclidean magnitudes of terminal coordinate-basis columns, dependent on chosen coordinates and units. They do not establish energy transfer; that requires a defined energy or quadratic form.'};
 try{
  out.periodicity=periodicity(ctx,s,k);
  const empty=()=>({checkedSegments:0,exactRationalRangeChecks:0,heuristicRangeChecks:0,precisionRangeChecks:0,precisionRangeFallbacks:0,precisionSubdivisions:0,legacySumUnseenContribution:0,legacyUnresolvedChecks:0,maxUnseenContribution:0,sumUnseenContribution:0,maxRangeContribution:0});
  const limits={maxUnseenContribution:Math.max(32*s.tolerance,s.unitMargin/4,1e-8),sumUnseenContribution:Math.max(100*s.tolerance,2*s.unitMargin,1e-4),maxRangeContribution:.25};
  const cr=empty(),fr=empty();
  out.coefficientResolution={backgroundScope:ctx.usesBackground?'Prescribed piecewise-linear table only; error relative to generating trajectory is unquantified.':'No sampled background used.',status:'unresolved',coarse:cr,fine:fr,limits,note:'Dimensionless step-width times coefficient range gaps, aggregated by absolute row sums. Supported affine-path ranges use outward intervals and bounded adaptive bisection; other ranges retain legacy screening. Aggregation remains a heuristic, not certified integration or background interpolation error.'};
  const coarse=out.coarseMatrix=integrate(ctx,k,g.coarse,cr),fine=out.fineMatrix=integrate(ctx,k,g.fine,fr);
  let d=0,rel=0;
  const uncertainty=fine.map((r,i)=>r.map((x,j)=>{
   const c=coarse[i][j],error=Math.abs(x-c);d=Math.max(d,error);rel=Math.max(rel,relative(x,c));
   // Heuristic sensitivity, not a rigorous numerical integration error bound.
   return 4*error+64*Number.EPSILON*Math.max(1,Math.abs(x),Math.abs(c));
  }));
  // A nonzero unseen-range diagnostic can matter near the unit-circle
  // decision even when it is below the hard resolution threshold. Carry a
  // scale-sensitive heuristic allowance into the spectral sensitivity check.
  const matrixScale=Math.max(1,...fine.map(r=>r.reduce((v,x)=>v+Math.abs(x),0)));
  const rangeAllowance=Math.max(cr.sumUnseenContribution,fr.sumUnseenContribution)*matrixScale;
  out.coefficientResolution.spectralSensitivityAllowance=finite(rangeAllowance)?rangeAllowance:null;
  if(finite(rangeAllowance))for(const row of uncertainty)for(let j=0;j<row.length;j++)row[j]+=rangeAllowance;
  out.refinementDifference=d;out.relativeRefinementDifference=rel;out.uncertainty=uncertainty;
  out.columnAmplifications=fine[0].map((_,j)=>Math.hypot(...fine.map(r=>r[j])));
  out.maxColumnAmplification=Math.max(...out.columnAmplifications);
  const excessive=!finite(rangeAllowance)||[cr,fr].some(v=>Object.keys(limits).some(key=>!finite(v[key])||v[key]>limits[key]));
  out.coefficientResolution.status=excessive?'withheld':'sampled-resolved';
  if(excessive){out.status='withheld';out.reason='Coefficient range variation may be missed between sampled RK stages; increase resolution or inspect coefficient scales. Periodic spectrum withheld.';return out}
  if(!finite(rel)||rel>s.tolerance){out.status='withheld';out.reason='Coarse/fine fundamental matrices disagree beyond refinement tolerance; spectrum withheld.';return out}
  const spectrum=analyseModeSpectrum(fine,{uncertainty,unitMargin:s.unitMargin});
  out.spectrum=spectrum;
  if(Array.isArray(spectrum.leadingModes))out.leadingModes=spectrum.leadingModes;
  if(spectrum.status!=='resolved'||!finite(spectrum.spectralRadius)||spectrum.spectralRadius<=0){out.status='withheld';out.reason=spectrum.reason||'Terminal matrix spectrum unresolved.';return out}
  out.spectralRadius=spectrum.spectralRadius;
  if(!['time-independent','sampled-consistent'].includes(out.periodicity.status)){
   out.status='inconclusive';out.reason='Finite-time terminal matrix spectrum only; periodic growth and unit-circle interpretation withheld.';return out;
  }
  const growth=Math.log(spectrum.spectralRadius)/ctx.spec.period;
  if(!finite(growth)){out.status='withheld';out.reason='Log spectral radius per period outside numerical range.';return out}
  out.growth=growth;out.classification=spectrum.classification;out.status='resolved';
  out.reason=spectrum.reason||'Numerical periodic-return spectrum, not a nonlinear or continuum stability proof.';
  return out;
 }catch(e){out.reason=String(e?.message||e);return out}
}
// Validation performs no integration; suitable for a portable settings restore.
export function validateModeSpec(input){return prepare(input).spec}
export function validateModeScan(input,options={}){
 const ctx=prepare(input),settings=optionsFor(options,true),g=partition(ctx,settings.steps);
 return {spec:ctx.spec,settings,coarseSteps:g.coarseSteps,fineSteps:g.fineSteps,work:budget(ctx,settings,g)};
}
export function analyseMode(input,options={}){
 const ctx=prepare(input),s=optionsFor(options,false),g=partition(ctx,s.steps),work=budget(ctx,s,g);
 return {...analysePrepared(ctx,s,g,s.modes[0]),settings:{steps:s.steps,tolerance:s.tolerance,unitMargin:s.unitMargin,periodicityTolerance:s.periodicityTolerance},work};
}
export function scanModes(input,options={}){
 const ctx=prepare(input),s=optionsFor(options,true),g=partition(ctx,s.steps),work=budget(ctx,s,g);
 const results=s.modes.map(k=>analysePrepared(ctx,s,g,k));
 const summary={resolved:0,inconclusive:0,withheld:0,failed:0,inside:0,outside:0,nearUnit:0,classificationInconclusive:0};
 for(const r of results){summary[r.status]++;const key=r.classification==='near-unit'?'nearUnit':r.classification==='inconclusive'?'classificationInconclusive':r.classification;if(Object.hasOwn(summary,key))summary[key]++}
 const eligible=results.filter(r=>r.status==='resolved'&&finite(r.growth));
 const peak=eligible.length?eligible.reduce((a,b)=>b.growth>a.growth?b:a):null;
 return {spec:ctx.spec,settings:s,results,summary,peak:peak?{mode:peak.mode,growth:peak.growth,spectralRadius:peak.spectralRadius,classification:peak.classification}:null,work,
  note:'Only the supplied mode coordinates were tested. Finite sampling and numerical refinement do not establish complete mode-band coverage or physical/nonlinear stability. Modal amplitudes alone are not energy transfer; a specified energy or quadratic form is required.'};
}

// Separate a change of the supplied background table from a change of the
// RK4 step grid. Both runs retain their own refinement and range screens.
// Agreement is a numerical comparison, not a bound on the unknown generator.
export function validateBackgroundComparison(input,options={}){
 only(input,['matrix','parameters','period','background','comparisonBackground'],'background comparison');
 if(!input.background||!input.comparisonBackground)fail('Supply both original and comparison background tables.');
 const {comparisonBackground,...base}=input;
 const original=validateModeScan(base,options),refined=validateModeScan({...base,background:comparisonBackground},options);
 if(JSON.stringify(original.spec.background.names)!==JSON.stringify(refined.spec.background.names))fail('Both background tables must have the same named columns in the same order.');
 if(refined.spec.background.rows.length<=original.spec.background.rows.length)fail('Comparison background must contain more supplied rows than the original.');
 return {spec:{...original.spec,comparisonBackground:refined.spec.background},settings:original.settings,originalWork:original.work,comparisonWork:refined.work};
}
export function compareModeBackgrounds(input,options={}){
 const validation=validateBackgroundComparison(input,options),{comparisonBackground,...base}=validation.spec;
 const original=scanModes(base,options),refined=scanModes({...base,background:comparisonBackground},options),tol=validation.settings.tolerance;
 // Report exact matching knots and changes in shared data, without silently
 // assuming a denser table was derived from the same underlying solution.
 const rows=new Map(comparisonBackground.rows.map(r=>[r[0],r]));
 let matching=0,sharedMismatch=0;
 for(const row of base.background.rows){const r=rows.get(row[0]);if(r){matching++;for(let j=1;j<row.length;j++)sharedMismatch=Math.max(sharedMismatch,relative(row[j],r[j]));}}
 const results=refined.results.map((r,i)=>{
  const p=original.results[i];let mapDifference=null,absoluteDifference=null;
  if(p.fineMatrix&&r.fineMatrix){mapDifference=0;absoluteDifference=0;for(let j=0;j<r.fineMatrix.length;j++)for(let k=0;k<r.fineMatrix.length;k++){
   mapDifference=Math.max(mapDifference,relative(p.fineMatrix[j][k],r.fineMatrix[j][k]));absoluteDifference=Math.max(absoluteDifference,Math.abs(p.fineMatrix[j][k]-r.fineMatrix[j][k]));}}
  const growthDifference=finite(p.growth)&&finite(r.growth)?Math.abs(p.growth-r.growth):null;
  const both=p.status==='resolved'&&r.status==='resolved';
  const agree=both&&mapDifference!==null&&mapDifference<=tol&&p.classification===r.classification&&finite(growthDifference)&&relative(p.growth,r.growth)<=tol;
  const comparison={status:agree?'numerically-consistent':'withheld',originalStatus:p.status,comparisonStatus:r.status,originalClassification:p.classification,comparisonClassification:r.classification,
   originalGrowth:p.growth,comparisonGrowth:r.growth,originalStepRefinement:p.relativeRefinementDifference,comparisonStepRefinement:r.relativeRefinementDifference,
   betweenTableRelativeMatrixDifference:mapDifference,betweenTableAbsoluteMatrixDifference:absoluteDifference,betweenTableAbsoluteGrowthDifference:growthDifference,tolerance:tol,
   reason:agree?'Both individual screens and the between-table numerical comparison agree; no certified error to the underlying trajectory.':'Table replacement or individual calculation is unresolved at the stated tolerance; joint spectral interpretation withheld.'};
  // Keep individual matrices and raw diagnostics, but do not display the
  // finer table's spectrum as a jointly supported classification on failure.
  return agree?{...r,backgroundComparison:comparison}:{...r,status:'withheld',classification:'inconclusive',spectralRadius:null,growth:null,leadingModes:[],reason:comparison.reason,backgroundComparison:comparison};
 });
 const summary={resolved:0,inconclusive:0,withheld:0,failed:0,inside:0,outside:0,nearUnit:0,classificationInconclusive:0};
 for(const r of results){summary[r.status]++;const key=r.classification==='near-unit'?'nearUnit':r.classification==='inconclusive'?'classificationInconclusive':r.classification;if(Object.hasOwn(summary,key))summary[key]++}
 const eligible=results.filter(r=>r.status==='resolved'&&finite(r.growth)),peak=eligible.length?eligible.reduce((a,b)=>b.growth>a.growth?b:a):null;
 return {spec:validation.spec,settings:validation.settings,results,summary,peak:peak?{mode:peak.mode,growth:peak.growth,spectralRadius:peak.spectralRadius,classification:peak.classification}:null,work:{original:original.work,comparison:refined.work},
  backgroundComparison:{originalRows:base.background.rows.length,comparisonRows:comparisonBackground.rows.length,exactMatchingKnots:matching,allOriginalKnotsPresent:matching===base.background.rows.length,sharedKnotRelativeMismatch:sharedMismatch,originalResults:original.results,comparisonResults:refined.results,
    note:'Two independently supplied piecewise-linear paths; no proof they approximate a common generator, no interpolation-error certificate. Between-table discrepancy is separate from each within-table refinement discrepancy.'},note:refined.note};
}
