"""Independent SciPy/NumPy reference for the generic small-matrix spectrum.
Run from repository root: python tests/mode-spectrum-reference.py."""
import json, subprocess, numpy as np
from scipy.linalg import eigvals,block_diag
from scipy.optimize import linear_sum_assignment
from collections import Counter
rng=np.random.default_rng(291231)
cases=[];refs=[];labels=[]
def add(A,label,known=None):
    cases.append(A.tolist());refs.append(eigvals(A) if known is None else np.array(known,complex));labels.append(label)
for i in range(160):
    n=int(rng.integers(1,9));A=rng.normal(size=(n,n))*float(rng.choice([.1,.3,.7,1.5]))
    if i%5==0:A=(A+A.T)/2
    add(A,'regular')
for i in range(48):
    n=int(rng.integers(4,9));base=np.array(rng.choice([-.8,-.45,.2,.55,.9,1.2,1.4,1.8],size=n,replace=False))
    S=np.eye(n,dtype=int)
    for _ in range(5):
        a,b=rng.choice(n,2,replace=False);S[a]+=int(rng.choice([-2,-1,1,2]))*S[b]
    D=np.diag(base);A=S@D@np.rint(np.linalg.inv(S))
    add(A,'nonnormal-known',base)
for i in range(40):
    n=int(rng.integers(3,9));base=.7+np.arange(n)*10**(-int(rng.integers(8,14)));A=np.diag(base)
    for j in range(n-1):A[j,j+1]=float(rng.choice([1,10,100]))
    add(A,'near-defective',base)
for i in range(20):
    r=float(rng.choice([.8,.95,1,1.05,1.2]));a=float(rng.uniform(.1,3.))
    C=lambda x:x*np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
    A=block_diag(C(r),C(1/r));add(A,'reciprocal-pairs')
for i in range(12):
    r=float(rng.choice([.4,.9,1,1.1]));A=block_diag(*[np.array([[0,-r],[r,0]])]*int(rng.integers(2,5)));add(A,'repeated-normal')
script=r"""
import fs from 'node:fs';
import {analyseModeSpectrum} from './mathematical-engine/linear/mode-spectrum.mjs';
const inputs=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(inputs.map(A=>analyseModeSpectrum(A))));
"""
results=json.loads(subprocess.run(['node','--input-type=module','-e',script],input=json.dumps(cases),text=True,capture_output=True,check=True).stdout)
counts=Counter();errors=[];withheld=[];maxerror=0.;maxres=0.
for i,(A,true,kind,r) in enumerate(zip(cases,refs,labels,results)):
    if r['status']=='withheld':
        counts[f'{kind}: withheld']+=1;withheld.append({'i':i,'kind':kind,'A':A,'reason':r['reason']});continue
    counts[f'{kind}: {r["classification"]}']+=1
    found=np.array([complex(*z) for z in r['eigenvalues']]);x,y=linear_sum_assignment(abs(found[:,None]-true))
    error=float(np.max(abs(found[x]-true[y]))/max(1,np.max(abs(true))));maxerror=max(maxerror,error)
    maxres=max(maxres,r['diagnostics']['maxEigenpairResidualScaled'])
    rho=max(abs(true));classification=r['classification']
    if kind=='near-defective':errors.append({'case':i,'kind':'near defective returned instead of withholding','matrix':A,'result':r})
    if error>1e-7:errors.append({'case':i,'kind':'root mismatch','error':error,'matrix':A,'result':r})
    if classification=='inside' and rho>=1-1e-4+1e-8 or classification=='outside' and rho<=1+1e-4-1e-8:errors.append({'case':i,'kind':'classification mismatch','rho':rho,'matrix':A,'result':r})
report={'seed':291231,'cases':len(cases),'classifications':dict(counts),'withheld':len(withheld),'max_relative_root_error':maxerror,'max_scaled_eigenpair_residual':maxres,'failures':errors,'withheld_records':withheld}
print(json.dumps(report,indent=2))
assert not errors, f'{len(errors)} adverse spectral results'
assert sum(v for k,v in counts.items() if k.startswith('regular:') and not k.endswith('withheld'))>=150
