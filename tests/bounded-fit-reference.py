#!/usr/bin/env python3
import json, subprocess, platform, math
from pathlib import Path
import numpy as np
import scipy
from scipy.optimize import minimize_scalar
ROOT=Path(__file__).resolve().parents[1]; rng=np.random.default_rng(20261228)
models=[('exp(-p*x)',lambda x,p:np.exp(-p*x),.2,2.5),('1/(1+p*x)',lambda x,p:1/(1+p*x),.1,3.),('sqrt(1+p*x)',lambda x,p:np.sqrt(1+p*x),.1,3.),('sin(p*x)',lambda x,p:np.sin(p*x),.1,1.4)]
cases=[];refs=[]
for i in range(48):
    expr,f,lo,hi=models[i%4]
    x=rng.uniform(.15,1,20+i);truth=rng.uniform(lo+.15*(hi-lo),hi-.15*(hi-lo));y=f(x,truth)
    if i%3:y=y+rng.normal(0,.001,len(x))
    hold=5 if i%2 else 0
    cases.append(dict(model='bounded',data=np.column_stack([x,y]).tolist(),expression=expr,pLo=lo,pHi=hi,samples=[21,41,81][i%3],holdout=hold))
    refs.append(f)
out=json.loads(subprocess.check_output(['node','tests/model-fit-reference.mjs'],input=json.dumps(cases),cwd=ROOT,text=True));fail=[];counts=dict(parameters=0,objectives=0,grid=0,predictions=0,holdout=0);maxerr={k:0. for k in counts}
def check(k,a,b,i,tol):
    err=abs(a-b);maxerr[k]=max(maxerr[k],err)
    if err<=tol:counts[k]+=1
    else:fail.append([k,i,a,b,err])
for i,(c,q,f) in enumerate(zip(cases,out,refs,strict=True)):
    x,y=np.asarray(c['data']).T;hold=(np.arange(len(x))+1)%5==0 if c['holdout'] else np.zeros(len(x),dtype=bool);train=~hold
    score=lambda p:np.sqrt(np.mean((y[train]-f(x[train],p))**2))
    opt=minimize_scalar(score,bounds=(c['pLo'],c['pHi']),method='bounded',options={'xatol':1e-12})
    p=q['search']['parameter'];check('parameters',p,float(opt.x),i,2e-7);check('objectives',q['training']['rmse'],float(opt.fun),i,2e-8)
    for j,ref in enumerate(np.linspace(c['pLo'],c['pHi'],c['samples'])):check('grid',q['search']['candidates'][j]['rmse'],float(score(ref)),[i,j],2e-12)
    pred=f(x,p)
    for j,row in enumerate(q['rows']):check('predictions',row['predicted'],float(pred[j]),[i,j],2e-12)
    if hold.any():check('holdout',q['holdout']['rmse'],float(np.sqrt(np.mean((y[hold]-pred[hold])**2))),i,2e-12)
print(json.dumps(dict(configurations=len(cases),method='SciPy independent bounded scalar minimisation of analytically defined NumPy functions; comparison of every sampled training objective and predicted data value.',versions={'python':platform.python_version(),'numpy':np.__version__,'scipy':scipy.__version__},passing=counts,maximum_absolute_errors=maxerr,failures=fail),indent=2,allow_nan=False));raise SystemExit(bool(fail))
