#!/usr/bin/env python3
"""Independent reference comparisons for the browser comparison engine."""
import json, math, platform, subprocess
from pathlib import Path
import numpy as np
import scipy
from scipy.optimize import brentq
ROOT=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(20261228)
cases=[]
refs=[]
def add(expr, f, g, roots, lo=-4,hi=4,p=None,intervals=600):
    cases.append(dict(expressions=expr,visible=[True,True],parameters=p or {},lo=lo,hi=hi,intervals=intervals))
    refs.append((f,g,roots))
for i in range(24):
    # Construct a quadratic with two separated, non-tangent roots.
    r1=float(rng.uniform(-3.0,-.5)); r2=float(rng.uniform(.5,3.0))
    a=round(r1+r2,2); b=round(-r1*r2,2)
    f=lambda x:x*x
    g=lambda x,a=a,b=b:a*x+b
    r=[float(x) for x in np.sort(np.roots([1,-a,-b]))]
    add(['x^2','a*x+b'],f,g,r,p={'a':a,'b':b})
for i in range(18):
    c=round(float(rng.uniform(.12,.88)),2)
    f=np.sin;g=lambda x,c=c:c+0*x
    # Two independent Brent roots; no root at a pole or domain boundary.
    roots=[brentq(lambda x:math.sin(x)-c,0,math.pi/2),brentq(lambda x:math.sin(x)-c,math.pi/2,math.pi)]
    add(['sin(x)','c'],f,g,roots,lo=0,hi=3.1,p={'c':c},intervals=[100,200,400,600,1200][i%5])
for c in [.25,.5,1.25,2.5,4.5,8.25]:
    add(['exp(x)','c'],np.exp,lambda x,c=c:c+0*x,[math.log(c)],lo=-3,hi=3,p={'c':c})
# Domain/pole and sampled tangency controls are separate unit tests.
raw=subprocess.check_output(['node','tests/comparison-reference.mjs'],input=json.dumps(cases),text=True,cwd=ROOT)
out=json.loads(raw);fail=[];counts={'grid':0,'values':0,'intersection_count':0,'intersection_coordinates':0,'residuals':0}
max_root_error=0.;max_value_error=0.
def check(k, condition, label):
    if condition:counts[k]+=1
    else:fail.append([k,label])
for i,(state,(f,g,roots),result) in enumerate(zip(cases,refs,out,strict=True)):
    grid=np.linspace(state['lo'],state['hi'],state['intervals']+1)
    rows=np.array(result['rows'],dtype=float)
    for j,x in enumerate(grid):
        check('grid',math.isclose(rows[j,0],x,abs_tol=2e-14,rel_tol=2e-14),[i,j])
        for col,ref in [(1,f),(2,g)]:
            # The exact parser has explicit unresolved arithmetic guards;
            # a nonfinite/withheld value in these well-conditioned fixtures is a failure.
            y=float(ref(x));v=rows[j,col]
            max_value_error=max(max_value_error,abs(v-y))
            check('values',math.isclose(v,y,abs_tol=2e-12,rel_tol=2e-12),[i,j,col])
    cand=result['pairs'][0]['candidates']
    check('intersection_count',len(cand)==len(roots),i)
    for q,expected in zip(cand,roots):
        err=abs(q['x']-expected);max_root_error=max(max_root_error,err)
        check('intersection_coordinates',err<2e-9,[i,q['x'],expected])
        check('residuals',abs(float(f(q['x']))-float(g(q['x'])))<2e-8,[i,q['x']])
report={'method':'Node browser engine versus NumPy grid and values, NumPy polynomial roots, SciPy Brent roots and analytic logarithms','seed':20261228,'cases':len(cases),'versions':{'python':platform.python_version(),'numpy':np.__version__,'scipy':scipy.__version__,'node':subprocess.check_output(['node','--version'],text=True).strip()},'passing':counts,'failures':fail,'max_absolute_intersection_error':max_root_error,'max_absolute_sample_error':max_value_error}
print(json.dumps(report,indent=2,allow_nan=False))
raise SystemExit(bool(fail))
