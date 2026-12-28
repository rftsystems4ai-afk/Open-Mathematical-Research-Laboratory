"""Independent numerical reference for generic observable sums and balances."""
import json,subprocess,pathlib
import numpy as np
from scipy.integrate import solve_ivp,cumulative_trapezoid
ROOT=pathlib.Path(__file__).resolve().parents[1]
SEED=202612281918
rng=np.random.default_rng(SEED)
cases=[];references=[]
for i in range(60):
 n=int(rng.integers(3,9));E=n+int(rng.integers(0,3));edges=[]
 for j in range(E):
  a,b=(j,(j+1)%n) if j<n else tuple(map(int,rng.choice(n,2,replace=False)))
  edges.append({'from':a,'to':b,'weight':float(rng.uniform(.2,.9)),'state':[float(rng.uniform(.1,.6))]})
 u=rng.uniform(-1,1,n);g=np.array([e['state'][0] for e in edges]);w=np.array([e['weight'] for e in edges])*rng.uniform(.8,1.2,E)
 a=np.array([e['from'] for e in edges]);b=np.array([e['to'] for e in edges]);k=float(rng.uniform(.1,.8))
 diffusion=i%2==0
 spec={'nodeFields':['u'],'edgeFields':['g'],'nodes':u[:,None].tolist(),'edges':edges,'parameters':{'k':.5},
       'nodeRates':{} if diffusion else {'u':'-k*u'}, 'edgeRates':{},'fluxes':{'u':'w*(a_u-b_u)'} if diffusion else {},
       'endpointRates':{} if diffusion else {'source':{'u':'w*g'},'target':{'u':'2*w*g'}}}
 def rhs(t,y):
  v=y[:n];dy=np.zeros(n) if diffusion else -k*v
  if diffusion:
   q=w*(v[a]-v[b]);np.add.at(dy,a,-q);np.add.at(dy,b,q)
  else:
   np.add.at(dy,a,w*g);np.add.at(dy,b,2*w*g)
  return np.r_[dy,np.zeros(E)]
 T=float(rng.uniform(.1,1));t=np.r_[0,np.sort(rng.uniform(0,T,int(rng.integers(4,18)))),T]
 sol=solve_ivp(rhs,[0,T],np.r_[u,g],t_eval=t,rtol=1e-12,atol=1e-14,method='DOP853');assert sol.success
 Y=sol.y.T;U=Y[:,:n];G=Y[:,n:];d=U[:,a]-U[:,b]
 defs=[{'name':'Sum','node':'u','edge':'0','rateNode':'0' if diffusion else '-k*u','rateEdge':'0' if diffusion else '3*w*g'},
       {'name':'Quadratic','node':'u^2/2','edge':'0','rateNode':'0' if diffusion else '-k*u^2','rateEdge':'-w*(a_u-b_u)^2' if diffusion else 'w*g*(a_u+2*b_u)'},
       {'name':'Edge quantity','node':'0','edge':'w*g*(a_u-b_u)^2'},
       {'name':'Time quantity','node':'t*u','edge':'0'}]
 v1=U.sum(axis=1);r1=np.zeros(len(t)) if diffusion else -k*v1+3*np.sum(w*g)
 v2=.5*np.sum(U**2,axis=1)
 r2=-np.sum(w*d*d,axis=1) if diffusion else -k*np.sum(U**2,axis=1)+np.sum(w*g*(U[:,a]+2*U[:,b]),axis=1)
 v3=np.sum(w*G*d*d,axis=1);v4=t*v1
 cases.append({'spec':spec,'run':{'times':t.tolist(),'states':Y.tolist(),'final':Y[-1].tolist()},'defs':defs,'overrides':{'weights':w.tolist(),'parameters':{'k':k}}})
 references.append([(v1,r1),(v2,r2),(v3,None),(v4,None)])
source="""
import {prepareSystem} from './mathematical-engine/models/coupled-system.mjs?v=91';
import {evaluateObservables} from './mathematical-engine/models/system-observables.mjs?v=91';
import {readFileSync} from 'node:fs';
for(const c of JSON.parse(readFileSync(0,'utf8'))){
 const s=prepareSystem(c.spec);console.log(JSON.stringify(evaluateObservables(s,c.run,c.defs,c.overrides)));
}
"""
p=subprocess.run(['node','--input-type=module','-e',source],cwd=ROOT,input=json.dumps(cases),capture_output=True,text=True)
assert p.returncode==0,p.stderr
stats={'seed':SEED,'cases':len(cases),'observableSeries':0,'valueComparisons':0,'rateComparisons':0,'balanceComparisons':0,'metricComparisons':0,'maxValueError':0.,'maxRateError':0.,'maxBalanceError':0.,'maxMetricError':0.,'maxConservedMassDrift':0.}
failures=[]
for i,(s,line,rr) in enumerate(zip(cases,p.stdout.splitlines(),references,strict=True)):
 try:
  res=json.loads(line);t=np.array(res['times'])
  for j,(o,(v,rate)) in enumerate(zip(res['observables'],rr,strict=True)):
   assert o['status']=='resolved'
   stats['observableSeries']+=1
   def close(a,b,key,count):
    a=np.array(a,float);b=np.array(b,float)
    err=float(np.max(abs(a-b)));stats[key]=max(stats[key],err);stats[count]+=a.size
    np.testing.assert_allclose(a,b,atol=2e-11,rtol=2e-11)
   close(o['values'],v,'maxValueError','valueComparisons')
   scale=np.max(abs(v));drift=np.max(abs(v-v[0]));relative=drift/scale if scale else 0
   close([o['initial'],o['final'],o['relativeScale'],o['maxAbsDrift'],o['maxRelativeDrift']],[v[0],v[-1],scale,drift,relative],'maxMetricError','metricComparisons')
   if rate is not None:
    close(o['rates'],rate,'maxRateError','rateComparisons')
    integral=cumulative_trapezoid(rate,t,initial=0)
    residual=v-v[0]-integral
    close(o['balance']['integratedRate'],integral,'maxBalanceError','balanceComparisons')
    close(o['balance']['residuals'],residual,'maxBalanceError','balanceComparisons')
    m=np.max(abs(residual));sc=max(scale,np.max(abs(integral)))
    close([o['balance']['maxAbsResidual'],o['balance']['relativeScale'],o['balance']['maxRelativeResidual']],[m,sc,m/sc if sc else 0],'maxMetricError','metricComparisons')
   if i%2==0 and j==0:
    stats['maxConservedMassDrift']=max(stats['maxConservedMassDrift'],o['maxAbsDrift'])
    assert o['maxAbsDrift']<1e-11
 except Exception as exc:failures.append({'case':i,'reason':repr(exc)})
stats['failures']=failures;stats['scope']='Synthetic externally generated SciPy trajectories; independent NumPy sum and SciPy composite trapezoid references. Numerical balance is not a proof and sparse observation affects quadrature.'
(ROOT/'verification'/'system-observables-reference.json').write_text(json.dumps(stats,indent=2)+'\n')
print(json.dumps(stats,indent=2));assert not failures
