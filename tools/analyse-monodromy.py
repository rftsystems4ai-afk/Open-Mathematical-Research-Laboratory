#!/usr/bin/env python3
"""Generic offline numerical matrix/return-map spectrum; NumPy and SciPy required.
No model-specific equations, network requests, automatic mode removal or proofs.
Input: matrix JSON or object with matrix (or a computed variational-return envelope),
uncertainty, unitMargin, constraintNormals and neutralVectors (each ROW a vector).
Optional numerical projectionTolerance, rankTolerance and neutralTolerance.
Supplied constraints/neutral vectors are checked; full spectrum is always retained.
"""
import argparse,json,math,sys
from decimal import Decimal,InvalidOperation
from pathlib import Path
import numpy as np
from scipy.linalg import eig,svd
MAX_DIMENSION=256
MAX_INPUT_BYTES=32*1024*1024
def numeric(x):
    return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def matrix(x,label,n=None):
    if not isinstance(x,list) or not x or not all(isinstance(r,list) for r in x):raise ValueError(label+' must be a rectangular numeric matrix.')
    width=len(x[0])
    if not width or not all(len(r)==width and all(numeric(v) for v in r) for r in x):raise ValueError(label+' requires finite real values.')
    if n is not None and width!=n:raise ValueError(label+' vectors must have matrix dimension.')
    return np.array(x,dtype=float)
def tolerance(obj,key,default,lo,hi):
    x=obj.get(key,default)
    if not numeric(x) or not lo<=x<=hi:raise ValueError('Invalid '+key+'.')
    return float(x)
def pair(z):return [float(z.real),float(z.imag)]
def complex_matrix(A):return [[pair(z) for z in row] for row in A]
def f_norm(A):
    # Robust scaling for norm estimates, never silently overflow output JSON.
    s=float(np.max(np.abs(A))) if A.size else 0.
    return s*float(np.linalg.norm(A/s,'fro')) if s else 0.
def finite_or_none(x):return float(x) if np.isfinite(x) else None
def spectral(A,uncertainty,margin,vectors=True):
    n=len(A);scale=float(np.max(abs(A))) or 1.
    B=A/scale
    w,L,R=eig(B,left=True,right=True,check_finite=True)
    vals=w*scale
    if not np.isfinite(vals).all():raise ValueError('Eigenvalues outside finite numerical range.')
    # SciPy returns unit-norm left/right eigenvectors. The overlap estimates
    # eigenvalue sensitivity for simple roots, not a guaranteed error bound.
    right=[];left=[];conditions=[];gaps=[];resolved=[]
    for i,z in enumerate(w):
        rr=float(np.linalg.norm(B@R[:,i]-z*R[:,i]))
        lr=float(np.linalg.norm(B.T@L[:,i]-z.conjugate()*L[:,i]))
        ov=abs(np.vdot(L[:,i],R[:,i]));cond=1/ov if ov else math.inf
        gap=min((abs(z-q) for j,q in enumerate(w) if j!=i),default=math.inf)
        right.append(rr);left.append(lr);conditions.append(cond);gaps.append(gap)
        resolved.append(bool(rr<=1e-8 and lr<=1e-8 and cond<1e8 and gap>1e-7))
    normal=bool(np.array_equal(A,A.T) or np.array_equal(A,np.diag(np.diag(A))))
    # For exact symmetric matrices repeated eigenvalues need not be
    # defective; preserve raw vectors but do not claim unique eigenvectors.
    sensitivity=1. if normal else math.sqrt(n)*float(np.linalg.norm(conditions))
    uncertainty_scaled=uncertainty/scale
    estimate=sensitivity*(uncertainty_scaled+max(right+left)+128*n*np.finfo(float).eps)*scale
    mod=abs(vals);rho=float(max(mod));classification='inconclusive'
    sufficiently_resolved=bool(normal or all(resolved)) and np.isfinite(estimate)
    if sufficiently_resolved:
        if np.all(mod+estimate<1-margin):classification='inside'
        elif np.any(mod-estimate>1+margin):classification='outside'
        elif abs(rho-1)<=margin:classification='near-unit'
    if abs(rho-1)<=margin and classification=='inconclusive':classification='near-unit'
    out={'dimension':n,'status':'resolved' if sufficiently_resolved else 'diagnostic-only','classification':classification,'eigenvalues':[pair(z) for z in vals],
         'spectralRadius':rho,'rightResidualsScaled':right,'leftResidualsScaled':left,
         'eigenvalueConditionEstimates':[finite_or_none(x) for x in conditions],
         'scaledEigenvalueGaps':[finite_or_none(g) for g in gaps],'simpleResolvedFlags':resolved,
         'globalSensitivityEstimate':finite_or_none(sensitivity),'estimatedAbsoluteSensitivity':finite_or_none(estimate),
         'limitation':'Full numerical spectrum; clustered or ill-conditioned roots and eigenvectors may be unresolved. Estimated sensitivity is not a bound or stability proof.'}
    if vectors:out.update(rightEigenvectorsColumns=complex_matrix(R),leftEigenvectorsColumns=complex_matrix(L))
    return out
