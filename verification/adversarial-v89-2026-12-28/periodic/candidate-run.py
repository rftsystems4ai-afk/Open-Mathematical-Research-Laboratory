import os
#!/usr/bin/env python3
import json,math,collections,itertools,subprocess,platform,pathlib
import numpy as np
import scipy
from scipy.linalg import expm,eigvals
rng=np.random.default_rng(891229)
cases=[];refs=[]
def linear(A,c=None,start=None):
 A=np.asarray(A,dtype=float);n=len(A);names=list('xyzu')[:n]
 c=np.zeros(n) if c is None else np.asarray(c);start=c if start is None else np.asarray(start)
 def fmt(x):return format(float(x),'.12g')
 rates={names[i]:'+ '.join(f'({fmt(A[i,j])})*({names[j]}-({fmt(c[j])}))' for j in range(n) if A[i,j]!=0) or '0' for i in range(n)}
 # reconstruct coefficients according to parsed literal values
 A=np.array([[float(fmt(v)) for v in r] for r in A]);c=np.array([float(fmt(v)) for v in c])
 return dict(nodeFields=names,edgeFields=[],nodes=[start.tolist()],edges=[],parameters={},nodeRates=rates,edgeRates={},fluxes={}),A,c
def scalar(expr,x=0,params={}):
 return dict(nodeFields=['x'],edgeFields=[],nodes=[[x]],edges=[],parameters=params,nodeRates={'x':expr},edgeRates={},fluxes={})
def add(spec,method,options,label,ref):
 cases.append(dict(spec=spec,method=method,options=options));refs.append((label,ref))
# Well-conditioned stable/unstable + oscillatory + repeated/defective matrices
for i in range(90):
 n=1+i%4
 w=rng.uniform(.1,2,size=n);w*=(-1 if i%3!=0 else 1)
 if i%5==0 and n>1:w[0]*=-1
 A=np.diag(w)+np.triu(rng.uniform(-2,2,size=(n,n)),1)
 if i%7==0 and n>1:A=np.diag(w)+np.diag(np.full(n-1,3.),1);np.fill_diagonal(A,w[0])
 if i%3==1:
  Q,_=np.linalg.qr(rng.normal(size=(n,n)));A=Q@A@Q.T
 spec,A,c=linear(A)
 add(spec,'stability',{},'linear ordinary',A)
 if i<60:
  add(spec,'periodic',dict(period=.4,steps=24,closureTolerance=1e-8,derivativeTolerance=1e-4),'linear flow',A)
 c=rng.uniform(-2,2,size=n);start=c+rng.uniform(-1,1,size=n)
 spec,A,c=linear(A,c,start)
 add(spec,'equilibrium',dict(tolerance=1e-10,maxIterations=20),'affine equilibrium',(A,c))
# near-zero & nonnormal cases with triangular exact eigenvalues
for exp in [2,4,6,8,10,12,14,16,20,24]:
 for sign in [-1,1]:
  a=sign*10.**(-exp)
  for k in [0,1,1e5]:
   A=np.array([[a,k],[0,-1.]])
   spec,A,c=linear(A)
   add(spec,'stability',{},'near/nonnormal',A)
   if exp in [4,8,12,20] and k in [0,1]:
    add(spec,'periodic',dict(period=.5,steps=24),'near/nonnormal flow',A)
for e in [4,6,8,10,12,16,20,24,28,32]:
 # Smooth, hidden small-scale derivative reversals, derivative at 0 = plus or minus one
 for sign in [-1,1]:
  expr=f'({sign})*x*(x^2-1e-{e})/(x^2+1e-{e})'
  add(scalar(expr),'stability',{},'sharp rational',np.array([[-sign]]))
  if e>=8:add(scalar(expr),'periodic',dict(period=1,steps=24),'sharp rational flow',np.array([[-sign]]))
for expr in ['abs(x)','-abs(x)','abs(x)+x','x^0.5','sqrt(abs(x))','x*abs(x)','x^3','-x^3','x^2','0']:
 add(scalar(expr),'stability',{},'corner/marginality',expr)
 add(scalar(expr),'periodic',dict(period=.4,steps=24),'corner/marginality flow',expr)
