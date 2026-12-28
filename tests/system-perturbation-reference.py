#!/usr/bin/env python3
"""Independent PRNG and linear graph propagation references, using SciPy expm
and NumPy matrix powers of the RK4/Heun stability polynomials."""
from pathlib import Path
import collections,json,math,platform,subprocess
import numpy as np
import scipy
from scipy.linalg import expm
ROOT=Path(__file__).resolve().parents[1]
SEED=29122821
rng=np.random.default_rng(SEED)
configs=[]
for i in range(36):
 n=2+i%4; e=n-1+i%3
 edges=[]
 for j in range(e):
  a=j%(n-1); b=a+1
  w=round(float(rng.uniform(.2,1.2)),4)
  if i%6==5 and j%2==0:w=-w
  edges.append(dict(from_=a,to=b,weight=w,state=[round(float(rng.uniform(-.4,.4)),4)]))
  edges[-1]['from']=edges[-1].pop('from_')
 nodes=[[round(float(rng.uniform(-1,1)),4)] for _ in range(n)]
 spec=dict(nodeFields=['u'],edgeFields=['g'],nodes=nodes,edges=edges,parameters={'c':.3,'d':.6,'k':.2},nodeRates={'u':'-c*u'},edgeRates={'g':'-d*g+w*(a_u-b_u)'},fluxes={'u':'w*(a_u-b_u)+k*g'})
 settings=dict(duration=round(float(rng.uniform(.1,.8)),3),steps=[24,40,60][i%3],method=['rk4','heun'][i%2],seed=int(rng.integers(0,2**32,dtype=np.uint64)),trials=9,weightRelative=[.0,.15,.5,1.][i%4],initialAbsolute=[.01,.05,.2][i%3],threshold=[.06,.18,.5][i%3],positiveWeights=i%6!=5,refine=i%3!=0,refinementTolerance=.01)
 configs.append(dict(spec=spec,settings=settings))
def draws(seed):
 a=seed;mask=(1<<32)-1
 while True:
  a=(a+0x6d2b79f5)&mask
  t=((a^(a>>15))*(a|1))&mask
  t=(t^((t+((t^(t>>7))*(61|t)&mask))&mask))&mask
  yield ((t^(t>>14))&mask)+.5
def matrix(spec,w):
 n=len(spec['nodes']);e=len(w);M=np.zeros((n+e,n+e))
 M[:n,:n]=-spec['parameters']['c']*np.eye(n)
 for j,(edge,weight) in enumerate(zip(spec['edges'],w,strict=True)):
  a,b=edge['from'],edge['to']; g=n+j
  M[a,a]-=weight;M[a,b]+=weight;M[b,a]+=weight;M[b,b]-=weight
  M[a,g]-=spec['parameters']['k'];M[b,g]+=spec['parameters']['k']
  M[g,a]+=weight;M[g,b]-=weight;M[g,g]=-spec['parameters']['d']
 return M
def endpoint(spec,s,y,w,steps):
 M=matrix(spec,w);A=M*s['duration']/steps; I=np.eye(len(y));Q=I+A+A@A/2
 if s['method']=='rk4':Q=Q+A@A@A/6+A@A@A@A/24
 return np.linalg.matrix_power(Q,steps)@y
counts=collections.Counter();fails=[];max_err=collections.defaultdict(float)
def check(k,condition,details):
 if condition:counts[k]+=1
 else:fails.append([k,details])
def compare(k,a,b,ctx,atol=3e-11,rtol=3e-11):
 a=np.asarray(a,dtype=float);b=np.asarray(b,dtype=float)
 max_err[k]=max(max_err[k],float(np.max(np.abs(a-b))) if a.size else 0.)
 check(k,a.shape==b.shape and bool(np.allclose(a,b,atol=atol,rtol=rtol)),ctx)
