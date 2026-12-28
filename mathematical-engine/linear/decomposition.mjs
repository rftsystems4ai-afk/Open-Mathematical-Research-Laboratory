import {decimal,op,rat,number} from '../parser/arithmetic.mjs';
import {validate} from './elimination.mjs';
const eye=n=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>+(i===j)));
const transpose=A=>A[0].map((_,j)=>A.map(r=>r[j]));
const mul=(A,B)=>A.map(r=>transpose(B).map(c=>r.reduce((s,v,i)=>s+v*c[i],0)));
const err=(A,B)=>Math.hypot(...A.flatMap((r,i)=>r.map((v,j)=>v-B[i][j])));
export function lu(A){validate(A);const n=A.length;if(A[0].length!==n)throw Error('LU requires a square matrix');const U=A.map(r=>[...r]),L=eye(n),P=eye(n),tol=Math.max(...A.flat().map(Math.abs))*1e-12;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(U[i][k])>Math.abs(U[p][k]))p=i;if(Math.abs(U[p][k])<=tol)throw Error('Zero or small pivot: LU not resolved at tolerance');[U[k],U[p]]=[U[p],U[k]];[P[k],P[p]]=[P[p],P[k]];for(let j=0;j<k;j++)[L[k][j],L[p][j]]=[L[p][j],L[k][j]];for(let i=k+1;i<n;i++){L[i][k]=U[i][k]/U[k][k];for(let j=k;j<n;j++)U[i][j]-=L[i][k]*U[k][j];U[i][k]=0}}return {P,L,U,residual:err(mul(P,A),mul(L,U))}}
export function qr(A,b){validate(A,b);if(!b)throw Error("Missing target");const n=A.length,m=A[0].length,R=A.map(r=>[...r]),Q=eye(n),tol=Math.max(...A.flat().map(Math.abs))*1e-12;for(let k=0;k<Math.min(n,m);k++){const v=R.slice(k).map(r=>r[k]),norm=Math.hypot(...v);if(norm===0)continue;v[0]+=(v[0]>=0?1:-1)*norm;const len=Math.hypot(...v);for(let i=0;i<v.length;i++)v[i]/=len;for(let j=k;j<m;j++){const t=2*v.reduce((s,x,i)=>s+x*R[k+i][j],0);v.forEach((x,i)=>R[k+i][j]-=t*x)}for(let i=0;i<n;i++){const t=2*v.reduce((s,x,j)=>s+x*Q[i][k+j],0);v.forEach((x,j)=>Q[i][k+j]-=t*x)}}let solution=null,fitResidual=null;if(n>=m&&Array.from({length:m},(_,i)=>Math.abs(R[i][i])>tol).every(Boolean)){const y=transpose(Q).map(r=>r.reduce((s,v,i)=>s+v*b[i],0));solution=Array(m).fill(0);for(let i=m-1;i>=0;i--)solution[i]=(y[i]-solution.reduce((s,v,j)=>s+(j>i?R[i][j]*v:0),0))/R[i][i];fitResidual=Math.hypot(...A.map((r,i)=>r.reduce((s,v,j)=>s+v*solution[j],0)-b[i]))}return {Q,R,residual:err(A,mul(Q,R)),orthogonality:err(mul(transpose(Q),Q),eye(n)),solution,fitResidual}}
export function svd(A,b){
validate(A,b);
if(!b)throw Error('Missing target');
const n=A.length,m=A[0].length,scale=Math.max(...A.flat().map(Math.abs))||1;
const B=A.map(r=>r.map(v=>v/scale)),V=eye(m);
let converged=false,sweeps=0;for(;sweeps<100;sweeps++){let changed=false;for(let p=0;p<m;p++)for(let q=p+1;q<m;q++){let a=0,d=0,c=0;for(const r of B){a+=r[p]**2;d+=r[q]**2;c+=r[p]*r[q]}if(a<=1e-30||d<=1e-30||Math.abs(c)<=1e-13*Math.sqrt(a)*Math.sqrt(d))continue;const t0=(d-a)/(2*c),t=(t0>=0?1:-1)/(Math.abs(t0)+Math.hypot(1,t0)),cs=1/Math.hypot(1,t),sn=t*cs;for(const M of [B,V])for(const r of M){const x=r[p],y=r[q];r[p]=cs*x-sn*y;r[q]=sn*x+cs*y}changed=true}if(!changed){converged=true;break}}if(!converged)throw Error('SVD failed to converge');
const norms=transpose(B).map(r=>Math.hypot(...r)),order=norms.map((_,i)=>i).sort((i,j)=>norms[j]-norms[i]),singular=order.map(i=>norms[i]*scale),tol=(singular[0]||0)*1e-10,rank=singular.filter(s=>s>tol).length,U=B.map(r=>order.slice(0,rank).map(i=>r[i]/norms[i])),Vr=V.map(r=>order.slice(0,rank).map(i=>r[i])),reconstructed=A.map((r,i)=>r.map((_,j)=>singular.slice(0,rank).reduce((s,v,k)=>s+U[i][k]*v*Vr[j][k],0))),pseudo=Array.from({length:m},(_,i)=>Array.from({length:n},(_,j)=>singular.slice(0,rank).reduce((s,v,k)=>s+Vr[i][k]*U[j][k]/v,0))),solution=pseudo.map(r=>r.reduce((s,v,i)=>s+v*b[i],0));const orthogonality=rank?err(mul(transpose(U),U),eye(rank)):0;
const residual=err(A,reconstructed);
if(rank>Math.min(m,n)||!Number.isFinite(residual)||residual/scale>1e-8||orthogonality>1e-9||
  ![...singular,...pseudo.flat(),...solution].every(Number.isFinite))throw Error('SVD unresolved at numerical precision');
return {U,V:Vr,singular,rank,condition:rank===Math.min(n,m)&&rank?singular[0]/singular[rank-1]:null,residual,orthogonality,pseudoinverse:pseudo,solution,fitResidual:Math.hypot(...A.map((r,i)=>r.reduce((s,v,j)=>s+v*solution[j],0)-b[i])),converged:converged?1:0,sweeps}}

