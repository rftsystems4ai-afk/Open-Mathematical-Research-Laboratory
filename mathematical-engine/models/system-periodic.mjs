// General numerical periodic-return diagnostic for a prepared coupled system.
// Closure, derivative refinement and spectral margins are numerical evidence only.
import {integrate,SYSTEM_LIMITS} from './coupled-system.mjs?v=90';
import {spectral3} from '../linear/decomposition.mjs';
import {numericalJacobian} from './system-stability.mjs?v=90';
export const PERIODIC_LIMITS=Object.freeze({dimension:16,steps:Math.floor(SYSTEM_LIMITS.steps/2),stageEvaluations:600000,expressionWork:30000000});
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const vec=v=>Array.isArray(v)&&Array.from(v).every(finite);
const norm=v=>Math.max(0,...v.map(Math.abs));
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const scaledDiff=(a,b)=>Math.max(0,...a.map((x,i)=>Math.abs(x-b[i])/Math.max(1,Math.abs(x),Math.abs(b[i]))));
const errText=e=>String(e?.message??e);
const interval=(x,u)=>[x-u,x+u];
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],neg=a=>[-a[1],-a[0]],minus=(a,b)=>plus(a,neg(b));
function times(a,b){const p=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return [Math.min(...p),Math.max(...p)]}
const goodI=a=>a.every(finite);
const absUpper=a=>Math.max(Math.abs(a[0]),Math.abs(a[1]));
const absLower=a=>a[0]<=0&&a[1]>=0?0:Math.min(Math.abs(a[0]),Math.abs(a[1]));
function verifyInput(system,options){
  if(!system||!vec(system.initial)||typeof system.rhs!=='function'||!system.spec)throw Error('Use a prepared coupled system.');
  const initial=options.initial??system.initial,n=initial?.length;
  if(!vec(initial)||n!==system.initial.length||n<1||n>PERIODIC_LIMITS.dimension)
    throw Error('Use a finite state of dimension 1–'+PERIODIC_LIMITS.dimension+'.');
  const period=options.period;
  if(!finite(period)||period<SYSTEM_LIMITS.minDuration||period>SYSTEM_LIMITS.maxDuration)throw Error('Period outside the supported duration range.');
  const steps=options.steps??100;
  if(!Number.isInteger(steps)||steps<4||steps>PERIODIC_LIMITS.steps)throw Error('Use 4–'+PERIODIC_LIMITS.steps+' coarse steps; refinement doubles this count.');
  const closureTolerance=options.closureTolerance??1e-6,derivativeTolerance=options.derivativeTolerance??1e-4;
  if(!finite(closureTolerance)||closureTolerance<1e-12||closureTolerance>1e-2)throw Error('Use a closure tolerance from 1e-12 to 1e-2.');
  if(!finite(derivativeTolerance)||derivativeTolerance<1e-8||derivativeTolerance>1e-2)throw Error('Use a derivative tolerance from 1e-8 to 1e-2.');
  const spec=system.spec;
  const cost=(map,count)=>Object.values(map??{}).reduce((sum,x)=>sum+(typeof x==='string'&&x.trim()!=='0'?Math.max(1,x.length):0),0)*count;
  const perCall=Math.max(1,cost(spec.nodeRates,spec.nodes.length)+cost(spec.edgeRates,spec.edges.length)+cost(spec.fluxes,spec.edges.length));
  // Baseline + original spatial/time refinement + five extra paired displacement levels at the fine grid.
  const generatorCrossCheck=system.autonomous&&typeof system.exactJacobian==='function'?26*n+1:0;
  const stageEvaluations=((6*n+1)*3+40*n)*steps*4+generatorCrossCheck;
  const expressionWork=stageEvaluations*perCall;
  if(stageEvaluations>PERIODIC_LIMITS.stageEvaluations||expressionWork>PERIODIC_LIMITS.expressionWork)
    throw Error('Periodic-map refinement exceeds the work limit; reduce dimensions, steps or formula complexity.');
  const override={};for(const k of ['weights','parameters'])if(options[k]!==undefined)override[k]=options[k];
  return {initial:initial.slice(),period,steps,closureTolerance,derivativeTolerance,override,stageEvaluations,expressionWork};
}
function map(system,settings,initial,steps,samples=false){
  return integrate(system,{duration:settings.period,steps,method:'rk4',initial,sampleEvery:samples?Math.max(1,Math.floor(settings.steps/8))*(steps/settings.steps):steps,...settings.override});
}
function checkTimePeriodicity(system,s,trajectory){
  if(system.autonomous)return {status:'not-applicable',checks:0,maxRelativeMismatch:0,reason:'Autonomous system.'};
  let maxRelativeMismatch=0,checks=0;
  // Finite checks can expose a nonperiodic time dependence but cannot establish
  // global periodicity. Repeat along sampled states and two nearby perturbations.
  for(let k=0;k<trajectory.times.length;k++){
    const t=trajectory.times[k],state=trajectory.states[k];
    const nearby=[state,state.map((v,i)=>i===0?v+1e-4*Math.max(1,Math.abs(v)):v),state.map((v,i)=>i===state.length-1?v-1e-4*Math.max(1,Math.abs(v)):v)];
    for(const y of nearby){
      const f=system.rhs(t,y,s.override),g=system.rhs(t+s.period,y,s.override);
      if(!vec(f)||!vec(g)||f.length!==y.length||g.length!==y.length)throw Error('Time-periodicity sample outside supported range.');
      maxRelativeMismatch=Math.max(maxRelativeMismatch,scaledDiff(f,g));checks++;
    }
  }
  const pass=maxRelativeMismatch<=s.derivativeTolerance;
  return {status:pass?'sampled-consistent':'sampled-inconsistent',checks,maxRelativeMismatch,reason:pass?'Sampled RHS time shifts agree; the specified forcing period remains a user assumption.':'Sampled RHS values disagree after a full specified period.'};
}
function closureInfo(s,coarse,fine){
  const c=coarse.final,f=fine.final;
  const absoluteCoarse=norm(diff(c,s.initial)),absoluteRefined=norm(diff(f,s.initial)),absoluteRefinementDifference=norm(diff(c,f));
  const relativeCoarse=scaledDiff(c,s.initial),relativeRefined=scaledDiff(f,s.initial),relativeRefinementDifference=scaledDiff(c,f);
  const matchingSamples=coarse.times.length===fine.times.length&&coarse.times.every((t,i)=>Math.abs(t-fine.times[i])<=8*Number.EPSILON*Math.max(1,Math.abs(t)));
  const relativeTrajectoryDifference=matchingSamples?Math.max(...coarse.states.map((v,i)=>scaledDiff(v,fine.states[i]))):null;
  const passed=matchingSamples&&[relativeCoarse,relativeRefined,relativeRefinementDifference,relativeTrajectoryDifference].every(x=>finite(x)&&x<=s.closureTolerance);
  return {coarse:absoluteCoarse,refined:absoluteRefined,error:absoluteRefinementDifference,relativeCoarse,relativeRefined,relativeRefinementDifference,relativeTrajectoryDifference,matchingSamples,scale:Math.max(1,norm(s.initial),norm(c),norm(f)),passed,tolerance:s.closureTolerance};
}
function numericalMapJacobian(system,s,coarse,fine){
  const n=s.initial.length,J=Array.from({length:n},()=>Array(n).fill(0)),U=J.map(r=>r.slice());
  let maxDisplacementDifference=0,maxTimeDifference=0,maxOneSidedDifference=0;
  const scaleProbes={checked:0,unresolved:0,maxRelativeDifference:0};
  const failure=reason=>({status:'unresolved',reason,matrix:null,uncertainty:null,maxDisplacementDifference,maxTimeDifference,maxOneSidedDifference,scaleProbes});
  for(let j=0;j<n;j++){
    const base=1e-4*Math.max(1,Math.abs(s.initial[j])),samples=[[],[]];
    for(let k=0;k<3;k++){
      const h=base/2**k,p=s.initial.slice(),m=s.initial.slice();p[j]+=h;m[j]-=h;
      const hp=p[j]-s.initial[j],hm=s.initial[j]-m[j];
      if(!(hp>0&&hm>0&&finite(hp)&&finite(hm)))return failure('Initial-state perturbation is not representable at coordinate '+(j+1)+'.');
      for(const [l,steps] of [[0,s.steps],[1,2*s.steps]]){
        const fp=map(system,s,p,steps).final,fm=map(system,s,m,steps).final;
        samples[l].push({hp,hm,fp,fm});
      }
    }
    for(let i=0;i<n;i++){
      const estimates=samples.map((set,l)=>{
        const baseline=(l?fine:coarse).final;
        const v=set.map(({hp,hm,fp,fm})=>{
          const left=(baseline[i]-fm[i])/hm,right=(fp[i]-baseline[i])/hp;
          const central=(right*hm+left*hp)/(hp+hm);
          // Conservative roundoff heuristic accounting for cancellation in the
          // terminal-state differences; not a bound on the ODE solver's error.
          const noise=128*Number.EPSILON*Math.max(norm(baseline),norm(fp),norm(fm),Number.MIN_VALUE)/Math.min(hp,hm);
          return {left,right,central,noise};
        });
        const [a,b,c]=v,prior=b.central+(b.central-a.central)/3,estimate=c.central+(c.central-b.central)/3;
        const mismatch=Math.abs((2*c.left-b.left)-(2*c.right-b.right)),displacementError=Math.abs(estimate-prior);
        return {estimate,mismatch,displacementError,noise:Math.max(...v.map(q=>q.noise))};
      });
      if(estimates.some(q=>!Object.values(q).every(finite)))return failure('Flow-map derivative outside numerical range.');
      const [a,b]=estimates,timeDifference=Math.abs(a.estimate-b.estimate);
      const scale=Math.max(1,Math.abs(a.estimate),Math.abs(b.estimate)),target=s.derivativeTolerance*scale;
      maxDisplacementDifference=Math.max(maxDisplacementDifference,Math.max(a.displacementError,b.displacementError)/scale);
      maxTimeDifference=Math.max(maxTimeDifference,timeDifference/scale);
      maxOneSidedDifference=Math.max(maxOneSidedDifference,Math.max(a.mismatch,b.mismatch)/scale);
      const noise=Math.max(a.noise,b.noise),mismatch=Math.max(a.mismatch,b.mismatch),displacementError=Math.max(a.displacementError,b.displacementError);
      if(noise>target/16||mismatch>target||displacementError>target||timeDifference>target)
        return failure('Flow-map derivative refinement failed at row '+(i+1)+', column '+(j+1)+'.');
      // Keep coarse/fine discrepancy as a sensitivity estimate rather than
      // assuming fourth-order convergence on a potentially nonsmooth problem.
      const uncertainty=Math.max(4*timeDifference,4*displacementError,2*mismatch,16*noise,128*Number.EPSILON*Math.abs(b.estimate));
      if(!finite(uncertainty))return failure('Flow-map derivative uncertainty outside numerical range.');
      J[i][j]=b.estimate;U[i][j]=uncertainty;
    }
    for(const k of [8,16,24,32,40]){
      const probe=[];
      for(const q of [k,k+1]){
        const h=base/2**q,p=s.initial.slice(),m=s.initial.slice();p[j]+=h;m[j]-=h;
        const hp=p[j]-s.initial[j],hm=s.initial[j]-m[j];
        if(!(hp>0&&hm>0&&finite(hp)&&finite(hm)))break;
        if(4*Number.EPSILON*Math.abs(s.initial[j])/Math.min(hp,hm)>s.derivativeTolerance/32)break;
        // If baseline cancellation alone makes every component uninformative,
        // do not spend extra integrations at this displacement.
        const minNoise=128*Number.EPSILON*Math.max(norm(fine.final),Number.MIN_VALUE)/Math.min(hp,hm);
        if(J.every(row=>minNoise>s.derivativeTolerance*Math.max(1,Math.abs(row[j]))/16))break;
        try{probe.push({hp,hm,fp:map(system,s,p,2*s.steps).final,fm:map(system,s,m,2*s.steps).final})}
        catch(e){
          if(/cancellation|lost to precision|numerical underflow/i.test(errText(e)))break;
          return failure('Small-scale flow-map derivative probe: '+errText(e));
        }
      }
      if(probe.length!==2){scaleProbes.unresolved+=n;continue}
      for(let i=0;i<n;i++){
        const [a,b]=probe.map(({hp,hm,fp,fm})=>{
          const l=(fine.final[i]-fm[i])/hm,r=(fp[i]-fine.final[i])/hp,c=(r*hm+l*hp)/(hp+hm);
          const noise=128*Number.EPSILON*Math.max(norm(fine.final),norm(fp),norm(fm),Number.MIN_VALUE)/Math.min(hp,hm);
          return {l,r,c,noise};
        });
        const d=b.c+(b.c-a.c)/3,left=2*b.l-a.l,right=2*b.r-a.r;
        const noise=Math.max(a.noise,b.noise),scale=Math.max(1,Math.abs(J[i][j]),Math.abs(d)),target=s.derivativeTolerance*scale;
        if(![d,left,right,noise,target].every(finite)||noise>target/16){scaleProbes.unresolved++;continue}
        scaleProbes.checked++;
        const delta=Math.abs(d-J[i][j]),mismatch=Math.abs(left-right);
        scaleProbes.maxRelativeDifference=Math.max(scaleProbes.maxRelativeDifference,delta/scale,mismatch/scale);
        if(delta>target+U[i][j]+8*noise||mismatch>target+U[i][j]+8*noise)
          return failure('Flow-map derivative estimates disagree at smaller displacements (row '+(i+1)+', column '+(j+1)+').');
        U[i][j]=Math.max(U[i][j],4*delta,2*mismatch,16*noise);
      }
    }
  }
  // At an exactly stationary autonomous scalar state the derivative of the
  // true flow is exp(T f'(x*)). Use an exact rational derivative when available
  // as a numerical cross-check, without claiming exp() is exact interval arithmetic.
  let exactCrossCheck={status:'unavailable'};
  if(n===1&&system.autonomous&&typeof system.exactJacobian==='function'&&system.rhs(0,s.initial,s.override).every(v=>v===0)){
    const e=system.exactJacobian(0,s.initial,s.override);
    if(!e?.ok){
      if(e?.unsupported)exactCrossCheck={status:'unsupported',reason:e.reason};
      else return failure('Exact derivative cross-check withheld: '+(e?.reason??'unresolved derivative'));
    }else{
      const a=Math.exp(s.period*e.lower?.[0]?.[0]),b=Math.exp(s.period*e.upper?.[0]?.[0]);
      if(!finite(a)||!finite(b)||a>b||a===0)return failure('Analytical scalar return derivative outside numerical range.');
      const delta=Math.max(0,a-J[0][0],J[0][0]-b);
      exactCrossCheck={status:'consistent',expected:[a,b],difference:delta};
      if(delta>U[0][0]+s.derivativeTolerance*Math.max(1,Math.abs(a),Math.abs(b),Math.abs(J[0][0])))return failure('Flow-map derivative disagrees with the analytical scalar exponential derivative.');
      U[0][0]=Math.max(U[0][0],Math.abs(J[0][0]-a),Math.abs(J[0][0]-b));
    }
  }
  return {matrix:J,uncertainty:U,status:'resolved',reason:null,maxDisplacementDifference,maxTimeDifference,maxOneSidedDifference,scaleProbes,exactCrossCheck};
}
function gershgorin(J,U,margin){
  const disks=J.map((row,i)=>{
    const center=row[i],radius=row.reduce((v,x,j)=>v+(j===i?0:Math.abs(x))+U[i][j],0);
    return {center,radius,modulusUpper:Math.abs(center)+radius,modulusLower:Math.max(0,Math.abs(center)-radius)};
  });
  if(disks.some(d=>!Object.values(d).every(finite)))return {disks:null,sufficient:null};
  let sufficient=null;
  if(disks.every(d=>d.modulusUpper<1-margin))sufficient='stable';
  else if(disks.every(d=>d.modulusLower>1+margin)||disks.some((d,i)=>d.modulusLower>1+margin&&disks.every((e,j)=>j===i||Math.abs(d.center-e.center)>d.radius+e.radius)))sufficient='unstable';
  return {disks,sufficient,maxRowNorm:Math.max(...disks.map(d=>d.modulusUpper))};
}
// Schur recursion on low-dimensional real characteristic coefficients,
// including estimated entry sensitivity. Strict interval signs certify only
// this numerical diagnostic; they are not directed-rounding interval proofs.
function coefficients(J,U,limit){
  const A=J.map((r,i)=>r.map((x,j)=>interval(x/limit,U[i][j]/limit+128*Number.EPSILON*Math.abs(x/limit))));
  const n=A.length,one=[1,1],a=neg(A.reduce((sum,row,i)=>plus(sum,row[i]),[0,0]));
  if(n===1)return [one,a];
  const minor=(i,j)=>minus(times(A[i][i],A[j][j]),times(A[i][j],A[j][i]));
  if(n===2)return [one,a,minor(0,1)];
  const b=plus(plus(minor(0,1),minor(0,2)),minor(1,2));
  const det=plus(minus(times(A[0][0],minus(times(A[1][1],A[2][2]),times(A[1][2],A[2][1]))),times(A[0][1],minus(times(A[1][0],A[2][2]),times(A[1][2],A[2][0])))),times(A[0][2],minus(times(A[1][0],A[2][1]),times(A[1][1],A[2][0]))));
  return [one,a,b,neg(det)];
}
function schurTest(c){
  while(c.length>1){
    if(!c.every(goodI)||!(c[0][0]>0))return 'inconclusive';
    const a=c[0],b=c.at(-1);
    if(absLower(b)>a[1])return 'unstable';
    if(!(absUpper(b)<a[0]))return 'inconclusive';
    const n=c.length-1;
    c=Array.from({length:n},(_,i)=>minus(times(a,c[i]),times(b,c[n-i])));
  }
  return 'stable';
}
function lowOrder(J,U,margin){
  if(J.length>3)return null;
  const inside=coefficients(J,U,1-margin),outside=coefficients(J,U,1+margin);
  const i=schurTest(inside),o=schurTest(outside);
  const status=i==='stable'?'stable':o==='unstable'?'unstable':'inconclusive';
  return {status,insideTest:i,outsideTest:o,reason:'Low-order Schur recursion with estimated derivative sensitivity and explicit unit-circle margin.'};
}
export function analysePeriodicOrbit(system,options={}){
  const s=verifyInput(system,options);
  const out={status:'unresolved',initial:s.initial,period:s.period,steps:s.steps,refinedSteps:2*s.steps,closure:null,
    flowMapJacobian:null,multipliers:null,gershgorin:null,schur:null,nearUnitDirections:null,nearUnitDirectionNote:'Count of estimated near-unit multipliers with algebraic multiplicity, not independent eigenvectors.',timePeriodicity:null,flowDirection:null,
    reason:null,stageEvaluations:s.stageEvaluations,estimatedExpressionWork:s.expressionWork,
    classification:'Numerical local-linear return-map diagnostic only; not proof of an exact periodic orbit, time-periodicity, or nonlinear attraction.'};
  try{
    const coarse=map(system,s,s.initial,s.steps,true),fine=map(system,s,s.initial,2*s.steps,true);
    out.final=fine.final;
    out.closure=closureInfo(s,coarse,fine);
    if(!out.closure.passed){out.reason='The candidate does not meet the closure and step-halving tolerances; multipliers withheld.';return out}
    out.timePeriodicity=checkTimePeriodicity(system,s,fine);
    if(out.timePeriodicity.status==='sampled-inconsistent'){out.reason='Sampled forcing period is inconsistent; periodic multipliers withheld.';return out}
    if(system.autonomous&&typeof system.exactJacobian==='function'&&system.rhs(0,s.initial,s.override).every(v=>v===0)){
      // A stationary autonomous orbit is an equilibrium. Before interpreting
      // the return-map estimate, use all available exact rational partials
      // to cross-check the local generator at the specified state. This is
      // especially important for features narrower than any displacement ladder.
      const check=numericalJacobian(system,{state:s.initial,...s.override});
      out.equilibriumJacobianCheck=check;
      if(check.status!=='resolved'){out.reason='Stationary generator derivative cross-check withheld: '+check.reason;return out}
    }
    const J=numericalMapJacobian(system,s,coarse,fine);out.flowMapJacobian=J;
    if(J.status!=='resolved'){out.reason=J.reason;return out}
    const {matrix,uncertainty}=J,margin=Math.max(s.derivativeTolerance,1e-7);
    out.unitMargin=margin;
    out.gershgorin=gershgorin(matrix,uncertainty,margin);out.schur=lowOrder(matrix,uncertainty,margin);
    if(matrix.length<=3){
      try{out.multipliers=spectral3(matrix).eigenvalues;
        out.nearUnitDirections=out.multipliers.filter(v=>Math.abs(Math.hypot(...v)-1)<=margin).length;
      }catch(e){out.multiplierReason=errText(e)}
    }
    let nonconstant=false;
    if(system.autonomous){
      nonconstant=fine.states.some(y=>scaledDiff(y,s.initial)>s.closureTolerance);
      if(nonconstant){
        const v=system.rhs(0,s.initial,s.override),mv=matrix.map(r=>r.reduce((sum,x,j)=>sum+x*v[j],0));
        const relativeResidual=norm(diff(mv,v))/Math.max(norm(v),Number.MIN_VALUE);
        const errorScale=norm(uncertainty.map(r=>r.reduce((sum,x,j)=>sum+x*Math.abs(v[j]),0)))/Math.max(norm(v),Number.MIN_VALUE);
        const compatible=finite(relativeResidual)&&finite(errorScale)&&norm(v)>0&&relativeResidual<=margin*4+errorScale*4;
        out.flowDirection={autonomousNonconstant:true,relativeResidual,errorScale,compatible};
        if(!compatible){out.reason='The numerical map does not preserve the expected autonomous flow-direction multiplier; classification withheld.';return out}
      }else out.flowDirection={autonomousNonconstant:false,reason:'Sampled trajectory is constant within closure tolerance; a periodic return may be an equilibrium.'};
    }
    const g=out.gershgorin.sufficient,h=out.schur?.status;
    if(g&&h&&['stable','unstable'].includes(h)&&g!==h){out.status='inconclusive';out.reason='The numerical classification methods disagree.';return out}
    const classification=g??(['stable','unstable'].includes(h)?h:null);
    if(classification==='unstable'){out.status='unstable';out.reason=g?'Gershgorin disks provide a sufficient outside-unit-circle condition with margin.':out.schur.reason;return out}
    if(classification==='stable'&&!nonconstant){out.status='stable';out.reason=g?'Every return-map Gershgorin disk lies within the unit circle with margin.':out.schur.reason;return out}
    if(nonconstant||out.nearUnitDirections>0){
      out.status='marginal';out.reason=nonconstant?'The autonomous flow direction is neutral within estimated numerical sensitivity; transverse attraction is not established.':'One or more estimated multipliers are near the unit circle; attraction or repulsion is unresolved.';
    }else{out.status='inconclusive';out.reason='No sufficient unit-circle sign classification at the supported precision.'}
    return out;
  }catch(e){out.reason=errText(e);return out}
}