def orthogonal_rows(v,n,label,ranktol):
    A=matrix(v,label,n).T;k=A.shape[1]
    if k>=n:raise ValueError(label+' count must be less than dimension.')
    norms=np.linalg.norm(A,axis=0)
    if np.any(norms==0) or not np.isfinite(norms).all():raise ValueError(label+' includes zero or unnormalizable vectors.')
    A=A/norms
    U,s,_=svd(A,full_matrices=True)
    if len(s)!=k or s[-1]<=ranktol*max(1,s[0]) or s[-1]<=10*ranktol*s[0]:
        raise ValueError(label+' rank is ambiguous or deficient; projection withheld.')
    return U[:,:k],U[:,k:],s
def analyse(data,vectors=True):
    if isinstance(data,list):obj={'matrix':data}
    elif isinstance(data,dict):obj=dict(data)
    else:raise ValueError('Input must be a matrix or object.')
    if 'matrix' not in obj:
        env=obj
        for _ in range(3):
            if isinstance(env,dict) and isinstance(env.get('returnMap'),dict):break
            if not isinstance(env,dict) or not isinstance(env.get('result'),dict):break
            env=env['result']
        if not isinstance(env,dict) or not isinstance(env.get('returnMap'),dict):raise ValueError('No matrix or variational return map found.')
        if env.get('status')!='computed':raise ValueError('Variational return was withheld or did not complete; spectrum not calculated.')
        if env.get('spectralEligibility','numerical-autonomous-diagnostic')!='numerical-autonomous-diagnostic':raise ValueError('This finite map was explicitly withheld from spectral assessment by the producing workflow.')
        obj['matrix']=env['returnMap'].get('fine')
        obj.setdefault('uncertainty',env['returnMap'].get('estimatedEntrySensitivity',0))
        obj.setdefault('unitMargin',env.get('unitMargin',1e-4))
    A=matrix(obj['matrix'],'matrix')
    n=len(A)
    if A.shape!=(n,n) or n>MAX_DIMENSION:raise ValueError('Use square matrix order 1–256.')
    margin=tolerance(obj,'unitMargin',1e-4,0,.99);ptol=tolerance(obj,'projectionTolerance',1e-8,1e-14,1e-2)
    rtol=tolerance(obj,'rankTolerance',1e-10,1e-14,1e-3);ntol=tolerance(obj,'neutralTolerance',1e-6,1e-14,1e-2)
    u=obj.get('uncertainty',0)
    if numeric(u) and u>=0:uncertainty=float(u)*n
    else:
        U=matrix(u,'uncertainty',n)
        if U.shape!=A.shape or np.any(U<0):raise ValueError('Uncertainty must be nonnegative scalar or matching matrix.')
        uncertainty=f_norm(U)
    if not np.isfinite(uncertainty):raise ValueError('Uncertainty outside numerical range.')
    out={'fullSpectrum':spectral(A,uncertainty,margin,vectors),'tangent':None,'neutral':None,'quotient':None,
         'tolerances':{'unitMargin':margin,'projectionTolerance':ptol,'rankTolerance':rtol,'neutralTolerance':ntol},
         'limitation':'Numerical diagnostics on supplied matrix; no proof of periodicity, invariant constraint, neutral quotient correctness or nonlinear attraction.'}
    Q=np.eye(n);scale=max(1,f_norm(A))
    if not np.isfinite(scale):out['tangent']={'status':'withheld','reason':'Matrix norm outside numerical range.'};return out
    if obj.get('constraintNormals'):
        try:
            C,Q,s=orthogonal_rows(obj['constraintNormals'],n,'constraintNormals',rtol)
            leak=f_norm(C.T@A@Q)/scale
            out['tangent']={'status':'checked','dimension':Q.shape[1],'normalizedInvarianceResidual':leak,'normalizedUncertainty':uncertainty/scale,'singularValues':s.tolist()}
            if leak+uncertainty/scale>ptol:
                out['tangent'].update(status='withheld',reason='Supplied constraint tangent not invariant within declared numerical tolerance and estimated uncertainty.')
                return out
            out['tangent']['spectrum']=spectral(Q.T@A@Q,uncertainty,margin,vectors)
        except (ValueError,np.linalg.LinAlgError) as e:out['tangent']={'status':'withheld','reason':str(e)};return out
    if obj.get('neutralVectors'):
        try:
            N,_,s=orthogonal_rows(obj['neutralVectors'],n,'neutralVectors',rtol)
            tangent_leak=f_norm(N-Q@(Q.T@N));unit=f_norm(A@N-N);invariance=f_norm(A@N-N@(N.T@A@N))
            out['neutral']={'status':'checked','dimension':N.shape[1],'tangentResidual':tangent_leak,'unitActionResidual':unit,'invarianceResidual':invariance,'singularValues':s.tolist()}
            if tangent_leak>ptol or unit+uncertainty>ntol or invariance+uncertainty>ntol or N.shape[1]>=Q.shape[1]:
                out['neutral'].update(status='withheld',reason='Supplied neutral subspace fails tangent, +1 action, invariance, or dimension check. No quotient computed.')
                return out
            # Orthogonal complement inside tangent. Invariance of the removed
            # subspace is checked; quotient is a separate compressed map,
            # not an assertion that the complement itself is invariant.
            Z=Q.T@N;W,sz,_=svd(Z,full_matrices=True)
            if sz[-1]<=10*rtol*sz[0]:raise ValueError('Neutral tangent rank ambiguous.')
            Y=Q@W[:,N.shape[1]:]
            out['quotient']={'status':'checked','dimension':Y.shape[1],'spectrum':spectral(Y.T@A@Y,uncertainty,margin,vectors),
                             'limitation':'Separate numerical quotient on explicitly supplied and checked neutral subspace; full spectrum retained.'}
        except (ValueError,np.linalg.LinAlgError) as e:out['neutral']={'status':'withheld','reason':str(e)}
    return out
