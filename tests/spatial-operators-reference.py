"""Independent synthetic graph operator, derivative and spatial stencil reference."""
from pathlib import Path
from fractions import Fraction as F
import json, subprocess, random, math
import numpy as np
from scipy.integrate import solve_ivp
from scipy.sparse import coo_matrix
ROOT=Path(__file__).resolve().parents[1]
SEED=202612281900
rng=np.random.default_rng(SEED)
cases=[]
for i in range(60):
 n=int(rng.integers(2,8)); E=n+int(rng.integers(0,4)); cases.append((n,E,'rational' if i%2==0 else 'transcendental',i%3==0))
cases.extend([(16,20,'rational',True),(32,32,'transcendental',False),(64,64,'rational',True),(64,64,'transcendental',False)])
requests=[]
for k,(n,E,mode,both) in enumerate(cases):
 vals=rng.uniform(-.8,.8,(n,2));vals[:,0]-=vals[:,0].mean()
 if both:vals[:,1]-=vals[:,1].mean()
 edges=[]
 for i in range(E):
  a,b=(i,(i+1)%n) if i<n else tuple(map(int,rng.choice(n,2,replace=False)))
  edges.append({'from':a,'to':b,'weight':float(rng.uniform(-.2,.7)),'state':[float(rng.uniform(.1,.4))]})
 spec={'nodeFields':['u','v'],'edgeFields':['g'],'nodes':vals.tolist(),'edges':edges,
       'parameters':{'a':.3,'b':.2,'c':.4,'r':.1},
       'nodeRates':{'u':'-a*u+b*v' if mode=='rational' else 'sin(u)+b*v','v':'c*u-v'},
       'edgeRates':{'g':'r*(a_u+b_u-g)' if mode=='rational' else 'r*(exp(a_u-b_u)-g)'},
       'fluxes':{'u':'w*g*(a_u-b_u)','v':'w*(a_v-b_v)'},
       'endpointRates':{'source':{'u':'a_v*g','v':'0.2*g'},'target':{'u':'b_v*g','v':'0.3*a_u'}},
       'projectedFields':['u','v'] if both else ['u']}
 opts={'weights':[e['weight']*float(rng.uniform(.8,1.2)) for e in edges],'parameters':{'a':.35}}
 requests.append({'spec':spec,'override':opts,'simulate':k%6==0 and n<8})
code="""
import {prepareHeadlessSystem,integrate} from './mathematical-engine/models/coupled-system.mjs?v=91';
import {readFileSync} from 'node:fs';
for(const c of JSON.parse(readFileSync(0,'utf8'))){
 const s=prepareHeadlessSystem(c.spec),lin=s.linearisation(0,s.initial,c.override);
 let trajectory=c.simulate?integrate(s,{...c.override,duration:.1,steps:32,sampleEvery:8}):null;
 console.log(JSON.stringify({rhs:s.rhs(0,s.initial,c.override),lin,trajectory}));
}
"""
p=subprocess.run(['node','--input-type=module','-e',code],cwd=ROOT,input=json.dumps(requests),capture_output=True,text=True)
assert p.returncode==0,p.stderr
out=[json.loads(x) for x in p.stdout.splitlines()]
def reference(spec,override,mode,y,exact=False):
 # Independent hand differentiation of every scalar term. Object/Fraction
 # arithmetic verifies small exact enclosures against decimal-rational inputs.
 n=len(spec['nodes']);E=len(spec['edges']);dim=2*n+E
 cv=lambda v:F(str(v)) if exact else float(v)
 zero=cv(0);A=np.full((dim,dim),zero,dtype=object if exact else float);v=np.full(dim,zero,dtype=object if exact else float)
 X=[cv(z) for z in y]
 a,b,c,r=[cv((spec['parameters']|override['parameters'])[k]) for k in ['a','b','c','r']]
 for i in range(n):
  u,z=X[2*i:2*i+2];U,V=2*i,2*i+1
  if mode=='rational':v[U]=-a*u+b*z;A[U,U]=-a
  else:v[U]=math.sin(u)+b*z;A[U,U]=math.cos(u)
  A[U,V]=b;v[V]=c*u-z;A[V,U]=c;A[V,V]=-cv(1)
 for j,(e,w0) in enumerate(zip(spec['edges'],override['weights'])):
  w=cv(w0);aU=2*e['from'];bU=2*e['to'];aV=aU+1;bV=bU+1;G=2*n+j
  x,z,y0,y1,g=[X[k] for k in (aU,bU,aV,bV,G)]
  flux=w*g*(x-z);fv=w*(y0-y1)
  v[aU]+=-flux+y0*g;v[bU]+=flux+y1*g
  v[aV]+=-fv+cv(.2)*g;v[bV]+=fv+cv(.3)*x
  for row,sign in [(aU,-1),(bU,1)]:
   A[row,aU]+=sign*w*g;A[row,bU]-=sign*w*g;A[row,G]+=sign*w*(x-z)
  A[aU,aV]+=g;A[aU,G]+=y0;A[bU,bV]+=g;A[bU,G]+=y1
  A[aV,aV]-=w;A[aV,bV]+=w;A[aV,G]+=cv(.2)
  A[bV,aV]+=w;A[bV,bV]-=w;A[bV,aU]+=cv(.3)
  if mode=='rational':v[G]=r*(x+z-g);A[G,aU]=r;A[G,bU]=r
  else:v[G]=r*(math.exp(x-z)-g);A[G,aU]=r*math.exp(x-z);A[G,bU]=-r*math.exp(x-z)
  A[G,G]=-r
 for f in spec['projectedFields']:
  ids=list(range(0 if f=='u' else 1,2*n,2))
  av=sum(v[i] for i in ids)/cv(n)
  col=[sum(A[i,j] for i in ids)/cv(n) for j in range(dim)]
  for i in ids:
   v[i]-=av
   for j in range(dim):A[i,j]-=col[j]
 return v,A
