#!/usr/bin/env python3
"""Independent NumPy SVD least squares, metrics and sample predictions."""
import json, math, platform, subprocess
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(20261228)
cases=[]; basis=[]
def add(model,x,y,holdout=0,bases=None,f=None):
    cases.append(dict(model=model,data=np.column_stack((x,y)).tolist(),holdout=holdout,bases=bases))
    basis.append(f)
for i in range(36):
    degree=i%3+1;n=11+i*2
    origin=[-10.,0.,1e6,1e15][i%4];span=[3.,18.,100.,1e3][i%4]
    x=origin+np.sort(rng.uniform(0,span,n))
    if i%4==0: x[1]=x[0]
    if i%5==0: rng.shuffle(x)
    u=2*(x-x.min())/np.ptp(x)-1
    a=rng.uniform(-4,4,degree+1)
    y=np.polynomial.polynomial.polyval(u,a)+rng.normal(0,.05,n)
    factor=[1.,1e-60,1e60][(i//3)%3]
    add(['linear','quadratic','cubic'][degree-1],x,y*factor,5 if i%2 else 0)
custom=[
 (['1','x','sin(x)'],lambda x:np.column_stack([np.ones_like(x),x,np.sin(x)])),
 (['1','exp(x)','cos(x)'],lambda x:np.column_stack([np.ones_like(x),np.exp(x),np.cos(x)])),
 (['1','x^2','sqrt(x)','log(x)'],lambda x:np.column_stack([np.ones_like(x),x*x,np.sqrt(x),np.log(x)])),
 (['x','x^3'],lambda x:np.column_stack([x,x**3])),
]
for i in range(32):
    names,f=custom[i%4];x=rng.uniform(.2,3,30+i)
    y=f(x)@rng.uniform(-3,3,len(names))+rng.normal(0,.02,len(x))
    add('custom',x,y,5 if i%2 else 0,names,f)
# Held-out arbitrary shifts must not influence the training solve.
x=np.arange(20.);y=3+4*x;y[4::5]+=99
add('linear',x,y,5)
# Constant y, repeated x, high and low y scales.
add('linear',np.array([1.,1.,2.,3.,3.]),np.ones(5)*5.)
add('linear',np.array([1e99,2e99,3e99]),np.array([1e-100,2e-100,3e-100]))
r=json.loads(subprocess.check_output(['node','tests/model-fit-reference.mjs'],input=json.dumps(cases),text=True,cwd=ROOT))
counts={k:0 for k in ['coefficients','predictions','residuals','rmse','mae','r2','partition','curve','condition']};errors={k:0. for k in ['coefficients','predictions','residuals','rmse','mae','r2','curve']};fail=[]
def check(k,cond,ctx):
    if cond:counts[k]+=1
    else:fail.append([k,ctx])
def near(k,a,b,scale,ctx,tol=2e-9):
    if a is None or not math.isfinite(a):check(k,False,[ctx,'nonfinite']);return
    e=abs(a-b)/scale;errors[k]=max(errors[k],e);check(k,e<=tol,[ctx,e,a,b])
for i,(s,f,q) in enumerate(zip(cases,basis,r,strict=True)):
    xy=np.asarray(s['data']);x,y=xy.T;lo,hi=x.min(),x.max()
    if f is None:
        p={'linear':2,'quadratic':3,'cubic':4}[s['model']]
        f=lambda t,p=p:np.polynomial.polynomial.polyvander(2*(t-lo)/(hi-lo)-1,p-1)
    A=f(x);hold=(np.arange(len(x))+1)%5==0 if s['holdout'] else np.zeros(len(x),dtype=bool)
    mask=~hold;scale=np.max(np.abs(A[mask]),axis=0)
    ys=max(np.max(np.abs(y[mask])),1e-200)
    c,rss,rank,sv=np.linalg.lstsq(A[mask]/scale,y[mask]/ys,rcond=None);c=c*ys/scale
    pred=A@c;res=y-pred;ys=max(np.max(np.abs(y)),np.max(np.abs(pred)),1e-200)
    for j,v in enumerate(c):near('coefficients',q['coefficients'][j],float(v),ys/scale[j],[i,j])
    check('condition',rank==len(c) and 1<=q['condition']<=1e7,i)
    for j,row in enumerate(q['rows']):
        near('predictions',row['predicted'],float(pred[j]),ys,[i,j]);near('residuals',row['residual'],float(res[j]),ys,[i,j]);check('partition',row['group']==('holdout' if hold[j] else 'training'),[i,j])
    for name,m in [('training',mask),('holdout',hold)]:
        if not m.any():check('partition',q[name] is None,[i,name]);continue
        rmse=ys*np.sqrt(np.mean((res[m]/ys)**2));mae=np.mean(np.abs(res[m]))
        near('rmse',q[name]['rmse'],float(rmse),ys,[i,name]);near('mae',q[name]['mae'],float(mae),ys,[i,name])
        std=np.std(y[m]/ys)
        if np.ptp(y[m])==0:check('r2',q[name]['r2'] is None,[i,name])
        else:
            ref=1-(rmse/ys/std)**2;near('r2',q[name]['r2'],float(ref),max(1,abs(ref)),[i,name],1e-7)
    cx=np.array([v['x'] for v in q['curve']]);py=f(cx)@c
    for j,v in enumerate(q['curve']):near('curve',v['y'],float(py[j]),ys,[i,j])
report=dict(configurations=len(cases),method='Independent NumPy SVD on column-scaled training matrix, analytic basis arrays and residual statistics; deterministic seed 20261228.',versions={'python':platform.python_version(),'numpy':np.__version__,'node':subprocess.check_output(['node','--version'],text=True).strip()},passing=counts,maximum_scaled_absolute_errors=errors,failures=fail)
print(json.dumps(report,indent=2,allow_nan=False));raise SystemExit(bool(fail))
