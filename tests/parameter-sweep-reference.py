#!/usr/bin/env python3
"""Independent NumPy and analytical reference checks for one-parameter model exploration."""
import json, platform, subprocess, math
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1];rng=np.random.default_rng(20261228)
cases=[];refs=[]
def add(expr,base,param,prange,spacing,xrange,probe,f,df,i):
    lo,hi=xrange;pl,ph=prange;pint=[10,20,40][i%3];xint=[50,100,200][(i//3)%3]
    cases.append(dict(expression=expr,parameters=base,parameter=param,lo=lo,hi=hi,probe=probe,pLo=pl,pHi=ph,spacing=spacing,pIntervals=pint,xIntervals=xint,selected=pint//2))
    refs.append((f,df))
for i in range(12):
    a=round(float(rng.uniform(.2,3)),2);b=round(float(rng.uniform(-2,2)),2)
    add('a*x+b',{'a':a,'b':b},'a',(-4,6),'linear',(-2,3),.75,lambda x,p,b=b:p*x+b,lambda x,p:.0+x,i)
for i in range(10):
    k=round(float(rng.uniform(.2,1.5)),2)
    add('a*exp(k*x)',{'a':1,'k':k},'a',(.05,5),'log',(-1,2),.8,lambda x,p,k=k:p*np.exp(k*x),lambda x,p,k=k:np.exp(k*x),i)
for i in range(10):
    a=round(float(rng.uniform(.2,1.5)),2)
    add('exp(-a*x^2)',{'a':a},'a',(.1,3),'linear',(-2,2),.7,lambda x,p:np.exp(-p*x*x),lambda x,p:-x*x*np.exp(-p*x*x),i)
for i in range(4):
    add('a*x',{'a':1},'a',(-100000,100000),'linear',(-1,1),.25,lambda x,p:p*x,lambda x,p:x,i)
out=json.loads(subprocess.check_output(['node','tests/parameter-sweep-reference.mjs'],input=json.dumps(cases),text=True,cwd=ROOT))
counts={k:0 for k in ['x_coordinates','parameter_coordinates','sample_values','probe_values','min_max','rms_differences','sensitivities','coverage','endpoint_withholding']}
errors={k:0. for k in ['sample_values','probe_values','min_max','rms_differences','sensitivities']};fail=[]
def check(k,cond,ctx):
    if cond:counts[k]+=1
    else:fail.append([k,ctx])
def near(k,a,b,ctx,atol=5e-9,rtol=5e-9):
    if a is None:check(k,False,[ctx,'withheld']);return
    errors[k]=max(errors[k],abs(a-b));check(k,math.isclose(a,b,abs_tol=atol,rel_tol=rtol),ctx)
for i,(s,(f,df),r) in enumerate(zip(cases,refs,out,strict=True)):
    xs=np.linspace(s['lo'],s['hi'],s['xIntervals']+1)
    ps=(np.geomspace if s['spacing']=='log' else np.linspace)(s['pLo'],s['pHi'],s['pIntervals']+1)
    base=f(xs,s['parameters'][s['parameter']])
    for j,x in enumerate(xs):check('x_coordinates',math.isclose(r['xs'][j],x,abs_tol=2e-14,rel_tol=2e-14),[i,j])
    for j,(p,q) in enumerate(zip(ps,r['scenarios'],strict=True)):
        check('parameter_coordinates',math.isclose(q['p'],p,abs_tol=2e-12,rel_tol=2e-12),[i,j])
        ref=f(xs,p)
        for k,y in enumerate(ref):near('sample_values',q['ys'][k],float(y),[i,j,k])
        near('probe_values',q['probe'],float(f(s['probe'],p)),[i,j])
        near('min_max',q['min'],float(np.min(ref)),[i,j,'min']);near('min_max',q['max'],float(np.max(ref)),[i,j,'max'])
        near('rms_differences',q['rms'],float(np.sqrt(np.mean((ref-base)**2))),[i,j])
        check('coverage',q['valid']==len(xs) and q['screenedGaps']==0,[i,j])
        if j in (0,len(ps)-1):check('endpoint_withholding',q['sensitivity']['value'] is None,[i,j])
        else:near('sensitivities',q['sensitivity']['value'],float(df(s['probe'],p)),[i,j],atol=3e-6,rtol=3e-7)
report={'configurations':len(cases),'method':'NumPy independent linear/geometric grids, vectorised analytical functions, RMS differences and analytic parameter derivatives','versions':{'python':platform.python_version(),'numpy':np.__version__,'node':subprocess.check_output(['node','--version'],text=True).strip()},'passing':counts,'maximum_absolute_errors':errors,'failures':fail}
print(json.dumps(report,indent=2,allow_nan=False));raise SystemExit(bool(fail))
