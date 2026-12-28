#!/usr/bin/env python3
"""Independent scipy.linalg.expm and analytic periodic return-map references.
Run from repository root. Uses only synthetic mathematical systems."""
from pathlib import Path
import itertools,json,subprocess,math
from collections import Counter
import numpy as np
from scipy.linalg import expm
rng=np.random.default_rng(291226)
cases=[]
for i in range(64):
    n=int(rng.integers(1,5));fields=list('uvxz')[:n]
    A=rng.integers(-4,5,(n,n))
    if i%4==0:A=A-(int(np.max(np.sum(abs(A),axis=1)))+1)*np.eye(n,dtype=int)
    if i%4==1:A=A+(int(np.max(np.sum(abs(A),axis=1)))+1)*np.eye(n,dtype=int)
    if i%4==2:
        S=np.eye(n,dtype=int)
        for _ in range(3 if n>1 else 0):
            j,k=rng.choice(n,2,replace=False);S[j]+=int(rng.choice([-2,-1,1,2]))*S[k]
        D=np.diag(rng.choice([-4,-2,1,3],n))
        if n>1:D[0,1]=1
        A=S@D@np.rint(np.linalg.inv(S)).astype(int)
    period=float(rng.choice([.1,.2,.4]))
    spec={'nodeFields':fields,'edgeFields':[],'nodes':[[0]*n],'edges':[],'parameters':{},
          'nodeRates':{u:'+ '.join(f'({int(a)})*{v}' for a,v in zip(row,fields) if a) or '0' for u,row in zip(fields,A)},'edgeRates':{},'fluxes':{}}
    cases.append({'spec':spec,'period':period,'steps':60,'label':'constant-linear','reference':expm(period*A).tolist()})
for k in [-.4,-.1,0,.1,.4]:
    period=2*math.pi
    spec={'nodeFields':['u'],'edgeFields':[],'nodes':[[0]],'edges':[],'parameters':{'k':k,'phi':.137},
          'nodeRates':{'u':'(k+0.2*cos(t+phi))*u'},'edgeRates':{},'fluxes':{}}
    cases.append({'spec':spec,'period':period,'steps':100,'label':'periodic-coefficient','reference':[[math.exp(k*period)]]})
for alpha in [-.12,-.05,.05,.12]:
    period=2*math.pi
    spec={'nodeFields':['u','v'],'edgeFields':[],'nodes':[[1,0]],'edges':[],'parameters':{'a':alpha},
          'nodeRates':{'u':'-v+a*u*(1-u^2-v^2)','v':'u+a*v*(1-u^2-v^2)'},'edgeRates':{},'fluxes':{}}
    cases.append({'spec':spec,'period':period,'steps':180,'label':'nonlinear-circular','reference':[[math.exp(-2*alpha*period),0],[0,1]]})
script=r"""
import fs from 'node:fs';
import {prepareSystem} from './mathematical-engine/models/coupled-system.mjs?v=89';
import {analysePeriodicOrbit} from './mathematical-engine/models/system-periodic.mjs';
let data=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(data.map(q=>analysePeriodicOrbit(prepareSystem(q.spec),{period:q.period,steps:q.steps}))));
"""
results=json.loads(subprocess.run(['node','--input-type=module','-e',script],input=json.dumps(cases),text=True,capture_output=True,check=True).stdout)
counts=Counter();failure=[];jacmax=0.;eigmax=0.;closuremax=0.;withheld=0
for i,(q,r) in enumerate(zip(cases,results)):
    M=np.array(q['reference']);truth=np.linalg.eigvals(M);rho=max(abs(truth))
    exp='stable' if rho<1-1e-4 else 'unstable' if rho>1+1e-4 else 'marginal'
    found=r['status'];counts[f'{q["label"]}: {exp} to {found}']+=1
    if found in ('stable','unstable') and found!=exp:failure.append({'index':i,'kind':'wrong multiplier classification','expected':exp,'found':found})
    if found=='unresolved':
        withheld+=1
        continue
    if not r['closure'] or not r['closure']['passed']:failure.append({'index':i,'kind':'classification despite failed closure'})
    else:closuremax=max(closuremax,r['closure']['relativeRefined'])
    if not r['flowMapJacobian'] or not r['flowMapJacobian']['matrix']:
        failure.append({'index':i,'kind':'classification without resolved derivative'});continue
    est=np.array(r['flowMapJacobian']['matrix']);err=float(np.max(abs(est-M))/max(1,np.max(abs(M))));jacmax=max(jacmax,err)
    if err>5e-5:failure.append({'index':i,'kind':'flow-map Jacobian error','error':err})
    if r['multipliers'] is not None:
        roots=[complex(*z) for z in r['multipliers']]
        err=min(max(abs(a-b) for a,b in zip(roots,p)) for p in itertools.permutations(truth))/max(1,max(abs(truth)));eigmax=max(eigmax,float(err))
        if err>5e-5:failure.append({'index':i,'kind':'multiplier error','error':float(err)})
report={'seed':291226,'cases':len(cases),'classifications':dict(counts),'unresolved':withheld,'max_relative_flow_map_jacobian_error':jacmax,'max_relative_multiplier_error':eigmax,'max_relative_refined_closure_error':closuremax,'failures':failure}
print(json.dumps(report,indent=2))
assert not failure, f'{len(failure)} independent reference failures'
assert len(results)==len(cases)
