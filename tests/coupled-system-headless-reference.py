"""Offline headless graph test using a separately assembled sparse Laplacian.

Run from the repository root with NumPy and SciPy:
    python tests/coupled-system-headless-reference.py

Uses only synthetic initial states and unequal edge weights.
"""
import json, pathlib, random, subprocess, time
import numpy as np
import scipy
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import expm_multiply

root=pathlib.Path(__file__).resolve().parents[1]
seed=202612281754
rng=random.Random(seed)
cases=[]
for nodes,edges,steps,method,T in [(128,384,240,'rk4',1.0),(128,384,480,'heun',1.0),(256,1024,80,'rk4',.2)]:
    pairs=[(i,(i+1)%nodes) for i in range(nodes)]
    pairs += [tuple(rng.sample(range(nodes),2)) for _ in range(edges-nodes)]
    # Every native edge is assigned a distinct positive base weight; orientations
    # and initial state are seeded independently. Parallel edges are valid.
    weights=[.03 + .17*(i+1)/edges for i in range(edges)]
    rng.shuffle(weights)
    state=[rng.uniform(-1,1) for i in range(nodes)]
    spec={'nodeFields':['u'],'edgeFields':[],'nodes':[[x] for x in state],
          'edges':[{'from':a,'to':b,'weight':w,'state':[]} for (a,b),w in zip(pairs,weights)],
          'parameters':{'k':.7},'nodeRates':{},'edgeRates':{},'fluxes':{'u':'k*w*(a_u-b_u)'}}
    override=[w*rng.uniform(.8,1.2) for w in weights]
    options={'duration':T,'steps':steps,'method':method,'sampleEvery':steps//4,'weights':override}
    cases.append((spec,options))

node_source="""
import {prepareSystem,integrate} from './mathematical-engine/models/coupled-system.mjs';
import {readFileSync} from 'node:fs';
const [spec,opts]=JSON.parse(readFileSync(0,'utf8'));
const s=prepareSystem(spec,{profile:'headless'});
const start=performance.now(), result=integrate(s,opts);
console.log(JSON.stringify({profile:s.profile,ms:performance.now()-start,result,
  rhs:s.rhs(0,s.initial,{weights:opts.weights})}));
"""
report={'seed':seed,'numpy':np.__version__,'scipy':scipy.__version__,'cases':[],'failures':[],
        'limitations':'Synthetic non-stiff diffusion, independently assembled sparse reference; not a global error bound or mathematical proof.'}
for i,(spec,options) in enumerate(cases):
    desc={'nodes':len(spec['nodes']),'edges':len(spec['edges']),'steps':options['steps'],'method':options['method']}
    try:
        p=subprocess.run(['node','--input-type=module','-e',node_source],input=json.dumps([spec,options]),text=True,capture_output=True,cwd=root)
        assert p.returncode==0,p.stderr
        data=json.loads(p.stdout);assert data['profile']=='headless'
        result=data['result'];n=desc['nodes'];y0=np.array(spec['nodes']).ravel()
        rows=[];cols=[];vals=[]
        for e,w in zip(spec['edges'],options['weights']):
            a,b=e['from'],e['to'];w*=spec['parameters']['k']
            rows.extend([a,a,b,b]);cols.extend([a,b,a,b]);vals.extend([-w,w,w,-w])
        A=coo_matrix((vals,(rows,cols)),shape=(n,n)).tocsr()
        ref=np.array([expm_multiply(t*A,y0) for t in result['times']])
        rhs_err=float(np.max(np.abs(np.array(data['rhs'])-A@y0)))
        ref_err=float(np.max(np.abs(np.array(result['states'])-ref)))
        # Independently reproduce the explicit numerical update as a polynomial
        # in the sparse matrix, not the engine's staged expression evaluator.
        y=y0.copy();h=options['duration']/options['steps']
        for j in range(options['steps']):
            z=A@y;z2=A@z
            if options['method']=='heun':y=y+h*z+h*h*z2/2
            else:
                z3=A@z2;z4=A@z3
                y=y+h*z+h*h*z2/2+h**3*z3/6+h**4*z4/24
        replay_err=float(np.max(np.abs(y-np.array(result['final']))))
        conservation=float(np.max(np.abs(np.array(result['states']).sum(axis=1)-y0.sum())))
        desc.update({'integrationSeconds':data['ms']/1000,'storedStates':len(result['states']),
                     'rhsMaxAbsError':rhs_err,'referenceMaxAbsError':ref_err,'discreteReplayMaxAbsError':replay_err,
                     'conservationMaxAbsDefect':conservation,'scalarChecks':n*(len(ref)+2)+len(ref)})
        assert rhs_err<1e-12 and replay_err<1e-12 and conservation<1e-11
        assert ref_err < (1e-8 if options['method']=='rk4' else 1e-5)
        report['cases'].append(desc)
    except Exception as exc:
        report['failures'].append({'case':desc,'error':repr(exc)})
    print(json.dumps(desc),flush=True)
report['passed']=len(report['cases']);report['scalarChecks']=sum(c['scalarChecks'] for c in report['cases'])
(root/'verification'/'coupled-system-headless-reference.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2));assert not report['failures']
