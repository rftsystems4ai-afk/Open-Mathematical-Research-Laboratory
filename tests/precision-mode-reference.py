#!/usr/bin/env python3
"""Independent generic synthetic coefficient-path and two-table references."""
import json, pathlib, subprocess, numpy as np
from scipy.integrate import solve_ivp
from scipy.linalg import eigvals
from math import exp,log
root=pathlib.Path(__file__).resolve().parents[1]
rng=np.random.default_rng(925123)
cases=[];refs=[]
def add(spec,options,func,tag):
    cases.append(dict(spec=spec,options=options));refs.append((func,tag))
def interp(t,rows,col):return np.interp(t,[r[0] for r in rows],[r[col] for r in rows])
def matrix_flow(rows,n,func):
    Y=np.eye(n)
    for l,h in zip(rows,rows[1:]):
        a,b=l[0],h[0]
        sol=solve_ivp(lambda t,y:(func(t,rows)@y.reshape(n,n)).ravel(),[a,b],Y.ravel(),method='DOP853',rtol=2e-13,atol=2e-14)
        assert sol.success;Y=sol.y[:,-1].reshape(n,n)
    return Y
for i in range(24):
    times=[0,.12,.35,.61,1]; z=float(round(rng.uniform(.25,4),5)); u=[0,z,z/2,-z/3,0]; v=u.copy()
    rate=float(round(rng.uniform(-1.1,.8),5)); eps=float(round(rng.uniform(.01,.15),5))
    rows=[[float(t),float(x),float(y)] for t,x,y in zip(times,u,v)]
    spec=dict(matrix=[['exp(x-y)-1+a','q*(x-y)^2'],['-q*exp(x-y)','-1.5']],period=1,parameters={'a':rate,'q':eps},background={'names':['x','y'],'rows':rows})
    f=lambda t,rows,a=rate,q=eps:np.array([[exp(interp(t,rows,1)-interp(t,rows,2))-1+a,q*(interp(t,rows,1)-interp(t,rows,2))**2],[-q*exp(interp(t,rows,1)-interp(t,rows,2)),-1.5]])
    add(spec,dict(mode=0,steps=80),f,'correlated')
# A dependent denominator appears possibly singular on the parent box.
# Every successful child must enclose the entire path. On x=y it is exactly 1.
for amp in (60.,80.,100.,120.):
    rows=[[0,0,0],[.5,amp,amp],[1,0,0]]
    spec=dict(matrix=[['-1/(1+x-y)']],period=1,background={'names':['x','y'],'rows':rows})
    add(spec,dict(mode=0,steps=100),lambda t,rows:np.array([[-1.]]),'correlated')
# Nonlinear exponential coefficient of a nonconstant affine coordinate.
# The independent path range has genuine curvature and adaptive subintervals.
for amp in (.7,1.1,1.7,2.2):
    rows=[[0,0,0,0],[.5,4,4,amp],[1,0,0,0]]
    spec=dict(matrix=[['-1+0.05*exp(x-y+z)']],period=1,background={'names':['x','y','z'],'rows':rows})
    def f(t,rows):return np.array([[-1+0.05*exp(interp(t,rows,1)-interp(t,rows,2)+interp(t,rows,3))]])
    add(spec,dict(mode=0,steps=100),f,'correlated')
for i in range(16):
    a=float(round(rng.uniform(-.75,.75),5)); q=float(round(rng.uniform(.3,.8),5)); rows=[[0,0],[.5,q],[1,0]]
    rows2=[[0,0],[.25,q/2+(0 if i%2==0 else .2)],[.5,q],[.75,q/2],[1,0]]
    spec=dict(matrix=[['a+b']],period=1,parameters={'a':a},background={'names':['b'],'rows':rows},comparisonBackground={'names':['b'],'rows':rows2})
    f=lambda t,rows,a=a:np.array([[a+interp(t,rows,1)]])
    add(spec,dict(modes=[0],steps=100),f,'two-table-same' if i%2==0 else 'two-table-different')
out=json.loads(subprocess.check_output(['node','tests/precision-mode-reference.mjs'],input=json.dumps(cases).encode(),cwd=root))
checks=0;fails=[];maxmap=0;maxgrowth=0;certified=0;subdivisions=0
def check(cond,label,i,extra=None):
    global checks
    checks+=1
    if not cond:fails.append(dict(case=i,check=label,extra=extra))
for i,(case,(f,tag),o) in enumerate(zip(cases,refs,out)):
    s=case['spec'];n=len(s['matrix']);T=s['period'];p=case['options'];bg=s['background']['rows']
    if tag=='correlated':
        targets=[(o,bg)]
        check(o['status']=='resolved','certified dependent path resolved',i,o['reason'])
        certified+=o['coefficientResolution']['fine']['precisionRangeChecks']
        subdivisions+=o['coefficientResolution']['fine']['precisionSubdivisions']
        check(o['coefficientResolution']['fine']['sumUnseenContribution']<o['coefficientResolution']['fine']['legacySumUnseenContribution'] or o['coefficientResolution']['fine']['legacyUnresolvedChecks']>0,'range tighter than legacy or previously unresolved',i)
    else:
        targets=[(o['backgroundComparison']['originalResults'][0],bg),(o['backgroundComparison']['comparisonResults'][0],s['comparisonBackground']['rows'])]
        r=o['results'][0]
        check(r['status']==('resolved' if tag=='two-table-same' else 'withheld'),'joint outcome',i,r['reason'])
        if tag=='two-table-different':check(r['growth'] is None,'joint growth withheld',i)
    for result,rows in targets:
        ref=matrix_flow(rows,n,f);got=np.asarray(result['fineMatrix']);error=float(np.max(abs(ref-got)));maxmap=max(maxmap,error)
        check(error<1e-7,'independent fundamental matrix',i,error)
        expected=log(float(max(abs(eigvals(ref)))))/T
        if result['growth'] is not None:
            error=abs(result['growth']-expected);maxgrowth=max(maxgrowth,error);check(error<1e-7,'independent signed growth',i,error)
        else:check(False,'unexpected individual growth withheld',i,result['reason'])
report=dict(configurations=len(cases),checks=checks,failures=fails,maximum_matrix_absolute_error=maxmap,maximum_growth_absolute_error=maxgrowth,certified_affine_checks=certified,adaptive_subdivisions=subdivisions,reference='SciPy DOP853 on each knot interval, independent direct affine interpolation, SciPy eigenvalues. 32 correlated systems including dependent denominator and curved exponential path; eight same-path and eight changed-path two-table comparisons.')
print(json.dumps(report,indent=2));raise SystemExit(bool(fails))