# frequency oscillations: genuine closed return; wrong period should withhold
for k in [.5,1,2,4]:
 spec,A,c=linear([[0,-k],[k,0]],start=[1,0])
 for factor in [1,.9,1.1]:add(spec,'periodic',dict(period=2*math.pi/k*factor,steps=120,closureTolerance=1e-6,derivativeTolerance=1e-4),'oscillator closure',(A,factor))
# periodic forced scalar: exact steady periodic initial, correct multiplier
for a in [.1,.5,1,2,4]:
 x0=-2*math.pi/(a*a+4*math.pi**2)
 add(scalar('-a*x+sin(2*pi*t)',x0,{'a':a}),'periodic',dict(period=1,steps=100,closureTolerance=1e-6,derivativeTolerance=1e-4),'forced return',a)
add(scalar('t-.5'),'periodic',dict(period=1,steps=32),'nonperiodic forcing',None)
# Stiff equilibrium flow must not give a false classification
for a in [-100,-1000,-1e5,100,1000]:
 add(scalar(f'({a})*x'),'periodic',dict(period=1,steps=8),'stiff flow',a)
# Branch following / fold and restart from last converged state
for start in [1,-1]:
 add(scalar('a-x^2',start,{'a':1}),'continuation',dict(parameter='a',values=[1,.5,.1,.01,0,-.01,-.1,.01,.1,.5,1],tolerance=1e-12,maxIterations=80),'fold branch',start)
counts=collections.Counter();withheld=collections.Counter();failures=[];adverse=[];maxerr=collections.defaultdict(float)
def ck(k,c,i,d=None):
 if c:counts[k]+=1
 else:failures.append(dict(check=k,case=i,settings=cases[i],details=d))
def adv(k,i,d):
 adverse.append(dict(kind=k,case=i,settings=cases[i],details=d))
def classification(A,flow=False,T=1):
 ev=eigvals(A); q=max(ev.real)
 if flow:q=max(np.abs(np.exp(T*ev)))-1
 return 'stable' if q< -1e-11 else 'unstable' if q>1e-11 else 'near-zero'
def compare_matrix(k,X,A,i,tol):
 X=np.array(X);err=float(np.max(np.abs(X-A)));maxerr[k]=max(maxerr[k],err)
 ck(k,np.allclose(X,A,rtol=tol,atol=tol),i,[X.tolist(),A.tolist(),err])
def complex_compare(k,computed,expected,i):
 a=np.array([complex(*z) for z in computed]);b=np.array(expected)
 err=min(max(abs(a[j]-p[j]) for j in range(len(a))) for p in itertools.permutations(b));maxerr[k]=max(maxerr[k],float(err))
 # Eigenvalues of defective matrices are ill-conditioned. Record coordinate error
 # but compare only up to scale-aware tolerance, not an exact root certificate.
 if err>1e-3*max(1,max(abs(b))):adv(k,i,[computed,[[float(z.real),float(z.imag)] for z in b],float(err)])
 else:counts[k]+=1
