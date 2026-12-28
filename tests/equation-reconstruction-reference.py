"""Independent NumPy SVD reference for the JavaScript equation-library engine."""
from pathlib import Path
import json
import subprocess
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SEED = 872663
rng = np.random.default_rng(SEED)
records = []
references = []
for i in range(145):
    n = int(rng.integers(12, 45))
    x, y = rng.uniform(-2, 2, (2, n))
    # Tests include exact, noisy, ill-scaled and truly dependent library columns.
    terms = ['1', 'x', 'y', 'x*y', 'x^2', 'y^2', 'sin(x)', 'cos(y)']
    funcs = [np.ones(n), x, y, x*y, x*x, y*y, np.sin(x), np.cos(y)]
    mode = i % 5
    if mode == 1:
        terms[2] = '1e-75*y'; funcs[2] = 1e-75*y
        terms[3] = '1e75*x*y'; funcs[3] = 1e75*x*y
    elif mode == 2:
        terms[3] = '2*x'; funcs[3] = 2*x
    elif mode == 3:
        terms[3] = 'x+1e-10*y'; funcs[3] = x+1e-10*y
    k = int(rng.integers(4, 9)); terms, funcs = terms[:k], funcs[:k]
    A = np.column_stack(funcs); normal = A/np.max(np.abs(A), axis=0)
    mag = [1e-75, 1, 1e75][i % 3]; target = mag*(normal@rng.normal(size=k) + (0 if mode == 4 else .01)*rng.normal(size=n))
    rows = np.column_stack((x,y,target)); train = np.ones(n,dtype=bool); train[rng.choice(n,max(2,n//4),replace=False)] = False
    records.append(dict(variables=['x','y'],terms=terms,rows=rows.tolist(),roles=['training' if t else 'holdout' for t in train],maxTerms=int(rng.integers(1,5))))
    references.append((A,target,train,mag,mode))
program = '''import fs from 'node:fs';import {reconstructEquations} from './mathematical-engine/models/equation-reconstruction.mjs';
const inputs=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(inputs.map(s=>reconstructEquations(s).candidates.map(c=>({termIndices:c.termIndices,status:c.status,rank:c.rank,condition:c.condition,coefficients:c.coefficients,training:c.training,holdout:c.holdout,predictions:c.rows.map(r=>r.predicted)})))));'''
results = json.loads(subprocess.run(['node','--input-type=module','-e',program],cwd=ROOT,input=json.dumps(records),capture_output=True,text=True,check=True).stdout)
counts = dict(plans=len(records),candidates=0,fitted=0,rank_withheld=0,condition_withheld=0,predictions=0,metrics=0,coefficients=0)
worst = dict(prediction=0.0,rmse=0.0,coefficient_scaled=0.0)
failures=[]
for i,(candidates,(A,target,train,mag,mode)) in enumerate(zip(results,references)):
    for c in candidates:
        counts['candidates']+=1; ids=c['termIndices']; B=A[:,ids]; scale=np.max(np.abs(B[train]),axis=0); V=B/scale; W=V[train]; s=np.linalg.svd(W,compute_uv=False); rank=int(np.sum(s>1e-12*max(1,np.linalg.norm(W,axis=0).max())))
        if c['status']=='unresolved':
            if rank<len(ids): counts['rank_withheld']+=1
            else:
                counts['condition_withheld']+=1
                if s[0]/s[-1]<1e6: failures.append(dict(plan=i,terms=ids,reason='Unexpected withheld well-conditioned design',candidate=c))
            continue
        counts['fitted']+=1
        if rank<len(ids): failures.append(dict(plan=i,terms=ids,reason='Accepted independently rank-deficient design',candidate=c)); continue
        theta=np.linalg.lstsq(W,target[train]/mag,rcond=None)[0]; expected=V@theta*mag; actual=np.array(c['predictions']); expected_scale=max(mag,np.max(np.abs(expected))); err=float(np.max(np.abs(actual-expected))/expected_scale)
        counts['predictions']+=len(target);worst['prediction']=max(worst['prediction'],err)
        if err>2e-8: failures.append(dict(plan=i,terms=ids,reason='SVD prediction discrepancy',relative=err))
        co=np.array(c['coefficients'])*scale/mag; errc=float(np.max(np.abs(co-theta))/max(1,np.max(np.abs(theta))));counts['coefficients']+=len(ids);worst['coefficient_scaled']=max(worst['coefficient_scaled'],errc)
        if errc>2e-8: failures.append(dict(plan=i,terms=ids,reason='SVD coefficient discrepancy',relative=errc))
        for key,mask in [('training',train),('holdout',~train)]:
            residual=(target[mask]-expected[mask])/mag; ref=np.linalg.norm(residual)/np.sqrt(len(residual))*mag; errm=abs(c[key]['rmse']-ref)/expected_scale;counts['metrics']+=1;worst['rmse']=max(worst['rmse'],errm)
            if errm>2e-8: failures.append(dict(plan=i,terms=ids,reason=key+' RMSE discrepancy',relative=errm))
report=dict(seed=SEED,numpy=np.__version__,threshold=2e-8,counts=counts,worst=worst,failures=failures,notes='Synthetic independent SVD reference; scaled coefficient and predictor errors use problem-relative scales. Withheld full-rank designs require ill-conditioning in independent SVD. No physical or universal claims.')
output = ROOT/'verification'/'equation-reconstruction-reference.json'; output.write_text(json.dumps(report, indent=2)+'\n'); print(json.dumps(report,indent=2));raise SystemExit(bool(failures))
