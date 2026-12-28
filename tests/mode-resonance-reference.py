#!/usr/bin/env python3
"""Independent SciPy reference for generic finite-time linear mode evolution.
Constant flows use expm; time-dependent and aligned background flows use
adaptive DOP853 independent of the lab's fixed RK4 grid."""
from pathlib import Path
import math,collections,json,platform,subprocess
import numpy as np
import scipy
from scipy.linalg import expm,eigvals
from scipy.integrate import solve_ivp
rng=np.random.default_rng(912891)
ROOT=Path(__file__).resolve().parents[1]
cases=[];refs=[]
def add(spec,options,Afun=None,exact=None,classification=True,tag=''):
 cases.append(dict(spec=spec,options=options));refs.append((Afun,exact,classification,tag))
def mat(A):return [[format(float(x),'.10g') for x in r] for r in A]
# Constant diagonal, nonnormal and general real matrices.
for i in range(48):
 n=1+i%6; T=float(rng.uniform(.2,1.5));d=rng.uniform(.2,1.5,size=n)*(-1 if i%3 else 1)
 A=np.diag(d);A+=np.triu(rng.uniform(-.5,.5,size=(n,n)),1)
 if i%4==1:A+=np.tril(rng.uniform(-.15,.15,size=(n,n)),-1)
 E=mat(A);A=np.array(E,dtype=float)
 add(dict(matrix=E,parameters={},period=T),dict(mode=0,steps=80,tolerance=1e-5),exact=expm(T*A),tag='constant')
# Time-dependent parametric/Mathieu family with normalized period.
for i in range(36):
 k=round(float(rng.uniform(2.3,4)),3);q=round(float(rng.uniform(.1,3.5)),3);d=round(float(rng.uniform(.02,.2)),3)
 add(dict(matrix=[['0','1'],['-(k^2+q*cos(2*pi*t))','-d']],parameters={'q':q,'d':d},period=1),dict(mode=k,steps=100,tolerance=1e-5),
     Afun=lambda t,k=k,q=q,d=d:np.array([[0,1],[-(k*k+q*math.cos(2*math.pi*t)),-d]]),tag='Mathieu')
# Time-dependent scalar functions with analytical integral; phase offset and
# symbolic periodicity exercise nonzero background seam.
for i in range(24):
 a=round(float(rng.uniform(-.8,.8)),3);b=round(float(rng.uniform(.1,1)),3);phi=round(float(rng.uniform(.05,.7)),3)
 add(dict(matrix=[['a+b*cos(2*pi*t+phi)']],parameters={'a':a,'b':b,'phi':phi},period=1),dict(mode=0,steps=100,tolerance=1e-5),
     exact=np.array([[math.exp(a)]]),tag='periodic scalar')
# Piecewise-linear sampled backgrounds, nonuniform knots and independent
# reference splitting at the same knots, but adaptive integration.
for i in range(32):
 k=round(float(rng.uniform(.3,2)),3);b0=round(float(rng.uniform(-.3,.3)),3)
 ts=[0,.11,.37,.3702,.71,1]; ys=[b0]+[round(float(rng.uniform(-.6,.6)),3) for _ in range(4)]+[b0]
 add(dict(matrix=[['0','1'],['-(k^2+b)','-0.15']],parameters={},period=1,background={'names':['b'],'rows':[[t,y] for t,y in zip(ts,ys)]}),
     dict(mode=k,steps=80,tolerance=1e-5),Afun=lambda t,k=k,ts=ts,ys=ys:np.array([[0,1],[-(k*k+np.interp(t,ts,ys)),-.15]]),tag='sampled background')
# Nonperiodic endpoint/forcing; finite terminal map valid, growth withheld.
for i in range(8):
 a=round(float(rng.uniform(.2,1.0)),3)
 add(dict(matrix=[['a*t']],parameters={'a':a},period=1),dict(mode=0,steps=60,tolerance=1e-5),exact=np.array([[math.exp(a/2)]]),classification=False,tag='nonperiodic')