h=pathlib.Path(__file__).with_name('candidate-harness.mjs')
for start in range(0,len(cases),12):
 result=json.loads(subprocess.check_output(['node',str(h)],input=json.dumps(cases[start:start+12]),text=True))
 for i,r in enumerate(result,start):
  label,ref=refs[i];c=cases[i];mode=c['method'];s=c['options']
  if 'error' in r:adv('unexpected input rejection',i,r);continue
  status=r['status'] if 'status' in r else None
  counts['completed configurations']+=1
  if label=='affine equilibrium':
   A,target=ref
   if status=='converged':
    y=np.array(r['state']);res=float(np.max(np.abs(A@(y-target))))
    ck('equilibrium residual',res<2e-9,i,[r,res])
    err=float(np.max(np.abs(y-target)));maxerr['equilibrium location']=max(maxerr['equilibrium location'],err)
    ck('equilibrium location',err<2e-7,i,[r,target.tolist()])
   else:withheld[label]+=1
  elif label=='fold branch':
   for row in r['rows']:
    p=row['value'];e=row['equilibrium'];q=e['status'];y=e['state']
    if p<0:ck('fold absent root withheld',q!='converged',i,row)
    elif q=='converged':
     ck('fold residual',abs(p-y[0]**2)<2e-11,i,row)
     if p>0:ck('fold branch sign',y[0]*ref>0,i,row)
     if p==0 and row['stability'] and row['stability']['status'] in ('stable','unstable'):
      adv('fold approximate root nonzero derivative classification',i,row)
    else:withheld[label]+=1
  elif label.startswith('corner'):
   e=ref
   if e in ['abs(x)','-abs(x)','abs(x)+x','x^0.5','sqrt(abs(x))']:
    ck('nondifferentiable withheld',status not in ['stable','unstable'],i,[e,status,r.get('reason')])
   else:
    ck('zero derivative no false stability',status not in ['stable','unstable'],i,[e,status,r.get('reason')])
  elif label=='oscillator closure':
   A,factor=ref
   if factor!=1:
    ck('false period rejected',r['closure'] is not None and not r['closure']['passed'] and r['multipliers'] is None,i,r['closure'])
   else:
    ck('closed rotation return',r['closure']['passed'],i,r['closure'])
    ck('rotation no false attraction',status not in ['stable','unstable'],i,status)
    if r['flowMapJacobian'] and r['flowMapJacobian']['matrix'] is not None:compare_matrix('oscillator map',r['flowMapJacobian']['matrix'],np.eye(2),i,1e-4)
  elif label=='forced return':
   if status=='stable':
    compare_matrix('forced map',r['flowMapJacobian']['matrix'],np.array([[math.exp(-ref)]]),i,5e-5)
    ck('forcing period sampled consistent',r['timePeriodicity']['status']=='sampled-consistent',i,r['timePeriodicity'])
   else:withheld[label]+=1
  elif label=='nonperiodic forcing':
   ck('nonperiodic forcing withheld',status=='unresolved' and r['timePeriodicity']['status']=='sampled-inconsistent',i,r['timePeriodicity'])
  elif label=='stiff flow':
   if status in ['stable','unstable']:
    ck('stiff not wrong sign',(status=='stable')==(ref<0),i,r)
   else:withheld[label]+=1
  else:
   A=ref;flow=mode=='periodic';T=s.get('period',1);truth=classification(A,flow,T)
   if status in ['stable','unstable']:
    if truth!='near-zero' and status!=truth:
     adv('wrong local sign '+label,i,dict(expected=truth,reported=status,jacobian=(r.get('flowMapJacobian') or r.get('jacobian')),reason=r.get('reason')))
    elif truth=='near-zero':adv('near-zero confident sign',i,dict(expected=truth,reported=status,matrix=A.tolist()))
    else:counts['classification '+label]+=1
   else:withheld[label+':'+status]+=1
   J=r.get('flowMapJacobian') or r.get('jacobian')
   if J and J['matrix'] is not None:
    expected=expm(T*A) if flow else A
    if label.startswith('sharp'):
     err=float(np.max(np.abs(np.array(J['matrix'])-expected)));maxerr[label]=max(maxerr[label],err)
     if err<2e-4:counts['matrix '+label]+=1
    else:
     compare_matrix('flow matrix' if flow else 'local matrix',J['matrix'],expected,i,2e-4 if flow else 2e-6)
    ev=r.get('multipliers') if flow else r.get('eigenvalues')
    if ev and not label.startswith('sharp'):complex_compare('return multipliers' if flow else 'local eigenvalues',ev,eigvals(expected),i)
report=dict(seed=891229,configurations=len(cases),by_mode=collections.Counter(c['method'] for c in cases),passing=counts,withheld=withheld,failures=failures,adverse=adverse,maximum_absolute_errors=maxerr,versions=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,node=subprocess.check_output(['node','--version'],text=True).strip()))
print(json.dumps(report,indent=2,allow_nan=False))
