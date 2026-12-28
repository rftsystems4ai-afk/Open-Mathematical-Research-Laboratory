#!/usr/bin/env python3
"""Independent NumPy eigenvalues/linear solves and analytic branch checks.
Run from repository root: python tests/system-stability-reference.py.
Only synthetic general mathematical examples are used."""
import json, subprocess, math, pathlib
import numpy as np
from collections import Counter
rng=np.random.default_rng(281226)
cases=[]
def term(c,name,target):
    return f'({int(c)})*({name}-({int(target)}))'
def add(A,target,initial,label):
    n=len(A);fields=list('uvxy')[:n]
    rates={u:'+ '.join(term(a,v,t) for a,v,t in zip(row,fields,target) if a) or '0' for u,row in zip(fields,A)}
    spec={'nodeFields':fields,'edgeFields':[],'nodes':[initial.tolist()],'edges':[],'parameters':{},'nodeRates':rates,'edgeRates':{},'fluxes':{}}
    cases.append({'spec':spec,'A':A.tolist(),'target':target.tolist(),'label':label})
for i in range(160):
    n=int(rng.integers(1,5));A=rng.integers(-4,5,(n,n))
    if i%4==0: A=A-np.eye(n,dtype=int)*(1+int(np.max(np.sum(np.abs(A),axis=1))))
    elif i%4==1:A=A+np.eye(n,dtype=int)*(1+int(np.max(np.sum(np.abs(A),axis=1))))
    elif i%4==2:
        # Well-separated nonnormal similarity; determinant-one integer basis.
        S=np.eye(n,dtype=int)
        for _ in range(3 if n>1 else 0):
            a,b=rng.choice(n,2,replace=False);S[a]+=int(rng.choice([-2,2]))*S[b]
        D=np.diag(rng.choice([-4,-2,1,3],n))
        if n>1:D[0,1]=1
        A=S@D@np.rint(np.linalg.inv(S)).astype(int)
    if abs(np.linalg.det(A))<1e-9:continue
    target=rng.integers(-3,4,n);initial=target+rng.integers(-4,5,n)
    add(A,target,initial,'linear')
for i in range(60):
    # Graph with random signed weights and uniform onsite damping; exact linear reference.
    n=int(rng.integers(2,9));edges=[];A=np.zeros((n,n));k=int(rng.integers(1,4))
    for j in range(n-1):
        w=int(rng.choice([-4,-2,1,2,4])) if i%2 else int(rng.integers(1,5))
        edges.append({'from':j,'to':j+1,'weight':w,'state':[]})
        A[j,j]-=w;A[j+1,j+1]-=w;A[j,j+1]+=w;A[j+1,j]+=w
    A-=np.eye(n)*k
    if abs(np.linalg.det(A))<1e-8:continue
    initial=rng.integers(-3,4,n)
    spec={'nodeFields':['u'],'edgeFields':[],'nodes':[[int(v)] for v in initial],'edges':edges,'parameters':{'k':k},'nodeRates':{'u':'-k*u'},'edgeRates':{},'fluxes':{'u':'w*(a_u-b_u)'}}
    cases.append({'spec':spec,'A':A.tolist(),'target':np.zeros(n).tolist(),'label':'graph'})