export function pca(A,count){validate(A);const n=A.length,m=A[0].length;if(n<2||!Number.isInteger(count)||count<1||count>Math.min(n,m))throw Error('PCA requires at least two observations and a valid component count');const offset=A[0].map((x,j)=>A.reduce((s,r)=>s+(r[j]-x)/n,0)),mean=offset.map((x,j)=>A[0][j]+x),C=A.map(r=>r.map((v,j)=>(v-A[0][j])-offset[j])),d=svd(C,Array(n).fill(0));if(!d.converged)throw Error('SVD did not converge');const retained=Math.min(count,d.rank),components=d.V.map(r=>r.slice(0,retained)),scores=C.map(r=>Array.from({length:retained},(_,j)=>r.reduce((s,v,i)=>s+v*components[i][j],0))),variance=d.singular.map(s=>s*s/(n-1)),total=variance.reduce((s,v)=>s+v,0),explained=variance.map(v=>total?v/total:0),reconstructed=scores.map(r=>mean.map((v,j)=>v+r.reduce((s,x,i)=>s+x*components[j][i],0)));if(!Number.isFinite(total)||(!total&&d.rank)) throw Error('PCA variance outside numerical range');
return {mean,components,scores,variance,explained:total?explained:null,retained,explainedTotal:total?explained.slice(0,retained).reduce((s,v)=>s+v,0):null,reconstructed,residual:err(A,reconstructed),totalVariance:total}}

export function symmetricEigen(A){validate(A);const n=A.length;if(!n||A.some(r=>r.length!==n||!r.every(Number.isFinite)))throw Error('Square finite matrix required');if(A.some((r,i)=>r.some((v,j)=>v!==A[j][i])))throw Error('This solver requires an exactly symmetric matrix');const D=A.map(r=>[...r]),V=eye(n),scale=Math.max(...A.flat().map(Math.abs)),tol=scale*1e-13;let iterations=0,converged=false;for(;iterations<100*n*n;iterations++){let p=0,q=0,best=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(D[i][j])>best){best=Math.abs(D[i][j]);p=i;q=j}if(best<=tol){converged=true;break}const a=D[p][p],b=D[q][q],c=D[p][q],tau=(b-a)/(2*c),t=(tau>=0?1:-1)/(Math.abs(tau)+Math.hypot(1,tau)),cs=1/Math.hypot(1,t),sn=t*cs;for(let i=0;i<n;i++)if(i!==p&&i!==q){const x=D[i][p],y=D[i][q];D[i][p]=D[p][i]=cs*x-sn*y;D[i][q]=D[q][i]=sn*x+cs*y}D[p][p]=a-t*c;D[q][q]=b+t*c;D[p][q]=D[q][p]=0;for(const r of V){const x=r[p],y=r[q];r[p]=cs*x-sn*y;r[q]=sn*x+cs*y}}const order=Array.from({length:n},(_,i)=>i).sort((i,j)=>D[j][j]-D[i][i]),eigenvalues=order.map(i=>D[i][i]),vectors=V.map(r=>order.map(i=>r[i])),scaled=vectors.map(r=>r.map((v,j)=>v*eigenvalues[j])),AV=mul(A,vectors);return {eigenvalues,vectors,eigenpairResiduals:eigenvalues.map((_,j)=>Math.hypot(...AV.map((r,i)=>r[j]-scaled[i][j]))),residual:err(A,mul(scaled,transpose(vectors))),orthogonality:err(mul(transpose(vectors),vectors),eye(n)),traceError:Math.abs(eigenvalues.reduce((s,v)=>s+v,0)-A.reduce((s,r,i)=>s+r[i],0)),converged:+converged,iterations}}