for j in range(0,len(configs),4):
 batch=configs[j:j+4]
 out=json.loads(subprocess.check_output(['node','tests/system-perturbation-reference.mjs'],cwd=ROOT,input=json.dumps(batch),text=True))
 for idx,(cfg,r) in enumerate(zip(batch,out,strict=True),j):
  spec=cfg['spec'];s=cfg['settings'];w=np.array([x['weight'] for x in spec['edges']]);y=np.array([x[0] for x in spec['nodes']]+[x['state'][0] for x in spec['edges']])
  def final(z,q,o,ctx):
   coarse=endpoint(spec,s,z,q,s['steps']);fine=endpoint(spec,s,z,q,s['steps']*2) if s['refine'] else coarse
   compare('coarse_endpoint',o['coarseFinal'],coarse,ctx)
   if s['refine']:
    compare('fine_endpoint',o['fineFinal'],fine,ctx);compare('refinement_difference',o['refinementDifference'],np.linalg.norm(fine-coarse),ctx)
   else:check('no_refinement',o['fineFinal'] is None and o['refinementDifference'] is None,ctx)
   compare('selected_endpoint',o['final'],fine,ctx)
   exact=expm(matrix(spec,q)*s['duration'])@z
   max_err[s['method']+'_continuous'] = max(max_err[s['method']+'_continuous'],float(np.max(np.abs(fine-exact))))
   check('exact_flow_accuracy',np.max(np.abs(fine-exact)) < (1e-6 if s['method']=='rk4' else .005),ctx)
   return fine,float(np.linalg.norm(fine-coarse))
  base,base_delta=final(y,w,r['baseline'],[idx,'baseline'])
  check('baseline_status',r['baseline']['status']=='ok',idx)
  gen=draws(s['seed']);expected_count=collections.Counter()
  for k,t in enumerate(r['runs']):
   wd=np.array([2*next(gen)/2**32-1 for _ in w]); yd=np.array([2*next(gen)/2**32-1 for _ in y])
   compare('weight_draws',t['weightDraws'],wd,[idx,k],0,0);compare('initial_draws',t['initialDraws'],yd,[idx,k],0,0)
   trial_w=w*(1+s['weightRelative']*wd);trial_y=y+s['initialAbsolute']*yd
   compare('weight_drawn',t['weights'],trial_w,[idx,k],0,0);compare('initial_drawn',t['initial'],trial_y,[idx,k],0,0)
   compare('weight_delta',t['weightDeltas'],trial_w-w,[idx,k],0,0);compare('initial_delta',t['initialDeltas'],trial_y-y,[idx,k],0,0)
   v,delta=final(trial_y,trial_w,t,[idx,k]); dist=float(np.linalg.norm(v-base));m=float(np.max(np.abs(v-base)))
   compare('final_distance',t['finalDistance'],dist,[idx,k]);compare('maximum_component',t['maxComponentDeviation'],m,[idx,k])
   if s['refine'] and base_delta+delta>0 and abs(dist-s['threshold'])<=base_delta+delta:
    expected='withheld';key='withheld';within=None
   else:
    within=dist<=s['threshold'];expected='within-threshold' if within else 'exceeds-threshold';key='withinThreshold' if within else 'exceedsThreshold'
   expected_count[key]+=1
   check('classification',(t['status'],t['withinThreshold'])==(expected,within),[idx,k,t['status'],expected])
  check('summary',all(r['summary'][key]==expected_count[key] for key in r['summary']),idx)
report=dict(seed=SEED,configurations=len(configs),trials=sum(x['settings']['trials'] for x in configs),baseline_comparisons=len(configs),passing=counts,maximum_absolute_errors=max_err,failures=fails,versions=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,node=subprocess.check_output(['node','--version'],text=True).strip()),method='Independent Python integer PRNG, graph matrix construction, NumPy powers of RK4/Heun stability polynomials, and SciPy matrix exponential continuous-flow controls; finite-time numerical evidence only.')
print(json.dumps(report,indent=2,allow_nan=False));raise SystemExit(bool(fails))