script=r"""
import fs from 'node:fs';
import {prepareSystem} from './mathematical-engine/models/coupled-system.mjs';
import {findEquilibrium,localStability,numericalJacobian,continueEquilibria} from './mathematical-engine/models/system-stability.mjs';
let data=JSON.parse(fs.readFileSync(0,'utf8'));
const rows=data.map(q=>{
 const s=prepareSystem(q.spec),equilibrium=findEquilibrium(s,{tolerance:1e-10}),stability=localStability(s,{state:q.target,tolerance:1e-10});
 return {equilibrium,stability,jacobian:numericalJacobian(s,{state:q.target})};
});
const scalar=(mu,x,formula)=>prepareSystem({nodeFields:['u'],edgeFields:[],nodes:[[x]],edges:[],parameters:{mu},nodeRates:{u:formula},edgeRates:{},fluxes:{}});
const pitchfork=continueEquilibria(scalar(1,1,'mu*u-u^3'),{parameter:'mu',values:[1,.9,.5,.1,.01],tolerance:1e-12});
const pitchforkNegative=continueEquilibria(scalar(1,-1,'mu*u-u^3'),{parameter:'mu',values:[1,.9,.5,.1,.01],tolerance:1e-12});
const saddle=continueEquilibria(scalar(1,1,'mu-u^2'),{parameter:'mu',values:[1,.8,.3,.1,.01,-.01,.1],tolerance:1e-12});
console.log(JSON.stringify({rows,pitchfork,pitchforkNegative,saddle}));
"""
results=json.loads(subprocess.run(['node','--input-type=module','-e',script],input=json.dumps(cases),text=True,capture_output=True,check=True).stdout)
stats=Counter();errors=[];jacmax=0.;rootmax=0.;spectralmax=0.
for i,(q,r) in enumerate(zip(cases,results['rows'])):
    A=np.array(q['A']);truth=np.linalg.eigvals(A);remax=float(np.max(truth.real)); exp='stable' if remax<-1e-7 else 'unstable' if remax>1e-7 else 'marginal'
    found=r['stability']['status'];stats[f'{q["label"]}: {exp}→{found}']+=1
    if found in ('stable','unstable') and found!=exp:errors.append({'case':i,'kind':'wrong stability sign','expected':exp,'found':found})
    eq=r['equilibrium']
    if eq['status']!='converged':errors.append({'case':i,'kind':'linear equilibrium not converged','result':eq})
    else:
        err=float(np.max(np.abs(np.array(eq['state'])-q['target'])));rootmax=max(rootmax,err)
        if err>1e-7:errors.append({'case':i,'kind':'root error','error':err})
    j=r['jacobian']
    if j['status']!='resolved':errors.append({'case':i,'kind':'linear Jacobian unresolved','result':j})
    else:
        err=float(np.max(np.abs(np.array(j['matrix'])-A))/max(1,np.max(np.abs(A))));jacmax=max(jacmax,err)
        if err>1e-7:errors.append({'case':i,'kind':'Jacobian error','error':err})
    if r['stability']['eigenvalues'] is not None:
        import itertools
        est=[complex(*z) for z in r['stability']['eigenvalues']]
        err=min(max(abs(x-y) for x,y in zip(est,p)) for p in itertools.permutations(truth))/max(1,np.max(np.abs(truth)))
        spectralmax=max(spectralmax,float(err))
        if err>1e-6:errors.append({'case':i,'kind':'eigenvalue error','error':float(err)})
branchRows=0;branchMax=0.
for name,sign in [('pitchfork',1),('pitchforkNegative',-1),('saddle',1)]:
    for r in results[name]['rows']:
        branchRows+=1
        if r['value']<0:
            if r['equilibrium']['status']=='converged':errors.append({'kind':'nonexistent saddle root accepted','row':r})
        else:
            eq=r['equilibrium']
            if eq['status']!='converged':errors.append({'kind':'branch root not converged','row':r})
            else:
                err=abs(eq['state'][0]-sign*math.sqrt(r['value']));branchMax=max(branchMax,err)
                if err>1e-7:errors.append({'kind':'branch coordinate error','error':err,'row':r})
                if r['stability']['status']!='stable':errors.append({'kind':'branch stable sign unresolved','row':r})
report={'seed':281226,'linear_systems':len(cases),'continuation_points':branchRows,'stability_classifications':dict(stats),'max_root_error':rootmax,'max_relative_jacobian_error':jacmax,'max_relative_eigenvalue_error':spectralmax,'max_branch_root_error':branchMax,'failures':errors}
print(json.dumps(report,indent=2))
assert not errors, f'{len(errors)} failures'