export function characteristic(A){
  validate(A);const n=A.length;
  if(n<1||n>8||A.some(r=>r.length!==n||!r.every(Number.isFinite)))throw Error('Finite square matrix of order 1–8 required');
  const scale=Math.max(...A.flat().map(Math.abs))||1,sc=decimal(String(scale));
  const raw=rationalCharacteristic(A),scaled=raw.map((v,i)=>i?divR(v,powR(sc,i)):v);
  return {coefficients:raw.map(number),scaledCoefficients:scaled.map(number),scale,cayleyHamiltonResidual:0};
}
// Rational characteristic polynomial of the exact stored decimal matrix.
// The scaled polynomial is converted to floating-point only after exact cancellation.
function rationalCharacteristic(A){
  const n=A.length,M=A.map(r=>r.map(x=>decimal(String(x)))),I=eye(n).map(r=>r.map(x=>rat(BigInt(x))));
  let B=I;const c=[rat(1n)];
  for(let j=1;j<=n;j++){
    B=rationalProduct(M,B);
    let tr=rat(0n);for(let i=0;i<n;i++)tr=op('+',tr,B[i][i]);
    const v=op('/',tr,rat(-BigInt(j)));c.push(v);
    for(let i=0;i<n;i++)B[i][i]=op('+',B[i][i],v);
  }
  if(B.some(r=>r.some(v=>v[0]!==0n)))throw Error('Exact Cayley–Hamilton check failed');
  return c;
}
const addR=(a,b)=>op('+',a,b),subR=(a,b)=>op('-',a,b),mulR=(a,b)=>op('*',a,b),divR=(a,b)=>op('/',a,b);
const powR=(a,k)=>op('^',a,rat(BigInt(k)));
const intR=x=>rat(BigInt(x));
export function spectral3(A){
  validate(A);
  if(A.length>3)throw Error('General complex roots currently support orders 1–3; characteristic polynomials support orders 1–8');
  const n=A.length;if(A[0].length!==n)throw Error('Square matrix required');
  const scale=Math.max(...A.flat().map(Math.abs))||1,sc=decimal(String(scale)),raw=rationalCharacteristic(A),cRat=raw.map((v,i)=>i?divR(v,powR(sc,i)):v),c=cRat.map(number);
  const triangular=A.every((r,i)=>r.every((x,j)=>j>=i||x===0))||A.every((r,i)=>r.every((x,j)=>j<=i||x===0));
  let roots,exactValues=null;
  if(triangular)exactValues=A.map((r,i)=>[r[i],0]);
  else if(n===2){
    const d=subR(powR(cRat[1],2),mulR(intR(4),cRat[2]));
    if(!d[0]){const x=number(divR(raw[1],intR(-2)));exactValues=[[x,0],[x,0]]}
    else{
      const v=number(d);
      if(Math.abs(v)<1e-12)throw Error('Distinct roots are too closely spaced or ill-conditioned at working precision; eigenvalues withheld.');
      if(v>0){
        const q=-.5*(c[1]+(c[1]>=0?1:-1)*Math.sqrt(v));
        roots=[[q,0],[c[2]/q,0]];
      }else roots=[[-c[1]/2,Math.sqrt(-v)/2],[-c[1]/2,-Math.sqrt(-v)/2]];
    }
  }else{
    const [,a,b,d]=cRat;
    const P=subR(b,divR(powR(a,2),intR(3)));
    const Q=addR(subR(divR(mulR(intR(2),powR(a,3)),intR(27)),divR(mulR(a,b),intR(3))),d);
    const D=addR(divR(powR(Q,2),intR(4)),divR(powR(P,3),intR(27)));
    if(!D[0]){
      // For an exact repeated root, rational formula avoids spurious complex pairs.
      const shift=divR(a,intR(3));
      if(!P[0])exactValues=Array.from({length:3},()=>[number(mulR(mulR(shift,intR(-1)),sc)),0]);
      else{
        const u=subR(divR(mulR(intR(3),Q),P),shift);
        const v=subR(divR(mulR(intR(-3),Q),mulR(intR(2),P)),shift);
        exactValues=[[number(mulR(u,sc)),0],[number(mulR(v,sc)),0],[number(mulR(v,sc)),0]];
      }
    }else{
      const disc=number(D),p=number(P),q=number(Q);
      if(Math.abs(disc)<1e-12)throw Error('Distinct roots are too closely spaced or ill-conditioned at working precision; eigenvalues withheld.');
      if(disc>0){
        const u=Math.cbrt(-q/2+(q<=0?1:-1)*Math.sqrt(disc)),v=u===0?0:-p/(3*u);
        roots=[[u+v-c[1]/3,0],[-(u+v)/2-c[1]/3,Math.sqrt(3)*(u-v)/2],[-(u+v)/2-c[1]/3,-Math.sqrt(3)*(u-v)/2]];
      }else if(p<0){
        const t=Math.acos(Math.max(-1,Math.min(1,-q/(2*Math.sqrt(-(p**3)/27)))))/3,r=2*Math.sqrt(-p/3);
        roots=Array.from({length:3},(_,j)=>[r*Math.cos(t-2*Math.PI*j/3)-c[1]/3,0]);
      }else throw Error('Inconsistent cubic discriminant at working precision; eigenvalues withheld.');
    }
  }
  if(exactValues)roots=exactValues.map(r=>r.map(x=>x/scale));
  const eigenvalues=exactValues??roots.map(r=>r.map(x=>x*scale));
  const residuals=roots.map(([x,y])=>{let re=1,im=0;for(const v of c.slice(1)){const r=re*x-im*y+v;im=re*y+im*x;re=r}return Math.hypot(re,im)});
  if(![...eigenvalues.flat(),...residuals].every(Number.isFinite))throw Error('Eigenvalues outside supported numerical range');
  return {coefficients:raw.map(number),scaledCoefficients:c,scale,cayleyHamiltonResidual:0,eigenvalues,scaledPolynomialResiduals:residuals};
}