stats={'cases':0,'rhsValues':0,'jacobianEntries':0,'exactEnclosureEntries':0,'trajectoryValues':0,'maxRhsError':0.,'maxJacobianError':0.,'maxTrajectoryError':0.,'maxProjectedRhsResidual':0.,'maxProjectedJacobianColumnResidual':0.,'methods':{}}
failures=[]
for i,(req,res,case) in enumerate(zip(requests,out,cases,strict=True)):
 try:
  spec,ov,mode=req['spec'],req['override'],case[2];n=case[0];y=np.array([z for row in spec['nodes'] for z in row]+[z for e in spec['edges'] for z in e['state']]);d=len(y)
  v,A=reference(spec,ov,mode,y);stats['cases']+=1
  lin=res['lin'];assert lin['ok'],lin.get('reason')
  stats['methods'][lin['method']]=stats['methods'].get(lin['method'],0)+1
  matrix=np.zeros((d,d))
  assert len(lin['rows'])==d
  for row,entries in enumerate(lin['rows']):
   assert len(set(j for j,_ in entries))==len(entries)
   for j,z in entries:matrix[row,j]=z
  ev=float(max(abs(v-np.array(res['rhs']))));ej=float(np.max(abs(A-matrix)))
  stats['maxRhsError']=max(stats['maxRhsError'],ev);stats['maxJacobianError']=max(stats['maxJacobianError'],ej)
  stats['rhsValues']+=d;stats['jacobianEntries']+=d*d
  assert ev<3e-12 and ej<3e-12,(ev,ej)
  for f in spec['projectedFields']:
   ids=list(range(0 if f=='u' else 1,2*n,2))
   e1=abs(sum(res['rhs'][j] for j in ids));e2=float(np.max(abs(matrix[ids,:].sum(axis=0))))
   stats['maxProjectedRhsResidual']=max(stats['maxProjectedRhsResidual'],e1);stats['maxProjectedJacobianColumnResidual']=max(stats['maxProjectedJacobianColumnResidual'],e2)
   assert e1<1e-11 and e2<1e-11
  if lin['method']=='exact-rational':
   _,exact=reference(spec,ov,mode,y,exact=True)
   for k in range(d):
    for j in range(d):
     assert F.from_float(float(lin['lower'][k][j]))<=exact[k,j]<=F.from_float(float(lin['upper'][k][j])),(k,j,exact[k,j],lin['lower'][k][j],lin['upper'][k][j])
   stats['exactEnclosureEntries']+=d*d
  if res['trajectory'] is not None:
   traj=res['trajectory'];truth=solve_ivp(lambda t,z:reference(spec,ov,mode,z)[0],(0,.1),y,t_eval=traj['times'],rtol=1e-12,atol=1e-14,method='DOP853')
   assert truth.success
   err=float(np.max(abs(truth.y.T-np.array(traj['states']))));stats['maxTrajectoryError']=max(stats['maxTrajectoryError'],err);stats['trajectoryValues']+=truth.y.size
   assert err<1e-8,err
 except Exception as exc:failures.append({'case':i,'dimensions':case,'reason':repr(exc)})
report={'seed':SEED,**stats,'failures':failures,'scope':'Synthetic generic equations. Numerical point derivatives are not certified interval derivatives unless exact-rational bounds are supplied at the decimal-spelled point.'}
(ROOT/'verification'/'spatial-operators-reference.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2));assert not failures