counts=collections.Counter();withheld=collections.Counter();fail=[];errs=collections.defaultdict(float)
def check(k,v,i,d=None):
 if v:counts[k]+=1
 else:fail.append(dict(check=k,case=i,tag=refs[i][3],input=cases[i],details=d))
def exact_flow(case,Af):
 s=case['spec'];n=len(s['matrix']);T=s['period'];Y=np.eye(n)
 ts=[0,T] if 'background' not in s else [x[0] for x in s['background']['rows']]
 for a,b in zip(ts[:-1],ts[1:]):
  sol=solve_ivp(lambda t,y:(Af(t)@y.reshape(n,n)).ravel(),(a,b),Y.ravel(),method='DOP853',rtol=2e-13,atol=1e-14,max_step=(b-a)/20)
  assert sol.success;Y=sol.y[:,-1].reshape(n,n)
 return Y
for start in range(0,len(cases),12):
 out=json.loads(subprocess.check_output(['node','tests/mode-resonance-reference.mjs'],input=json.dumps(cases[start:start+12]),cwd=ROOT,text=True))
 for i,r in enumerate(out,start):
  Af,exact,periodic,tag=refs[i];s=cases[i]['spec'];exact=exact if exact is not None else exact_flow(cases[i],Af)
  if r['fineMatrix'] is None:
   fail.append(dict(check='finite map unexpectedly unavailable',case=i,tag=tag,details=r));continue
  M=np.array(r['fineMatrix']);err=float(np.max(np.abs(M-exact)));errs['matrix_'+tag]=max(errs['matrix_'+tag],err)
  check('matrix_'+tag,np.allclose(M,exact,atol=2e-6,rtol=2e-6),i,err)
  cols=np.linalg.norm(M,axis=0);check('column amplification',np.allclose(r['columnAmplifications'],cols,atol=1e-13,rtol=1e-13),i)
  check('refinement step ratio',r['fineSteps']==2*r['coarseSteps'],i)
  expectedrho=max(abs(eigvals(exact)))
  if r['spectralRadius'] is None:
   withheld[tag+':'+r['status']]+=1;continue
  rho=r['spectralRadius'];delta=abs(rho-expectedrho);errs['spectral_radius']=max(errs['spectral_radius'],delta)
  check('spectral radius',math.isclose(rho,float(expectedrho),abs_tol=3e-6,rel_tol=3e-6),i,[rho,float(expectedrho)])
  if not periodic:
   check('nonperiodic growth withheld',r['growth'] is None and r['periodicity']['status']=='sampled-inconsistent' and r['classification']=='inconclusive',i,r['periodicity']);continue
  check('periodicity sampled status',r['periodicity']['status'] in ['time-independent','sampled-consistent'],i,r['periodicity'])
  if r['growth'] is None:withheld[tag+':growth']+=1;continue
  expectedgrowth=math.log(expectedrho)/s['period'];delta=abs(r['growth']-expectedgrowth);errs['growth']=max(errs['growth'],delta)
  check('signed growth',math.isclose(r['growth'],expectedgrowth,abs_tol=4e-6,rel_tol=4e-6),i,[r['growth'],expectedgrowth])
  if r['classification'] in ['inside','outside']:
   check('resolved unit-circle sign',(r['classification']=='inside')==(expectedrho<1),i,[r['classification'],float(expectedrho)])
  else:withheld[tag+':classification '+r['classification']]+=1
report=dict(seed=912891,configurations=len(cases),passing=counts,withheld=withheld,failures=fail,maximum_absolute_errors=errs,versions=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,node=subprocess.check_output(['node','--version'],text=True).strip()),method='SciPy matrix exponential, adaptive DOP853 independent matrix flow, eigvals, analytic scalar integrals; coordinate amplifications via NumPy; finite sampled numerical diagnostics only.')
print(json.dumps(report,indent=2,allow_nan=False));raise SystemExit(bool(fail))
