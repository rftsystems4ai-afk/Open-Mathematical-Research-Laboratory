// Small real-matrix spectral diagnostics. Eigenvalues, residuals and
// condition estimates are numerical evidence, not interval certificates.
import {characteristic,spectral3,symmetricEigen} from './decomposition.mjs';
import {decimal,op,rat} from '../parser/arithmetic.mjs';
export const MODE_SPECTRUM_LIMITS=Object.freeze({dimension:8,maxIterations:4000});
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const abs=z=>Math.hypot(z[0],z[1]),add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],conj=a=>[a[0],-a[1]],scaleZ=(a,x)=>[a[0]*x,a[1]*x];
function div(a,b){const d=b[0]*b[0]+b[1]*b[1];return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d]}
const zero=()=>[0,0];
function sqrtZ(z){
  const r=abs(z);if(r===0)return [0,0];
  if(z[0]>=0){const x=Math.sqrt((r+z[0])/2);return [x,z[1]/(2*x)]}
  const y=(z[1]<0?-1:1)*Math.sqrt((r-z[0])/2);
  return [z[1]/(2*y),y];
}
const eye=n=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>[+(i===j),0]));
const complexFinite=z=>Array.isArray(z)&&z.length===2&&z.every(finite);
function eigen2(a,b,c,d){
  const m=scaleZ(add(a,d),.5),h=scaleZ(sub(a,d),.5),s=sqrtZ(add(mul(h,h),mul(b,c)));
  return [add(m,s),sub(m,s)];
}
function qrComplex(A){
  const n=A.length,R=A.map(r=>r.map(z=>z.slice())),Q=eye(n);
  // Complex Householder reflections: unitary and stable for singular shifts.
  for(let k=0;k<n;k++){
    const v=R.slice(k).map(r=>r[k].slice()),norm=Math.hypot(...v.flat());
    if(norm===0)continue;
    const mag=abs(v[0]),phase=mag===0?[1,0]:scaleZ(v[0],1/mag);
    v[0]=add(v[0],scaleZ(phase,norm));const len=Math.hypot(...v.flat());
    if(!(len>0&&finite(len)))throw Error('Complex QR reflection unresolved.');
    for(let i=0;i<v.length;i++)v[i]=scaleZ(v[i],1/len);
    for(let j=k;j<n;j++){
      let dot=zero();for(let i=0;i<v.length;i++)dot=add(dot,mul(conj(v[i]),R[k+i][j]));
      dot=scaleZ(dot,2);for(let i=0;i<v.length;i++)R[k+i][j]=sub(R[k+i][j],mul(v[i],dot));
    }
    for(let i=0;i<n;i++){
      let dot=zero();for(let j=0;j<v.length;j++)dot=add(dot,mul(Q[i][k+j],v[j]));
      dot=scaleZ(dot,2);for(let j=0;j<v.length;j++)Q[i][k+j]=sub(Q[i][k+j],mul(dot,conj(v[j])));
    }
    for(let i=k+1;i<n;i++)R[i][k]=zero();
  }
  return {Q,R};
}
function product(A,B){return A.map(r=>r.map((_,j)=>r.reduce((s,v,k)=>add(s,mul(v,B[k][j])),zero())))}
function qrEigen(A,maxIterations){
  let M=A.map(r=>r.map(v=>[v,0])),active=A.length,iterations=0,stalled=0;const roots=[];
  while(active){
    if(active===1){roots.push(M[0][0]);break}
    const bottom=M[active-1],rowNorm=Math.hypot(...bottom.slice(0,active-1).flat()),last=bottom[active-1];
    const tolerance=2e-13*Math.max(1,abs(last),...M.slice(-2).flat().map(abs));
    if(rowNorm<=tolerance){roots.push(last);active--;M=M.slice(0,active).map(r=>r.slice(0,active));stalled=0;continue}
    if(active===2){roots.push(...eigen2(M[0][0],M[0][1],M[1][0],M[1][1]));break}
    if(iterations>=maxIterations)throw Error('Shifted complex QR iteration limit reached; roots withheld.');
    let shifts=eigen2(M[active-2][active-2],M[active-2][active-1],M[active-1][active-2],last);
    let shift=abs(sub(shifts[0],last))<=abs(sub(shifts[1],last))?shifts[0]:shifts[1];
    if(stalled>0&&stalled%24===0)shift=add(last,[.5*rowNorm,.25*rowNorm]);
    const shifted=M.map((r,i)=>r.map((z,j)=>i===j?sub(z,shift):z));
    const {Q,R}=qrComplex(shifted);M=product(R,Q).map((r,i)=>r.map((z,j)=>i===j?add(z,shift):z));
    if(M.some(r=>r.some(z=>!complexFinite(z))))throw Error('Complex QR outside numerical range.');
    iterations++;stalled++;
  }
  return {roots,iterations,method:'shifted complex Householder QR'};
}
function exactNormal(A){
  if(A.every((r,i)=>r.every((x,j)=>x===A[j][i])))return true;
  // Exact rational arithmetic on stored decimal values, not a tolerance
  // test that might misidentify a nearly defective matrix as normal.
  try{
    const R=A.map(r=>r.map(x=>decimal(String(x)))),n=A.length;
    for(let i=0;i<n;i++)for(let j=i;j<n;j++){
      let d=rat(0n);for(let k=0;k<n;k++)d=op('+',d,op('-',op('*',R[k][i],R[k][j]),op('*',R[i][k],R[j][k])));
      if(d[0]!==0n)return false;
    }
    return true;
  }catch{return false}
}
function nullVector(A,lambda,transpose=false){
  const n=A.length,M=A.map((r,i)=>r.map((v,j)=>sub([transpose?A[j][i]:v,0],i===j?lambda:zero()))),perm=Array.from({length:n},(_,i)=>i);
  let rank=0;
  for(let k=0;k<n-1;k++){
    let pi=k,pj=k,best=0;
    for(let i=k;i<n;i++)for(let j=k;j<n;j++){const q=abs(M[i][j]);if(q>best){best=q;pi=i;pj=j}}
    if(best<=2e-12)break;
    [M[k],M[pi]]=[M[pi],M[k]];
    for(let i=0;i<n;i++)[M[i][k],M[i][pj]]=[M[i][pj],M[i][k]];
    [perm[k],perm[pj]]=[perm[pj],perm[k]];
    for(let i=k+1;i<n;i++){
      const f=div(M[i][k],M[k][k]);for(let j=k+1;j<n;j++)M[i][j]=sub(M[i][j],mul(f,M[k][j]));
      M[i][k]=zero();
    }
    rank++;
  }
  const x=Array.from({length:n},zero);x[rank]=[1,0];
  for(let i=rank-1;i>=0;i--){
    let s=zero();for(let j=i+1;j<n;j++)s=add(s,mul(M[i][j],x[j]));
    x[i]=div(scaleZ(s,-1),M[i][i]);
  }
  const norm=Math.hypot(...x.flat());if(!(norm>0&&finite(norm)))throw Error('Eigenvector reconstruction unresolved.');
  const v=Array.from({length:n},zero);for(let i=0;i<n;i++)v[perm[i]]=scaleZ(x[i],1/norm);
  const residual=A.map((r,i)=>sub(r.reduce((s,a,j)=>add(s,scaleZ(v[j],transpose?A[j][i]:a)),zero()),mul(lambda,v[i])));
  return {v,rank,residual:Math.hypot(...residual.flat())};
}
function polynomialCheck(A,roots){
  // Exact decimal coefficient calculation on the scaled input. Compare all
  // reconstructed coefficients as well as individual polynomial residuals;
  // a tiny residual alone can miss duplicated roots or missing clusters.
  const c=characteristic(A).coefficients;
  let p=[[1,0]];
  for(const r of roots){
    const q=Array.from({length:p.length+1},zero);
    for(let i=0;i<p.length;i++){q[i]=add(q[i],p[i]);q[i+1]=sub(q[i+1],mul(p[i],r))}
    p=q;
  }
  const coefError=Math.max(...p.map((z,j)=>abs(sub(z,[c[j],0]))/Math.max(1,Math.abs(c[j]))));
  const residuals=roots.map(z=>{
    let f=[1,0],bound=1;for(const v of c.slice(1)){f=add(mul(f,z),[v,0]);bound=bound*abs(z)+Math.abs(v)}
    return abs(f)/Math.max(Number.MIN_VALUE,bound,1);
  });
  return {coefficientError:coefError,maxPolynomialResidual:Math.max(...residuals)};
}
function input(A,opts){
  if(!Array.isArray(A)||A.length<1||A.length>MODE_SPECTRUM_LIMITS.dimension||
    Array.from(A).some(r=>!Array.isArray(r)||r.length!==A.length||!Array.from(r).every(finite)))throw Error('Use a finite real square matrix of order 1–8.');
  if(!opts||typeof opts!=='object'||Array.isArray(opts)||Object.keys(opts).some(k=>!['uncertainty','unitMargin','maxIterations'].includes(k)))throw Error('Invalid spectrum settings.');
  const {uncertainty=0,unitMargin=1e-4,maxIterations=1200}=opts;
  if(!finite(unitMargin)||unitMargin<0||unitMargin>=1)throw Error('Unit margin must be finite and in [0,1).');
  if(!Number.isInteger(maxIterations)||maxIterations<1||maxIterations>MODE_SPECTRUM_LIMITS.maxIterations)throw Error('Use 1–4000 QR iterations.');
  const U=finite(uncertainty)&&uncertainty>=0?A.map(r=>r.map(()=>uncertainty)):uncertainty;
  if(!Array.isArray(U)||U.length!==A.length||Array.from(U).some(r=>!Array.isArray(r)||r.length!==A.length||!Array.from(r).every(x=>finite(x)&&x>=0)))throw Error('Uncertainty must be a finite nonnegative scalar or matching matrix.');
  return {U,unitMargin,maxIterations};
}
export function analyseModeSpectrum(A,options={}){
  const {U,unitMargin,maxIterations}=input(A,options),n=A.length,scale=Math.max(...A.flat().map(Math.abs))||1;
  const B=A.map(r=>r.map(x=>x/scale)),normal=exactNormal(A);
  const base={status:'withheld',eigenvalues:null,spectralRadius:null,classification:'inconclusive',reason:null,dimension:n,unitMargin,normalAtStoredDecimals:normal,
    method:null,iterations:null,diagnostics:null,leadingModes:[],leadingModeNote:'Squared magnitudes of normalized right eigenvectors in the supplied coordinate basis; not physical participation factors or independently resolved directions of a repeated root.',classificationNote:'Numerical spectral diagnostic with estimated sensitivity only; not a proof of stability or attraction.'};
  try{
    let result;
    const triangular=A.every((r,i)=>r.every((x,j)=>j>=i||x===0))||A.every((r,i)=>r.every((x,j)=>j<=i||x===0));
    const symmetric=A.every((r,i)=>r.every((x,j)=>x===A[j][i]));
    if(triangular)result={roots:B.map((r,i)=>[r[i],0]),iterations:0,method:'exact triangular diagonal'};
    else if(symmetric){
      const r=symmetricEigen(B);if(!r.converged)throw Error('Symmetric eigenvalue iteration did not converge.');
      result={roots:r.eigenvalues.map(x=>[x,0]),iterations:r.iterations,method:'symmetric Jacobi'};
    }else if(n<=3){
      try{const r=spectral3(B);result={roots:r.eigenvalues,iterations:0,method:'exact-decimal characteristic and low-order roots'}}
      catch{result=qrEigen(B,maxIterations)}
    }else result=qrEigen(B,maxIterations);
    base.method=result.method;base.iterations=result.iterations;
    let roots=result.roots;
    if(roots.length!==n||!roots.every(complexFinite))throw Error('Eigenvalue estimates outside numerical range.');
    roots=roots.map(z=>[z[0],Math.abs(z[1])<=1e-13*Math.max(1,abs(z))?0:z[1]]);
    const polynomial=polynomialCheck(B,roots);
    if(!Object.values(polynomial).every(finite)||polynomial.coefficientError>1e-8||polynomial.maxPolynomialResidual>1e-9)
      throw Error('Independent characteristic polynomial residual or coefficient reconstruction failed; roots withheld.');
    const gaps=roots.map((z,i)=>Math.min(...roots.map((q,j)=>i===j?Infinity:abs(sub(z,q))))),minGap=Math.min(...gaps);
    const pairChecks=[],rightVectors=[];let maxResidual=0,maxCondition=1;
    for(let j=0;j<n;j++){
      const z=roots[j],right=nullVector(B,z),left=nullVector(B,z,true);
      const residual=Math.max(right.residual,left.residual);maxResidual=Math.max(maxResidual,residual);
      if(residual>1e-8||!finite(residual))throw Error('Independent matrix eigenpair residual failed; roots withheld.');
      let condition=1;
      if(!normal){
        const overlap=abs(right.v.reduce((s,v,i)=>add(s,mul(left.v[i],v)),zero()));
        condition=overlap>0?1/overlap:Infinity;
        if(right.rank<n-1||left.rank<n-1||!finite(condition)||condition>1e8)
          throw Error('Eigenvectors are not independently resolved or are strongly ill-conditioned; roots withheld.');
      }
      maxCondition=Math.max(maxCondition,condition);
      pairChecks.push({residual,condition,gap:finite(gaps[j])?gaps[j]*scale:null});rightVectors.push({v:right.v,rank:right.rank});
    }
    // Global sensitivity heuristic from a normalized right eigenbasis and its
    // biorthogonal left vectors. Exact normal matrices have condition one.
    const globalSensitivity=normal?1:Math.sqrt(n)*Math.hypot(...pairChecks.map(x=>x.condition));
    const scaledUncertainty=Math.hypot(...U.flat().map(x=>x/scale));
    const scaledError=globalSensitivity*(scaledUncertainty+maxResidual+128*n*Number.EPSILON);
    if(!finite(scaledError)||(!normal&&(minGap<=1e-7||scaledError>=minGap/8)))
      throw Error('Near-repeated or sensitivity-dominated eigenvalue estimates; roots withheld.');
    const error=scaledError*scale,eigenvalues=roots.map(z=>scaleZ(z,scale));
    if(!finite(error)||!eigenvalues.every(complexFinite))throw Error('Scaled roots or uncertainty outside numerical range.');
    const rho=Math.max(...eigenvalues.map(abs)),moduli=eigenvalues.map(abs);
    if(!finite(rho))throw Error('Spectral radius outside numerical range.');
    base.status='resolved';base.eigenvalues=eigenvalues;base.spectralRadius=rho;
    const leadingTolerance=Math.max(error,1e-10*Math.max(1,rho));
    base.leadingModes=eigenvalues.flatMap((z,i)=>{
      if(Math.abs(abs(z)-rho)>leadingTolerance||rightVectors[i].rank<n-1||gaps[i]<=Math.max(1e-7,8*scaledError))return [];
      const v=rightVectors[i].v;return [{index:i,eigenvalue:z,vector:v,squaredMagnitudes:v.map(x=>x[0]**2+x[1]**2),condition:pairChecks[i].condition,residualScaled:pairChecks[i].residual}];
    });
    base.diagnostics={...polynomial,maxEigenpairResidualScaled:maxResidual,maxEigenvalueCondition:maxCondition,globalSensitivityEstimate:globalSensitivity,estimatedAbsoluteEigenvalueSensitivity:error,minimumSeparation:finite(minGap)?minGap*scale:null,pairChecks};
    if(moduli.every(v=>v+error<1-unitMargin)){base.classification='inside';base.reason='All estimated multipliers are inside the unit circle with numerical sensitivity and margin.'}
    else if(moduli.some(v=>v-error>1+unitMargin)){base.classification='outside';base.reason='At least one estimated multiplier is outside the unit circle with numerical sensitivity and margin.'}
    else if(Math.abs(rho-1)<=unitMargin){base.classification='near-unit';base.reason='Spectral radius is near the unit circle; attraction or repulsion is unresolved.'}
    else{base.classification='inconclusive';base.reason='Estimated sensitivity overlaps the required unit-circle margin.'}
    return base;
  }catch(e){base.reason=String(e?.message??e);return base}
}
