// Numerical variational integration and explicitly supplied rotation-corrected
// return maps. No claim of exact periodicity, equivariance or nonlinear stability.
import {analyseModeSpectrum} from '../linear/mode-spectrum.mjs?v=92';
export const VARIATIONAL_LIMITS=Object.freeze({browserDimension:24,headlessDimension:160,browserWork:30000000,headlessWork:1200000000,browserSteps:1000,headlessSteps:3000});
const finite=Number.isFinite;
const norm=v=>{let m=0;for(const x of v)m=Math.max(m,Math.abs(x));return m};
const diff=(a,b)=>{let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m};
const asRows=(v,n)=>Array.from({length:n},(_,i)=>Array.from(v.slice(i*n,(i+1)*n)));
function assertVector(v,n,label){if(!Array.isArray(v)||v.length!==n||Array.from(v).some(x=>!finite(x)))throw Error(label+' must contain '+n+' finite entries.');return v.slice()}
function validOptions(system,options){
 if(!system||typeof system.rhs!=='function'||typeof system.linearisation!=='function'||!Array.isArray(system.initial))throw Error('Use a prepared system with a supported analytic linearisation.');
 const n=system.initial.length,headless=system.profile==='headless',limit=headless?VARIATIONAL_LIMITS.headlessDimension:VARIATIONAL_LIMITS.browserDimension;
 if(n<1||n>limit)throw Error('Variational dimension exceeds the '+limit+' component limit for this profile.');
 const keys=['period','steps','initial','weights','parameters','rotations','closureTolerance','mapTolerance','unitMargin','neutralVectors'];
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!keys.includes(k)))throw Error('Unsupported variational settings.');
 const period=options.period,steps=options.steps??100,closureTolerance=options.closureTolerance??1e-6,mapTolerance=options.mapTolerance??1e-5,unitMargin=options.unitMargin??1e-4;
 if(!finite(period)||period<1e-12||period>1e6||!Number.isSafeInteger(steps)||steps<4||steps>(headless?VARIATIONAL_LIMITS.headlessSteps:VARIATIONAL_LIMITS.browserSteps))throw Error('Use a finite positive period and supported integer step count.');
 for(const [value,name] of [[closureTolerance,'Closure tolerance'],[mapTolerance,'Map tolerance'],[unitMargin,'Unit margin']])if(!finite(value)||value<1e-12||value>1e-2)throw Error(name+' must be in [1e-12, 1e-2].');
 const initial=assertVector(options.initial??system.initial,n,'Initial state'),used=new Set();
 const rotations=options.rotations??[];if(!Array.isArray(rotations)||rotations.length>Math.floor(n/2))throw Error('Use a list of disjoint rotation planes.');
 for(const r of rotations){if(!Array.isArray(r)||r.length!==3||!Number.isSafeInteger(r[0])||!Number.isSafeInteger(r[1])||r[0]<0||r[0]>=n||r[1]<0||r[1]>=n||r[0]===r[1]||used.has(r[0])||used.has(r[1])||!finite(r[2])||Math.abs(r[2])>1e6)throw Error('Rotation rows require distinct unused component indices and a finite angle.');used.add(r[0]);used.add(r[1]);}
 if(rotations.length&&system.autonomous!==true)throw Error('Relative rotations are supported here only for autonomous systems; other relative forcing requires a separate model-specific formulation.');
 const neutralVectors=options.neutralVectors??[];if(!Array.isArray(neutralVectors)||neutralVectors.length>n)throw Error('Invalid supplied neutral vectors.');
 const neutral=Array.from(neutralVectors,v=>assertVector(v,n,'Neutral direction'));
 const overrides={};for(const k of ['weights','parameters'])if(options[k]!==undefined)overrides[k]=options[k];
 const spec=system.spec??{},cost=(m,n)=>Object.values(m??{}).reduce((a,v)=>a+(typeof v==='string'?v.length:0),0)*n;
 const expressionCost=cost(spec.nodeRates,spec.nodes?.length??0)+cost(spec.edgeRates,spec.edges?.length??0)+cost(spec.fluxes,spec.edges?.length??0)+cost(spec.endpointRates?.source,spec.edges?.length??0)+cost(spec.endpointRates?.target,spec.edges?.length??0);
 if(expressionCost*steps*12>(headless?200000000:12000000))throw Error('Variational expression workload exceeds profile budget.');
 return {n,period,steps,initial,rotations:rotations.map(r=>r.slice()),neutral,overrides,closureTolerance,mapTolerance,unitMargin,workLimit:headless?VARIATIONAL_LIMITS.headlessWork:VARIATIONAL_LIMITS.browserWork};
}
function rotateVec(v,rs){const out=Array.from(v);for(const [i,j,a] of rs){const c=Math.cos(a),s=Math.sin(a),x=out[i],y=out[j];out[i]=c*x-s*y;out[j]=s*x+c*y;}return out}
function rotateMap(v,n,rs){const out=Float64Array.from(v);for(const [i,j,a] of rs){const c=Math.cos(a),s=Math.sin(a);for(let k=0;k<n;k++){const x=out[i*n+k],y=out[j*n+k];out[i*n+k]=c*x-s*y;out[j*n+k]=s*x+c*y;}}return out}
function assertFinite(v,label){for(const x of v)if(!finite(x)||Math.abs(x)>1e100)throw Error(label+' outside finite range.');return v}
function addScaled(v,k,h){const z=new Float64Array(v.length);for(let i=0;i<v.length;i++){const d=h*k[i];if(k[i]!==0&&h!==0&&d===0)throw Error('Unrepresentable nonzero stage increment.');z[i]=v[i]+d;}return assertFinite(z,'Variational integration stage')}
function finish(v,a,b,c,d,h){const z=new Float64Array(v.length);for(let i=0;i<v.length;i++){const slope=a[i]+2*b[i]+2*c[i]+d[i],delta=h*slope/6;if(slope!==0&&delta===0)throw Error('Unrepresentable nonzero weighted increment.');z[i]=v[i]+delta;}return assertFinite(z,'Variational return state')}
function linearRows(system,t,y,settings){
 const lin=system.linearisation(t,Array.from(y),settings.overrides);
 if(!lin?.ok)throw Error('Analytic linearisation withheld: '+(lin?.reason??'unresolved'));
 const rows=lin.rows??(lin.matrix?lin.matrix.map(r=>r.flatMap((v,j)=>v===0?[]:[[j,v]])):null);
 if(!Array.isArray(rows)||rows.length!==settings.n)throw Error('Linearisation did not return sparse rows.');
 for(const row of rows)if(!Array.isArray(row)||row.some(e=>!Array.isArray(e)||e.length!==2||!Number.isSafeInteger(e[0])||e[0]<0||e[0]>=settings.n||!finite(e[1])))throw Error('Invalid linearisation row.');
 return rows;
}
function rhs(system,t,y,F,s,budget){
 const n=s.n;const fy=assertVector(system.rhs(t,Array.from(y),s.overrides),n,'Right-hand side');
 const rows=linearRows(system,t,y,s),nnz=rows.reduce((v,r)=>v+r.length,0);
 budget.used+=nnz*n+10*n*n+n;
 if(budget.used>s.workLimit)throw Error('Variational workload exceeds profile budget. Reduce dimension, resolution or graph density.');
 const out=new Float64Array(n*n);
 // Accumulate sparse matrix-row × dense fundamental-matrix products.
 // Ordinary binary64 arithmetic; compensated row sums reduce cancellation.
 for(let i=0;i<n;i++){
   const row=rows[i];
   for(let col=0;col<n;col++){
     let sum=0,c=0;
     for(const [j,v] of row){const p=v*F[j*n+col],s2=sum+p;if(Math.abs(sum)>=Math.abs(p))c+=(sum-s2)+p;else c+=(p-s2)+sum;sum=s2}
     out[i*n+col]=sum+c;
   }
 }
 return [Float64Array.from(fy),assertFinite(out,'Variational derivative')];
}
function integrateMap(system,s,N,budget,samples){
 let y=Float64Array.from(s.initial),F=new Float64Array(s.n*s.n);for(let i=0;i<s.n;i++)F[i*s.n+i]=1;
 const T=s.period,h=T/N,states=[{t:0,state:Array.from(y)}],stepEvery=Math.max(1,Math.floor(s.steps/samples))*(N/s.steps);
 for(let i=0;i<N;i++){
   const t=T*i/N,tm=t+h/2,te=T*(i+1)/N;
   const a=rhs(system,t,y,F,s,budget);
   const b=rhs(system,tm,addScaled(y,a[0],h/2),addScaled(F,a[1],h/2),s,budget);
   const c=rhs(system,tm,addScaled(y,b[0],h/2),addScaled(F,b[1],h/2),s,budget);
   const d=rhs(system,te,addScaled(y,c[0],h),addScaled(F,c[1],h),s,budget);
   y=finish(y,a[0],b[0],c[0],d[0],h);F=finish(F,a[1],b[1],c[1],d[1],h);
   if((i+1)%stepEvery===0||i===N-1)states.push({t:te,state:Array.from(y)});
 }
 return {final:Array.from(y),map:F,states};
}
function rightRotateMap(v,n,rs){const out=Float64Array.from(v);for(const [i,j,a] of rs){const c=Math.cos(a),s=Math.sin(a);for(let k=0;k<n;k++){const x=out[k*n+i],y=out[k*n+j];out[k*n+i]=c*x+s*y;out[k*n+j]=-s*x+c*y;}}return out}
function denseRows(rows,n){const out=new Float64Array(n*n);rows.forEach((row,i)=>row.forEach(([j,v])=>{out[i*n+j]+=v}));return out}
function matrixInfNorm(A,n,B=null){let m=0;for(let i=0;i<n;i++){let row=0;for(let j=0;j<n;j++)row+=Math.abs(A[i*n+j]-(B?B[i*n+j]:0));m=Math.max(m,row)}return m}
function symmetryProbe(system,s,states,budget){
 let maxMismatch=0,maxJacobianMismatch=0,checks=0,jacobianChecks=0;
 for(const p of states){
   const shifted=s.rotations.length?p.t:p.t+s.period;
   const candidates=[p.state,p.state.map((x,i)=>x+1e-4*Math.max(1,Math.abs(x))*(i%2?1:-1)),p.state.map((x,i)=>x-1e-4*Math.max(1,Math.abs(x))*(i%2?1:-1))];
   for(const y of candidates){
     const f=assertVector(system.rhs(p.t,y,s.overrides),s.n,'System rate'),g=s.rotations.length?assertVector(system.rhs(shifted,rotateVec(y,s.rotations),s.overrides),s.n,'Transformed system rate'):assertVector(system.rhs(shifted,y,s.overrides),s.n,'Shifted system rate');
     const expected=s.rotations.length?rotateVec(f,s.rotations):f;maxMismatch=Math.max(maxMismatch,diff(expected,g)/Math.max(1/s.period,norm(y)/s.period,norm(expected),norm(g)));checks++;
   }
   // A zero equilibrium alone provides no symmetry evidence. Check full local
   // derivative covariance at the sampled points, not just the orbit values.
   const ya=p.state,yb=s.rotations.length?rotateVec(ya,s.rotations):ya,
     A=denseRows(linearRows(system,p.t,ya,s),s.n),B=denseRows(linearRows(system,shifted,yb,s),s.n);
   const left=s.rotations.length?rightRotateMap(B,s.n,s.rotations):B,right=s.rotations.length?rotateMap(A,s.n,s.rotations):A;
   maxJacobianMismatch=Math.max(maxJacobianMismatch,matrixInfNorm(left,s.n,right)/Math.max(1/s.period,matrixInfNorm(left,s.n),matrixInfNorm(right,s.n)));jacobianChecks++;
   budget.used+=10*s.n*s.n;if(budget.used>s.workLimit)throw Error('Symmetry cross-check exceeds the bounded work limit.');
 }
 return {checks,jacobianChecks,maxRelativeMismatch:maxMismatch,maxRelativeJacobianMismatch:maxJacobianMismatch,status:Math.max(maxMismatch,maxJacobianMismatch)<=s.mapTolerance?'sampled-consistent':'sampled-inconsistent',limitation:'Finite sampled RHS and derivative-covariance checks, not a proof of symmetry or time periodicity.'};
}
function neutralDiagnostics(F,n,vs){
 const records=[];
 for(const v of vs){
   const scale=norm(v);if(scale===0){records.push({status:'withheld',reason:'Zero supplied vector.'});continue}
   const w=v.map(x=>x/scale),fw=Array.from({length:n},(_,i)=>w.reduce((a,x,j)=>a+F[i*n+j]*x,0));
   records.push({status:'diagnostic',relativeUnitResidual:diff(fw,w)/Math.max(1,norm(fw)),note:'Supplied direction checked against multiplier +1; no automatic removal or quotient.'});
 }
 return records;
}
export function analyseVariationalReturn(system,options){
 const s=validOptions(system,options),budget={used:0},result={status:'withheld',reason:null,dimension:s.n,period:s.period,coarseSteps:s.steps,fineSteps:2*s.steps,unitMargin:s.unitMargin,rotations:s.rotations,suppliedNeutralVectors:s.neutral,projectedIndexGroups:system.projectedIndices??[],spectralEligibility:'withheld',profile:system.profile??'browser',closure:null,symmetry:null,returnMap:null,spectrum:null,neutralDiagnostics:null,flowDirection:null,workUsed:0,limitation:'Fixed-step numerical flow derivative and user-supplied transformation; not a proof of exact orbit, symmetry, neutral quotient, or nonlinear attraction.'};
 try{
   const a=integrateMap(system,s,s.steps,budget,8),b=integrateMap(system,s,2*s.steps,budget,8);
   result.workUsed=budget.used;
   const ga=rotateVec(a.final,s.rotations),gb=rotateVec(b.final,s.rotations),scale=Math.max(1,norm(s.initial),norm(ga),norm(gb));
   const coarse=diff(ga,s.initial)/scale,fine=diff(gb,s.initial)/scale,refinement=diff(ga,gb)/scale;
   let trajectoryDifference=0,matching=0;
   for(const p of a.states)for(const q of b.states)if(Math.abs(p.t-q.t)<=64*Number.EPSILON*s.period){matching++;trajectoryDifference=Math.max(trajectoryDifference,diff(p.state,q.state)/Math.max(1,norm(p.state),norm(q.state)));break}
   const raw=diff(b.final,s.initial)/Math.max(1,norm(s.initial),norm(b.final));
   result.closure={rawRelative:raw,coarseRelative:coarse,fineRelative:fine,relativeRefinementDifference:refinement,relativeTrajectoryDifference:trajectoryDifference,matchingSamples:matching,passed:coarse<=s.closureTolerance&&fine<=s.closureTolerance&&refinement<=s.closureTolerance&&trajectoryDifference<=s.closureTolerance};
   if(!result.closure.passed){result.reason='The supplied period/transformation did not satisfy closure and matched trajectory refinement; multipliers withheld.';return result}
   if(s.rotations.length||system.autonomous!==true){
     result.symmetry=symmetryProbe(system,s,b.states,budget);result.workUsed=budget.used;
     if(result.symmetry.status!=='sampled-consistent'){result.reason='Sampled transformation or time-period consistency failed; multipliers withheld.';return result;}
   }
   const Fa=rotateMap(a.map,s.n,s.rotations),Fb=rotateMap(b.map,s.n,s.rotations);
   const mapDiff=diff(Fa,Fb),relativeMapDiff=mapDiff/Math.max(1,norm(Fa),norm(Fb));
   result.returnMap={coarse:asRows(Fa,s.n),fine:asRows(Fb,s.n),maxDifference:mapDiff,relativeDifference:relativeMapDiff,estimatedEntrySensitivity:asRows(Float64Array.from(Fb,(v,i)=>4*Math.abs(v-Fa[i])+128*Number.EPSILON*Math.max(1,Math.abs(v))),s.n)};
   result.neutralDiagnostics=neutralDiagnostics(Fb,s.n,s.neutral);
   if(system.autonomous===true){const f=assertVector(system.rhs(0,s.initial,s.overrides),s.n,'Initial flow direction');if(norm(f)>0)result.flowDirection=neutralDiagnostics(Fb,s.n,[f])[0];else result.flowDirection={status:'stationary',reason:'Zero initial flow; no independent time-flow neutral direction inferred.'};}
   if(!(relativeMapDiff<=s.mapTolerance)){result.reason='Return-map refinement discrepancy exceeds declared tolerance; spectral diagnosis withheld.';return result;}
   if(result.flowDirection?.status==='diagnostic'&&result.flowDirection.relativeUnitResidual>Math.max(s.mapTolerance,10*relativeMapDiff)){result.reason='Autonomous flow-direction unit check failed at supplied return; spectral diagnosis withheld.';return result;}
   result.spectralEligibility=system.autonomous===true?'numerical-autonomous-diagnostic':'withheld-nonautonomous';
   if(system.autonomous!==true)result.spectrum={status:'withheld',eigenvalues:null,spectralRadius:null,classification:'inconclusive',reason:'Finite-time variational map only: nonlinear time-dependent graph coefficients have not undergone the dedicated mode-resolution range screen. Use the linear mode tool or independent specialist methods.'};
   else if(s.n<=8)result.spectrum=analyseModeSpectrum(result.returnMap.fine,{uncertainty:result.returnMap.estimatedEntrySensitivity,unitMargin:s.unitMargin});
   else result.spectrum={status:'withheld',eigenvalues:null,spectralRadius:null,classification:'inconclusive',reason:'Map exported; use the separate local larger-matrix spectral diagnostic. No automatic removal of neutral directions.'};
   result.status='computed';result.reason='Closure and map refinement met numerical thresholds. Inspect spectral and neutral-direction diagnostics; no stability certificate.';
   return result;
 }catch(e){result.workUsed=budget.used;result.reason=e.message;return result}
}
