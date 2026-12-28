// Numerical equilibrium and local linear diagnostics for general autonomous systems.
// No result is a proof of existence, uniqueness, differentiability or nonlinear stability.
import {spectral3} from '../linear/decomposition.mjs';
export const MAX_STABILITY_DIMENSION=32, MAX_CONTINUATION_POINTS=100;
export const STABILITY_WORK_LIMITS=Object.freeze({rhsEvaluations:50000,expressionWork:12000000});
const BUDGET=Symbol('internal work budget');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const vec=x=>Array.isArray(x)&&Array.from(x).every(finite);
const infNorm=x=>Math.max(0,...x.map(Math.abs));
function makeBudget(system){
  const spec=system.spec;
  const cost=(map,count)=>Object.values(map??{}).reduce((sum,x)=>sum+(typeof x==='string'&&x.trim()!=='0'?Math.max(1,x.length):0),0)*count;
  const perCall=spec? Math.max(1,cost(spec.nodeRates,spec.nodes?.length??0)+cost(spec.edgeRates,spec.edges?.length??0)+cost(spec.fluxes,spec.edges?.length??0)):Math.max(1,system.initial.length);
  return {calls:0,work:0,perCall};
}
function opts(system,options){
  const o={};const weights=options.weights??system.weights,parameters=options.parameters??system.parameters;
  if(weights!==undefined)o.weights=weights;if(parameters!==undefined)o.parameters=parameters;
  Object.defineProperty(o,BUDGET,{value:options[BUDGET]??makeBudget(system)});
  return o;
}
function validate(system,options,state){
  if(!system||typeof system.rhs!=='function'||!vec(system.initial))throw Error('Prepared system required.');
  if(system.autonomous!==true)throw Error('Equilibrium and local stability require an autonomous system.');
  if(!vec(state)||state.length!==system.initial.length||!state.length||state.length>MAX_STABILITY_DIMENSION)
    throw Error('Use a finite state of dimension 1–'+MAX_STABILITY_DIMENSION+'.');
  const tolerance=options.tolerance??1e-8;
  if(!finite(tolerance)||tolerance<=0||tolerance>1||tolerance<1e-14)throw Error('Use an absolute residual tolerance from 1e-14 to 1.');
  return tolerance;
}
function rhs(system,y,overrides){
  const budget=overrides[BUDGET];
  if(budget.calls>=STABILITY_WORK_LIMITS.rhsEvaluations||budget.work+budget.perCall>STABILITY_WORK_LIMITS.expressionWork)
    throw Error('Equilibrium/stability work budget exhausted; remaining results withheld.');
  budget.calls++;budget.work+=budget.perCall;
  const ordinary={};if(Object.hasOwn(overrides,'weights'))ordinary.weights=overrides.weights;
  if(Object.hasOwn(overrides,'parameters'))ordinary.parameters=overrides.parameters;
  const v=system.rhs(0,y.slice(),ordinary);
  if(!vec(v)||v.length!==y.length)throw Error('Right-hand side is not a finite vector of matching dimension.');
  return v;
}
function errText(e){return String(e?.message??e)}
// Use independent centred estimates at h, h/2, h/4. Compare extrapolated
// one-sided slopes too; centred slopes alone can miss cusps such as |x|.
function jacobianAt(system,state,overrides,guard=false){
  const n=state.length,F=rhs(system,state,overrides),J=Array.from({length:n},()=>Array(n).fill(0)),U=J.map(r=>r.slice());
  const scaleProbes={checked:0,unresolved:0,maxRelativeDifference:0};
  for(let j=0;j<n;j++){
    const base=Math.cbrt(Number.EPSILON)*Math.max(1,Math.abs(state[j]));
    const samples=[];
    for(let k=0;k<3;k++){
      const h=base/2**k,p=state.slice(),m=state.slice();p[j]+=h;m[j]-=h;
      const hp=p[j]-state[j],hm=state[j]-m[j];
      if(!(hp>0&&hm>0&&finite(hp)&&finite(hm)))return {status:'unresolved',reason:'Perturbation not representable at coordinate '+(j+1)+'.',matrix:null,uncertainty:null};
      const fp=rhs(system,p,overrides),fm=rhs(system,m,overrides);
      samples.push({hp,hm,fp,fm});
    }
    for(let i=0;i<n;i++){
      const slopes=samples.map(({hp,hm,fp,fm})=>{
        const l=(F[i]-fm[i])/hm,r=(fp[i]-F[i])/hp,c=(fm[i]===fp[i]&&hp===hm)?0:(r*hm+l*hp)/(hp+hm);
        const noise=64*Number.EPSILON*Math.max(infNorm(F),infNorm(fp),infNorm(fm),Number.MIN_VALUE)/Math.min(hp,hm);
        return {l,r,c,noise};
      });
      if(slopes.some(s=>!Object.values(s).every(finite)))return {status:'unresolved',reason:'Jacobian slope outside numerical range.',matrix:null,uncertainty:null};
      const [a,b,c]=slopes,d=c.c+(c.c-b.c)/3,prior=b.c+(b.c-a.c)/3;
      const left=2*c.l-b.l,right=2*c.r-b.r;
      const noise=Math.max(a.noise,b.noise,c.noise);
      const scale=Math.max(Math.abs(a.c),Math.abs(b.c),Math.abs(c.c),Math.abs(left),Math.abs(right),Number.MIN_VALUE);
      // A shrinking discrepancy can be genuine curvature, not a cusp. Check
      // consistency across refinements relative to the slope itself, avoiding
      // an absolute unit-dependent floor that would hide tiny derivative signs.
      const mismatch=Math.abs(left-right),delta=Math.abs(d-prior);
      const target=2e-4*scale;
      if(mismatch>target+8*noise||delta>target+8*noise)
        return {status:'unresolved',reason:'Refined numerical derivatives disagree or are lost to cancellation at row '+(i+1)+', column '+(j+1)+'.',matrix:null,uncertainty:null};
      const uncertainty=Math.max(4*delta,2*mismatch,16*noise,64*Number.EPSILON*Math.abs(d));
      if(!finite(d)||!finite(uncertainty))return {status:'unresolved',reason:'Jacobian uncertainty outside numerical range.',matrix:null,uncertainty:null};
      J[i][j]=d;U[i][j]=uncertainty;
    }
    if(guard)for(const k of [8,16,24,32,40]){
      const probe=[];
      for(const q of [k,k+1]){
        const h=base/2**q,p=state.slice(),m=state.slice();p[j]+=h;m[j]-=h;
        const hp=p[j]-state[j],hm=state[j]-m[j];
        if(!(hp>0&&hm>0&&finite(hp)&&finite(hm)))break;
        // At a nonzero centre the decimal round-trip spelling can change
        // displacement at tiny absolute scales; do not treat input-coordinate
        // rounding as evidence of a derivative change.
        if(4*Number.EPSILON*Math.abs(state[j])/Math.min(hp,hm)>2e-4/32)break;
        try{probe.push({hp,hm,fp:rhs(system,p,overrides),fm:rhs(system,m,overrides)})}
        catch(e){
          // The ordinary evaluator deliberately rejects approximate cancellation.
          // Such a scale supplies no independent derivative information.
          if(/cancellation|lost to precision|numerical underflow/i.test(errText(e)))break;
          return {status:'unresolved',reason:'Small-scale derivative probe: '+errText(e),matrix:null,uncertainty:null,scaleProbes};
        }
      }
      if(probe.length!==2){scaleProbes.unresolved+=n;continue}
      for(let i=0;i<n;i++){
        const [a,b]=probe.map(({hp,hm,fp,fm})=>{
          const l=(F[i]-fm[i])/hm,r=(fp[i]-F[i])/hp,c=(r*hm+l*hp)/(hp+hm);
          const noise=64*Number.EPSILON*Math.max(infNorm(F),infNorm(fp),infNorm(fm),Number.MIN_VALUE)/Math.min(hp,hm);
          return {l,r,c,noise};
        });
        const d=b.c+(b.c-a.c)/3,left=2*b.l-a.l,right=2*b.r-a.r;
        const noise=Math.max(a.noise,b.noise),scale=Math.max(Math.abs(J[i][j]),Math.abs(a.c),Math.abs(b.c),Math.abs(d),Math.abs(left),Math.abs(right),Number.MIN_VALUE);
        const target=2e-4*scale;
        if(![d,left,right,noise,target].every(finite)||noise>target/16){scaleProbes.unresolved++;continue}
        scaleProbes.checked++;
        const delta=Math.abs(d-J[i][j]),mismatch=Math.abs(left-right);
        scaleProbes.maxRelativeDifference=Math.max(scaleProbes.maxRelativeDifference,delta/scale,mismatch/scale);
        if(delta>target+U[i][j]+8*noise||mismatch>target+U[i][j]+8*noise)
          return {status:'unresolved',reason:'Derivative estimates disagree at smaller displacements (row '+(i+1)+', column '+(j+1)+').',matrix:null,uncertainty:null,scaleProbes};
        U[i][j]=Math.max(U[i][j],4*delta,2*mismatch,16*noise);
      }
    }
  }
  let exactCrossCheck={status:'unavailable'};
  if(guard&&typeof system.exactJacobian==='function'){
    const ordinary={};if(Object.hasOwn(overrides,'weights'))ordinary.weights=overrides.weights;
    if(Object.hasOwn(overrides,'parameters'))ordinary.parameters=overrides.parameters;
    let e;
    try{e=system.exactJacobian(0,state.slice(),ordinary)}catch(err){return {status:'unresolved',reason:'Exact derivative cross-check failed: '+errText(err),matrix:null,uncertainty:null,scaleProbes}}
    if(!e?.ok){
      if(e?.unsupported)exactCrossCheck={status:'unsupported',reason:e.reason};
      else return {status:'unresolved',reason:'Exact derivative cross-check withheld: '+(e?.reason??'unresolved derivative'),matrix:null,uncertainty:null,scaleProbes};
    }else{
      exactCrossCheck={status:'consistent',maxDifference:0};
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const a=e.lower?.[i]?.[j],b=e.upper?.[i]?.[j];
        if(!finite(a)||!finite(b)||a>b)return {status:'unresolved',reason:'Invalid exact derivative enclosure.',matrix:null,uncertainty:null,scaleProbes};
        const delta=Math.max(0,a-J[i][j],J[i][j]-b),target=2e-4*Math.max(Math.abs(a),Math.abs(b),Math.abs(J[i][j]),Number.MIN_VALUE);
        exactCrossCheck.maxDifference=Math.max(exactCrossCheck.maxDifference,delta);
        if(delta>U[i][j]+target)return {status:'unresolved',reason:'Numerical derivative disagrees with exact rational derivative enclosure.',matrix:null,uncertainty:null,scaleProbes,exactCrossCheck:{status:'inconsistent',row:i,column:j}};
        U[i][j]=Math.max(U[i][j],Math.abs(J[i][j]-a),Math.abs(J[i][j]-b));
      }
    }
  }
  return {status:'resolved',reason:null,matrix:J,uncertainty:U,scaleProbes,exactCrossCheck};
}
export function numericalJacobian(system,options={}){
  const state=options.state??system.initial;validate(system,options,state);
  try{return jacobianAt(system,state,opts(system,options),true)}
  catch(e){return {status:'unresolved',reason:errText(e),matrix:null,uncertainty:null}}
}
// Scaled partial-pivot elimination; withhold Newton steps for poorly resolved pivots.
function solve(A,b){
  const n=A.length,scale=Math.max(...A.map(infNorm));
  if(!(scale>0&&finite(scale)))return null;
  const M=A.map((r,i)=>[...r.map(v=>v/scale),b[i]/scale]);
  if(M.some(r=>!vec(r)))return null;
  const rowScale=M.map(r=>infNorm(r.slice(0,n)));
  for(let k=0;k<n;k++){
    let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])/(rowScale[i]||1)>Math.abs(M[p][k])/(rowScale[p]||1))p=i;
    if(Math.abs(M[p][k])<=1e-12)return null;
    [M[p],M[k]]=[M[k],M[p]];[rowScale[p],rowScale[k]]=[rowScale[k],rowScale[p]];
    for(let i=k+1;i<n;i++){const f=M[i][k]/M[k][k];for(let j=k+1;j<=n;j++)M[i][j]-=f*M[k][j];M[i][k]=0}
  }
  const x=Array(n).fill(0);
  for(let i=n-1;i>=0;i--){let s=M[i][n];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=s/M[i][i]}
  if(!vec(x))return null;
  // Independently check the linear solve residual (backward accuracy).
  const r=A.map((row,i)=>row.reduce((s,v,j)=>s+v*x[j],-b[i]));
  const denominator=Math.max(infNorm(b),n*scale*infNorm(x),Number.MIN_VALUE);
  if(!vec(r)||!finite(denominator)||infNorm(r)/denominator>1e-9)return null;
  return x;
}
export function findEquilibrium(system,options={}){
  const initial=options.initial??system.initial,tol=validate(system,options,initial),overrides=opts(system,options);
  const maxIterations=options.maxIterations??50;
  if(!Number.isInteger(maxIterations)||maxIterations<1||maxIterations>100)throw Error('Use 1–100 Newton iterations.');
  let state=initial.slice(),residual=null,iterations=0;
  const result=(status,reason,jacobian=null)=>({status,state:state.slice(),residual,iterations,reason,jacobian,tolerance:tol});
  let F;try{F=rhs(system,state,overrides);residual=infNorm(F)}catch(e){return result('unresolved',errText(e))}
  for(;;){
    if(residual<=tol)return result('converged','Absolute residual tolerance met; this is a numerical candidate, not an existence or uniqueness proof.');
    if(iterations>=maxIterations)return result('not-converged','Iteration limit reached before residual tolerance.');
    let J;try{J=jacobianAt(system,state,overrides)}catch(e){return result('unresolved',errText(e))}
    if(J.status!=='resolved')return result('unresolved',J.reason,J);
    const step=solve(J.matrix,F.map(v=>-v));
    if(!step)return result('unresolved','Newton direction is singular or poorly resolved.',J);
    let accepted=false;
    for(let k=0;k<=16;k++){
      const trial=state.map((v,j)=>v+step[j]/2**k);
      if(!vec(trial)||trial.every((v,j)=>v===state[j]))continue;
      try{
        const f=rhs(system,trial,overrides),r=infNorm(f);
        if(r<residual){state=trial;F=f;residual=r;accepted=true;break}
      }catch{}
    }
    if(!accepted){const b=overrides[BUDGET];if(b.calls>=STABILITY_WORK_LIMITS.rhsEvaluations||b.work+b.perCall>STABILITY_WORK_LIMITS.expressionWork)return result('unresolved','Equilibrium/stability work budget exhausted; remaining results withheld.',J);return result('not-converged','Damped Newton did not find a representable residual-reducing step.',J)}
    iterations++;
  }
}
// Small interval arithmetic for *estimated* derivative uncertainty: these
// are sensitivity diagnostics, not directed-rounding interval certificates.
const interval=(x,u)=>[x-u,x+u],plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],neg=a=>[-a[1],-a[0]],minus=(a,b)=>plus(a,neg(b));
function times(a,b){const p=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return [Math.min(...p),Math.max(...p)]}
function lowOrder(J,U){
  const n=J.length;if(n>3)return null;
  const scale=Math.max(...J.map(infNorm),...U.map(infNorm));
  if(!(scale>0))return {status:'marginal',reason:'Numerical Jacobian is zero.',coefficients:null};
  const A=J.map((r,i)=>r.map((x,j)=>interval(x/scale,U[i][j]/scale+64*Number.EPSILON)));
  const tr=A.reduce((s,r,i)=>plus(s,r[i]),[0,0]),a=neg(tr);
  if(n===1)return {status:a[0]>0?'stable':a[1]<0?'unstable':'marginal',reason:'Estimated interval for scalar derivative.',coefficients:[a]};
  const minor=(i,j)=>minus(times(A[i][i],A[j][j]),times(A[i][j],A[j][i]));
  if(n===2){
    const b=minor(0,1);
    return {status:a[0]>0&&b[0]>0?'stable':a[1]<0||b[1]<0?'unstable':'inconclusive',reason:'Low-order Hurwitz coefficient signs with estimated derivative uncertainty.',coefficients:[a,b]};
  }
  const b=plus(plus(minor(0,1),minor(0,2)),minor(1,2));
  const det=plus(minus(times(A[0][0],minus(times(A[1][1],A[2][2]),times(A[1][2],A[2][1]))),times(A[0][1],minus(times(A[1][0],A[2][2]),times(A[1][2],A[2][0])))),times(A[0][2],minus(times(A[1][0],A[2][1]),times(A[1][1],A[2][0]))));
  const c=neg(det),h=minus(times(a,b),c),positive=[a,b,c].every(v=>v[0]>0);
  return {status:positive&&h[0]>0?'stable':[a,b,c].some(v=>v[1]<0)||(positive&&h[1]<0)?'unstable':'inconclusive',reason:'Low-order Hurwitz coefficient signs with estimated derivative uncertainty.',coefficients:[a,b,c],hurwitz:h};
}
function disksFor(J,U){
  const disks=J.map((r,i)=>{const center=r[i],radius=r.reduce((s,v,j)=>s+(i===j?0:Math.abs(v))+U[i][j],0);return {center,radius,lower:center-radius,upper:center+radius}});
  if(disks.some(d=>!Object.values(d).every(finite)))return {disks:null,sufficient:null};
  let sufficient=null;
  if(disks.every(d=>d.upper<0))sufficient='stable';
  else if(disks.every(d=>d.lower>0)||disks.some((d,i)=>d.lower>0&&disks.every((e,j)=>j===i||Math.abs(d.center-e.center)>d.radius+e.radius)))sufficient='unstable';
  return {disks,sufficient};
}
export function localStability(system,options={}){
  const state=options.state??system.initial,tol=validate(system,options,state),overrides=opts(system,options);
  const out={status:'unresolved',state:state.slice(),equilibriumResidual:null,jacobian:null,eigenvalues:null,gershgorin:null,hurwitz:null,reason:null,classification:'Numerical local-linear diagnostic; not a nonlinear stability proof.'};
  try{
    const F=rhs(system,state,overrides);out.equilibriumResidual=infNorm(F);
    if(out.equilibriumResidual>tol){out.reason='State does not meet the specified equilibrium residual tolerance.';return out}
    const J=jacobianAt(system,state,overrides,true);out.jacobian=J;
    if(J.status!=='resolved'){out.reason=J.reason;return out}
    const {matrix,uncertainty}=J;
    if(out.equilibriumResidual!==0){
      const correction=solve(matrix,F.map(x=>-x));out.estimatedNewtonCorrection=correction?infNorm(correction):null;
      if(!correction||out.estimatedNewtonCorrection>Math.sqrt(tol)*Math.max(1,infNorm(state))){
        out.status='inconclusive';out.reason='Residual is small but the location of an equilibrium is not well resolved by the Newton correction.';return out;
      }
      const shifted=state.map((v,i)=>v+correction[i]);
      if(!vec(shifted)){out.status='inconclusive';out.reason='Newton correction cannot be represented.';return out}
      if(shifted.some((v,i)=>v!==state[i])){
        const refined=jacobianAt(system,shifted,overrides,false);
        if(refined.status!=='resolved'){out.status='inconclusive';out.reason='Jacobian at estimated corrected state could not be resolved.';return out}
        let maxVariation=0;
        for(let i=0;i<matrix.length;i++)for(let j=0;j<matrix.length;j++){
          const variation=Math.abs(matrix[i][j]-refined.matrix[i][j]);
          maxVariation=Math.max(maxVariation,variation);
          uncertainty[i][j]=Math.max(uncertainty[i][j],2*variation+refined.uncertainty[i][j]);
        }
        out.locationSensitivity={maxJacobianVariation:maxVariation,reason:'Estimated sensitivity to one Newton correction, not a validated root or error bound.'};
      }
    }else out.estimatedNewtonCorrection=0;
    out.gershgorin=disksFor(matrix,uncertainty);out.hurwitz=lowOrder(matrix,uncertainty);
    if(matrix.length<=3){try{out.eigenvalues=spectral3(matrix).eigenvalues}catch(e){out.eigenvalueReason=errText(e)}}
    const g=out.gershgorin.sufficient,h=out.hurwitz?.status;
    if(g&&h&&['stable','unstable'].includes(h)&&g!==h){out.status='inconclusive';out.reason='Numerical classification methods disagree.';return out}
    if(g||h==='stable'||h==='unstable'){out.status=g??h;out.reason=g?'Gershgorin disks sufficient with estimated derivative uncertainty.':out.hurwitz.reason;return out}
    // A computed real part near zero means marginal/unresolved linear
    // information, never a declaration of neutral nonlinear stability.
    const scale=Math.max(...matrix.map(infNorm),...uncertainty.map(infNorm));
    const margin=Math.max(1e-8*scale,16*Math.max(...uncertainty.map(infNorm)));
    if(h==='marginal'||(out.eigenvalues&&out.eigenvalues.every(z=>z[0]<=margin)&&out.eigenvalues.some(z=>Math.abs(z[0])<=margin))){out.status='marginal';out.reason='A numerical real part is near zero; nonlinear behaviour is not determined.'}
    else {out.status='inconclusive';out.reason='No sufficient numerical sign classification at the supported precision.'}
    return out;
  }catch(e){out.reason=errText(e);return out}
}
export function continueEquilibria(system,{parameter,values,...options}={}){
  const initial=options.initial??system.initial;validate(system,options,initial);
  const parameters={...system.parameters,...options.parameters},budget=makeBudget(system);
  options[BUDGET]=budget;
  if(typeof parameter!=='string'||!parameters||!Object.hasOwn(parameters,parameter)||!finite(parameters[parameter]))throw Error('Select an existing numerical parameter.');
  if(!vec(values)||!values.length||values.length>MAX_CONTINUATION_POINTS)throw Error('Use 1–'+MAX_CONTINUATION_POINTS+' finite continuation values.');
  const rows=[];let state=initial.slice(),convergedCount=0;
  for(const value of values){
    const current={...parameters,[parameter]:value};
    let equilibrium,stability=null;
    try{
      equilibrium=findEquilibrium(system,{...options,initial:state,parameters:current});
      if(equilibrium.status==='converged'){
        state=equilibrium.state.slice();convergedCount++;
        stability=localStability(system,{...options,state,parameters:current});
      }
    }catch(e){equilibrium={status:'unresolved',state:null,residual:null,iterations:0,reason:errText(e)}}
    rows.push({value,equilibrium,stability});
  }
  return {parameter,rows,completed:rows.length,convergedCount,rhsEvaluations:budget.calls,estimatedExpressionWork:budget.work,reason:'Previous converged state seeds the next parameter value. Failed points remain visible; no global branch or uniqueness claim.'};
}
