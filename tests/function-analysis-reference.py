#!/usr/bin/env python3
"""Independent selected comparisons of numerical function analysis against analytical results and SciPy integration."""
import json, math, platform, subprocess
from pathlib import Path
import numpy as np
import scipy
from scipy.integrate import quad
ROOT=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(20261228)
cases=[];refs=[]
def add(expr,params,lo,hi,point,f,df,roots,turns,n=200):
    cases.append(dict(expression=expr,parameters=params,lo=lo,hi=hi,point=point,intervals=n))
    refs.append((f,df,roots,turns))
for _ in range(18):
    a=round(float(rng.uniform(.2,3)),2); b=round(float(rng.uniform(-.8,.8)),2); c=round(float(rng.uniform(.2,1.5)),2)
    # f=a(x-b)^2-c, roots separated within [-4,4].
    add('a*(x-b)^2-c',{'a':a,'b':b,'c':c},-4,4,1.5,
        lambda x,a=a,b=b,c=c:a*(x-b)**2-c,lambda x,a=a,b=b:2*a*(x-b),
        [b-math.sqrt(c/a),b+math.sqrt(c/a)],[('minimum',b)])
for _ in range(12):
    a=round(float(rng.uniform(.4,2)),2);k=round(float(rng.uniform(.2,1.3)),2)
    add('a*exp(k*x)',{'a':a,'k':k},-1,2,.65,lambda x,a=a,k=k:a*math.exp(k*x),lambda x,a=a,k=k:a*k*math.exp(k*x),[],[],600)
for _ in range(12):
    a=round(float(rng.uniform(.5,2)),2)
    add('a*sin(x)',{'a':a},.1,3,1,lambda x,a=a:a*math.sin(x),lambda x,a=a:a*math.cos(x),[],[('maximum',math.pi/2)],600)
for a in [.5,1,1.5,2]:
    add('a*x^4',{'a':a},-1,2,.75,lambda x,a=a:a*x**4,lambda x,a=a:4*a*x**3,[],[('minimum',0)],600)
out=json.loads(subprocess.check_output(['node','tests/function-analysis-reference.mjs'],input=json.dumps(cases),text=True,cwd=ROOT))
passes={'root_count':0,'root_positions':0,'turn_count':0,'turn_positions':0,'turn_values':0,'tangent_slope':0,'integral':0}
errors={'root':0.,'turn':0.,'turn_value':0.,'tangent':0.,'integral':0.};fails=[]
def ck(k,v,ctx):
    if v:passes[k]+=1
    else:fails.append([k,ctx])
def err(k,a,b):
    v=abs(a-b);errors[k]=max(errors[k],v);return v
for i,(s,ref,r) in enumerate(zip(cases,refs,out,strict=True)):
    f,df,roots,turns=ref
    # Quartic even root is only claimed if sampled equality occurs; avoid claiming all roots.
    found=r['roots']['candidates']
    if s['expression']!='a*x^4':
        ck('root_count',len(found)==len(roots),[i,len(found),roots])
        for q,x in zip(found,roots):ck('root_positions',err('root',q['x'],x)<2e-8,[i,q,x])
    else:
        ck('root_count',all(abs(q['x'])<1e-8 for q in found),i)
    cand=r['turns']['candidates']
    ck('turn_count',len(cand)==len(turns),[i,len(cand),turns])
    for q,(kind,x) in zip(cand,turns):
        ck('turn_positions',q['kind']==kind and err('turn',q['x'],x)<3e-6,[i,q,x])
        ck('turn_values',err('turn_value',q['y'],f(x))<2e-8,[i,q,x])
    t=r['tangent'];ck('tangent_slope',t['ok'] and err('tangent',t['slope'],df(s['point']))<2e-7,[i,t,df(s['point'])])
    val=quad(f,s['lo'],s['hi'],epsabs=1e-12,epsrel=1e-12)[0];q=r['integral']
    ck('integral',q['ok'] and err('integral',q['fine'],val)<2e-7,[i,q,val])
report={'configurations':len(cases),'method':'NumPy seeded analytic reference functions and derivatives; independent SciPy adaptive quadrature','versions':{'python':platform.python_version(),'numpy':np.__version__,'scipy':scipy.__version__,'node':subprocess.check_output(['node','--version'],text=True).strip()},'passing':passes,'maximum_absolute_errors':errors,'failures':fails}
print(json.dumps(report,indent=2,allow_nan=False));raise SystemExit(bool(fails))