function squareCheck(A){validate(A);if(!Array.isArray(A)||A.length<1||A.length>8||A.some(r=>!Array.isArray(r)||r.length!==A.length||!r.every(Number.isFinite)))throw Error('Finite square matrix of order 1–8 required')}
function checked(M){if(M.some(r=>r.some(x=>!Number.isFinite(x))))throw Error('Numerical overflow');return M}
function rationalProduct(A,B) {
  const columns=transpose(B);
  return A.map(r=>columns.map(c=>r.reduce((s,v,i)=>op('+',s,op('*',v,c[i])),rat(0n))));
}
export function matrixPower(A,k){
  squareCheck(A);
  if(!Number.isInteger(k)||k<0||k>100)throw Error('Integer power must be 0–100');
  let R=eye(A.length).map(r=>r.map(v=>rat(BigInt(v))));
  let B=A.map(r=>r.map(v=>decimal(String(v)))),p=k;
  while(p){
    if(p%2)R=rationalProduct(R,B);
    p=Math.floor(p/2);
    if(p)B=rationalProduct(B,B);
  }
  return {power:R.map(r=>r.map(number)),exponent:k};
}
// Exact finite series for a nilpotent matrix. Zero is tested on rational pairs,
// never inferred from a small floating-point power.
function nilpotentExponential(A,t){
  const n=A.length,I=eye(n).map(r=>r.map(v=>rat(BigInt(v)))),M=A.map(r=>r.map(x=>decimal(String(x))));
  const powers=[I];let P=I,k=0;
  for(k=1;k<=n;k++){
    P=rationalProduct(P,M);
    if(P.every(r=>r.every(v=>v[0]===0n)))break;
    powers.push(P);
  }
  if(k>n)return null;
  const tr=decimal(String(t));let factor=rat(1n),sum=I;
  for(let j=1;j<k;j++){
    factor=divR(mulR(factor,tr),intR(j));
    sum=sum.map((r,i)=>r.map((v,h)=>addR(v,mulR(factor,powers[j][i][h]))));
  }
  return {exponential:sum.map(r=>r.map(number)),squarings:0,terms:k-1,nilpotentIndex:k,relativeRoundoffEstimate:null};
}
const normInf=A=>Math.max(...A.map(r=>r.reduce((s,v)=>s+Math.abs(v),0)));
function expCore(A,t){
  const n=A.length,N=A.map(r=>r.map(v=>v*t)),norm=normInf(N);
  if(!Number.isFinite(norm)||norm>1e8)throw Error('Scaled matrix norm exceeds supported range');
  // B has infinity norm no greater than 0.5; fixed 20 terms make tail < 1e-24.
  const s=Math.max(0,Math.ceil(Math.log2(norm/.5))),B=N.map(r=>r.map(v=>v/2**s));
  let R=eye(n),T=eye(n),terms=20;
  for(let j=1;j<=terms;j++){T=mul(T,B).map(r=>r.map(v=>v/j));R=R.map((r,i)=>r.map((v,k)=>v+T[i][k]));}
  // Conservative normwise rounding estimate, not a formal interval certificate.
  // Propagate absolute perturbations under squaring: (R+E)^2-R^2=RE+ER+E^2.
  const safety=512*Number.EPSILON;
  let error=safety;
  for(let j=0;j<s;j++){
    const rnorm=normInf(R);
    error=2*rnorm*error+error*error+safety*rnorm*rnorm;
    R=checked(mul(R,R));
    if(R.some(row=>row.every(x=>x===0)))throw Error('Matrix exponential lost a row to underflow');
    if(!Number.isFinite(error))throw Error('Matrix exponential roundoff estimate exceeded numerical range; result withheld.');
  }
  const estimate=error/Math.max(normInf(R),Number.MIN_VALUE);
  if(!Number.isFinite(estimate)||estimate>1e-8)throw Error('Matrix exponential accuracy could not be supported by the conservative roundoff estimate; result withheld.');
  return {exponential:checked(R),squarings:s,terms,nilpotentIndex:null,relativeRoundoffEstimate:estimate};
}
export function matrixExponential(A,t){
  squareCheck(A);if(!Number.isFinite(t)||Math.abs(t)>100)throw Error('Time must be finite and between -100 and 100');
  const norm=normInf(A.map(r=>r.map(v=>v*t)));if(!Number.isFinite(norm)||norm>1e8)throw Error('Scaled matrix norm exceeds supported range');
  const R=nilpotentExponential(A,t)??expCore(A,t);
  // Independent exact nilpotent evaluation at t/2, but semigroup remains self-consistency
  // evidence only. A floating squaring of huge nonnormal exact outputs can itself lose accuracy.
  const H=nilpotentExponential(A,t/2)??expCore(A,t/2),S=checked(mul(H.exponential,H.exponential));
  return {...R,time:t,semigroupResidual:err(R.exponential,S),relativeSemigroupResidual:err(R.exponential,S)/Math.max(1,Math.hypot(...R.exponential.flat()))};
}