def checked_number(token):
    try:
        exact=Decimal(token);value=float(token)
        if not math.isfinite(value) or Decimal(str(value))!=exact:
            raise ValueError('JSON number cannot be represented without losing digits or range: '+token[:80])
        return value
    except (OverflowError,InvalidOperation):raise ValueError('Invalid finite JSON number: '+token[:80])
def unique_object(pairs):
    result={}
    for key,value in pairs:
        if key in result:raise ValueError('Duplicate JSON object key: '+key[:80])
        result[key]=value
    return result
def reject_constant(token):raise ValueError('Nonfinite JSON token: '+token)
def parse_input(raw):
    return json.loads(raw,parse_float=checked_number,parse_int=checked_number,parse_constant=reject_constant,object_pairs_hook=unique_object)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input',type=Path);parser.add_argument('--output',type=Path)
    parser.add_argument('--no-vectors',action='store_true',help='Omit raw complex eigenvector matrices.')
    args=parser.parse_args()
    if args.input.stat().st_size>MAX_INPUT_BYTES:raise ValueError('Input exceeds 32 MiB.')
    result=analyse(parse_input(args.input.read_text()),not args.no_vectors)
    text=json.dumps(result,indent=2,allow_nan=False)
    if args.output:args.output.write_text(text+'\n')
    else:print(text)
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,TypeError,OSError,np.linalg.LinAlgError) as e:
        print('Analysis withheld: '+str(e),file=sys.stderr);sys.exit(2)
