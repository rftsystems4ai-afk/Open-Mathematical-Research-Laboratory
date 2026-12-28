#!/usr/bin/env python3
"""Independent NumPy/SciPy comparison of selected frozen model challenges.
No runtime dependency on these packages; only synthetic data."""
import json, subprocess, sys, platform, pathlib
import numpy as np
import scipy
from scipy.optimize import minimize_scalar
root=pathlib.Path(__file__).resolve().parents[1]
rng=np.random.default_rng(20261228)
cases=[];refs=[]
def stats(r,t):
    r=np.asarray(r)
    return dict(n=len(r),rmse=float(np.sqrt(np.mean(r*r))),mae=float(np.mean(np.abs(r))),maxAbs=float(np.max(np.abs(r))),within=int(np.sum(np.abs(r)<=t)))
for index in range(48):
    n=int(rng.integers(8,24)); x=np.linspace(-1.75,2.0,n)+rng.uniform(-.01,.01,n)
    z=np.array([-2.4,-.333, .927,2.75])+rng.uniform(-.005,.005,4)
    if index<24:
        y=1+.7*x-.2*x**2+.08*x**3+rng.normal(0,.03,n)
        observed=1+.7*z-.2*z**2+.08*z**3
        models=[dict(name=m,type=m) for m in ('linear','quadratic','cubic')]+[dict(name='fixed',type='fixed',expression='1+0.7*x-0.2*x^2+0.08*x^3')]
        predictors=[]
        for degree in (1,2,3):
            u=lambda t:2*(t-x.min())/(x.max()-x.min())-1
            b=np.linalg.lstsq(np.vander(u(x),degree+1,increasing=True),y,rcond=None)[0]
            predictors.append((b,lambda t,b=b:np.vander(u(t),len(b),increasing=True)@b))
        predictors.append((np.array([]),lambda a:1+.7*a-.2*a*a+.08*a**3))
    elif index<36:
        y=1.4+.8*np.sin(x)+.17*x+rng.normal(0,.02,n);observed=1.4+.8*np.sin(z)+.17*z
        models=[dict(name='custom',type='custom',bases=['1','sin(x)','x']),dict(name='cubic',type='cubic'),dict(name='fixed',type='fixed',expression='1.4+0.8*sin(x)+0.17*x')]
        design=lambda a:np.column_stack([np.ones(a.size),np.sin(a),a]);b=np.linalg.lstsq(design(x),y,rcond=None)[0]
        u=lambda a:2*(a-x.min())/(x.max()-x.min())-1
        q=np.linalg.lstsq(np.vander(u(x),4,increasing=True),y,rcond=None)[0]
        predictors=[(b,lambda a:design(a)@b),(q,lambda a:np.vander(u(a),4,increasing=True)@q),(np.array([]),lambda a:1.4+.8*np.sin(a)+.17*a)]
    else:
        p=float(rng.uniform(.25,.85));y=np.exp(p*x)+rng.normal(0,.003,n);observed=np.exp(p*z)
        models=[dict(name='bounded',type='bounded',expression='exp(p*x)',pLo=0,pHi=1.2,samples=81),dict(name='quadratic',type='quadratic'),dict(name='fixed',type='fixed',expression='exp(0.5*x)')]
        opt=minimize_scalar(lambda p:np.mean((y-np.exp(p*x))**2),bounds=(0,1.2),method='bounded',options={'xatol':1e-13})
        assert opt.success
        q=np.linalg.lstsq(np.vander(2*(x-x.min())/(x.max()-x.min())-1,3,increasing=True),y,rcond=None)[0]
        predictors=[(np.array([opt.x]),lambda a:np.exp(opt.x*a)),(q,lambda a:np.vander(2*(a-x.min())/(x.max()-x.min())-1,3,increasing=True)@q),(np.array([]),lambda a:np.exp(.5*a))]
    tolerance=.08
    specs=dict(training=np.column_stack([x,y]).tolist(),challenge=z.tolist(),tolerance=tolerance,models=models)
    outcomes=np.column_stack([z,observed])[::-1].tolist()
    cases.append(dict(spec=specs,outcomes=outcomes))
    # evaluate closures within this iteration to preserve current x and parameters
    refs.append([dict(params=b.tolist(),prediction=f(z).tolist(),train=stats(y-f(x),tolerance),challenge=stats(observed-f(z),tolerance)) for b,f in predictors])
res=json.loads(subprocess.run(['node',str(root/'tests/model-studio-reference.mjs')],input=json.dumps(cases),capture_output=True,text=True,check=True).stdout)
counts={'configurations':len(cases),'candidates':0,'coefficients':0,'challenge_predictions':0,'metric_sets':0,'spread_checks':0,'classification_checks':0,'replay_checks':0}
maxdiff={'coefficients':0.,'predictions':0.,'metrics':0.,'spread':0.}
for i,(actual,reference,case) in enumerate(zip(res,refs,cases)):
    assert actual['replay'];counts['replay_checks']+=1
    for row,score,ref in zip(actual['s']['candidates'],actual['outcome']['results'],reference):
        counts['candidates']+=1;assert row['status']=='fitted',(i,row)
        bound=row['type']=='bounded';tol=2e-7 if bound else 1e-10
        p=np.array(row['parameters']);r=np.array(ref['params']);counts['coefficients']+=len(p)
        if len(p):
            d=float(np.max(np.abs(p-r)));maxdiff['coefficients']=max(maxdiff['coefficients'],d);assert d<tol,(i,'parameters',d)
        d=float(np.max(np.abs(np.array(row['predictions'])-ref['prediction'])));counts['challenge_predictions']+=len(row['predictions']);maxdiff['predictions']=max(maxdiff['predictions'],d)
        assert d<(2e-6 if bound else 1e-10),(i,'predictions',d)
        for got,expect in ((row['training'],ref['train']),(score['score'],ref['challenge'])):
            counts['metric_sets']+=1
            for key in ('rmse','mae','maxAbs'):
                d=abs(got[key]-expect[key]);maxdiff['metrics']=max(maxdiff['metrics'],d);assert d<(2e-6 if bound else 1e-10),(i,key,d)
            assert got['within']==expect['within'] and got['n']==expect['n'],(i,got,expect)
        assert score['status']==('within tolerance' if ref['challenge']['within']==ref['challenge']['n'] else 'outside tolerance');counts['classification_checks']+=1
    expected=np.ptp(np.array([r['prediction'] for r in reference]),axis=0)
    observed=np.array([p['spread'] for p in actual['s']['points']])
    d=float(np.max(np.abs(expected-observed)));maxdiff['spread']=max(maxdiff['spread'],d);counts['spread_checks']+=len(expected);assert d<(2e-6 if i>=36 else 1e-10)
out=dict(**counts,maximum_absolute_differences=maxdiff,failures=0,reference='NumPy SVD least squares, analytic fixed equations, SciPy bounded scalar minimisation; synthetic seed 20261228',python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,limits='Selected numerical cases only; no universal accuracy, optimality, causal or statistical proof.')
print(json.dumps(out,indent=2))