export function complexEigenvectors(A){const r=spectral3(A),n=A.length,scale=r.scale,add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],prod=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],abs=a=>Math.hypot(...a),div=(a,b)=>{const d=b[0]**2+b[1]**2;return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d]};const real=[],imag=[],residuals=[],resolved=[];for(const lambda of r.eigenvalues){const M=A.map((row,i)=>row.map((v,j)=>[v/scale-(i===j?lambda[0]/scale:0),i===j?-lambda[1]/scale:0])),piv=[];let row=0;for(let j=0;j<n&&row<n;j++){let p=row;for(let i=row+1;i<n;i++)if(abs(M[i][j])>abs(M[p][j]))p=i;if(abs(M[p][j])<=1e-8)continue;[M[row],M[p]]=[M[p],M[row]];const z=M[row][j];M[row]=M[row].map(v=>div(v,z));for(let i=0;i<n;i++)if(i!==row){const q=M[i][j];M[i]=M[i].map((v,k)=>sub(v,prod(q,M[row][k])))}piv.push(j);row++}const free=Array.from({length:n},(_,i)=>i).find(i=>!piv.includes(i));if(free===undefined)throw Error('Eigenvector unresolved at tolerance');const v=Array.from({length:n},()=>[0,0]);v[free]=[1,0];piv.forEach((j,i)=>v[j]=M[i][free].map(x=>-x));const norm=Math.hypot(...v.flat());v.forEach((z,i)=>v[i]=z.map(x=>x/norm));const res=Math.hypot(...A.flatMap((r,i)=>sub(r.reduce((s,x,j)=>add(s,prod([x/scale,0],v[j])),[0,0]),prod(lambda.map(x=>x/scale),v[i]))));if(!Number.isFinite(res)||res>1e-7)throw Error('Eigenpair residual exceeds tolerance');real.push(v.map(z=>z[0]));imag.push(v.map(z=>z[1]));residuals.push(res);resolved.push(+(res<=1e-7))}return {eigenvalues:r.eigenvalues,vectorRealRows:real,vectorImagRows:imag,scaledEigenpairResiduals:residuals,resolved}}
