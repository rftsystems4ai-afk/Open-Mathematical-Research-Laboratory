"""Independent SciPy / NumPy reference checks for graph-coupled IVPs.

Run from repository root: python tests/coupled-system-reference.py
No expression evaluation in the oracle: formulas are independently coded.
"""
import json, random, subprocess, pathlib
import numpy as np
from scipy.linalg import expm
from scipy.integrate import solve_ivp
seed=202612281650
rng=random.Random(seed); root=pathlib.Path(__file__).resolve().parents[1]
cases=[]
def rand():return rng.uniform(-1,1)
for mode in ['diffusion','oscillator','adaptation','time-dependent']:
 for i in range(50):
  n=rng.randint(2,6)
  edges=[{'from':j,'to':j+1,'weight':rng.uniform(.1,.6),'state':[]} for j in range(n-1)]
  for _ in range(rng.randrange(n+1)):
   a,b=rng.sample(range(n),2)
   edges.append({'from':a,'to':b,'weight':rng.uniform(-.2,.6),'state':[]})
  if i%7==0:edges=[]
  if mode=='oscillator':
   spec={'nodeFields':['x','v'],'edgeFields':[],'nodes':[[rand(),rand()] for _ in range(n)],'edges':edges,'parameters':{'k':rng.uniform(.1,1.2),'c':rng.uniform(.1,.5)},'nodeRates':{'x':'v','v':'-k*x-c*v'},'edgeRates':{},'fluxes':{'v':'w*(a_x-b_x)'}}
  elif mode=='adaptation':
   for e in edges:e['state']=[rng.uniform(.1,.5)]
   spec={'nodeFields':['u'],'edgeFields':['g'],'nodes':[[rand()] for _ in range(n)],'edges':edges,'parameters':{'r':rng.uniform(.1,.6)},'nodeRates':{},'edgeRates':{'g':'r*((a_u-b_u)^2-g)'},'fluxes':{'u':'w*g*(a_u-b_u)'}}
  elif mode=='time-dependent':
   spec={'nodeFields':['u'],'edgeFields':[],'nodes':[[rand()] for _ in range(n)],'edges':edges,'parameters':{'k':rng.uniform(.1,.6)},'nodeRates':{'u':'t-k*u'},'edgeRates':{},'fluxes':{'u':'w*(a_u-b_u)'}}
  else:
   spec={'nodeFields':['u'],'edgeFields':[],'nodes':[[rand()] for _ in range(n)],'edges':edges,'parameters':{'k':rng.uniform(.1,.8)},'nodeRates':{},'edgeRates':{},'fluxes':{'u':'k*w*(a_u-b_u)'}}
  duration=rng.uniform(.2,1.2);method='rk4' if i%2==0 else 'heun';steps=80 if method=='rk4' else 160
  opts={'duration':duration,'method':method,'steps':steps,'sampleEvery':steps//4}
  if i%3==0:opts['weights']=[e['weight']*rng.uniform(.5,1.5) for e in edges]
  if i%4==0:opts['initial']=[x+rng.uniform(-.1,.1) for r in spec['nodes'] for x in r]+[x for e in edges for x in e['state']]
  if i%5==0:opts['parameters']={k:v*.8 for k,v in spec['parameters'].items()}
  cases.append({'mode':mode,'spec':spec,'options':opts})
source="""
import {prepareSystem,integrate} from './mathematical-engine/models/coupled-system.mjs';
import {readFileSync} from 'node:fs';
for(const c of JSON.parse(readFileSync(0,'utf8'))){
 const s=prepareSystem(c.spec);try{
  const r=integrate(s,c.options);
  const overrides={};for(const k of ['weights','parameters'])if(k in c.options)overrides[k]=c.options[k];
  console.log(JSON.stringify({r,rhs:s.rhs(0,c.options.initial??s.initial,overrides)}))
 }catch(e){console.log(JSON.stringify({error:e.message}))}
}
"""
stats={};failures=[];checks=0
for start in range(0,len(cases),20):
 block=cases[start:start+20];p=subprocess.run(['node','--input-type=module','-e',source],input=json.dumps(block),capture_output=True,text=True,cwd=root)
 assert p.returncode==0,p.stderr
 for case,line in zip(block,p.stdout.splitlines(),strict=True):
  mode,s,o=[case[x] for x in ['mode','spec','options']]
  stat=stats.setdefault(mode,{'cases':0,'passed':0,'maxReferenceError':{'rk4':0,'heun':0},'maxDiscreteReplayError':0,'maxConservationDefect':0})
  stat['cases']+=1
  try:
   result=json.loads(line);r=result['r']
   n=len(s['nodes']);nf=len(s['nodeFields']);offset=n*nf
   par=s['parameters']|o.get('parameters',{});w=o.get('weights',[e['weight'] for e in s['edges']])
   initial=np.array(o.get('initial',[x for row in s['nodes'] for x in row]+[x for e in s['edges'] for x in e['state']]))
   def rhs(t,y):
    ans=np.zeros_like(y)
    if mode=='oscillator':
     ans[:offset:2]=y[1:offset:2];ans[1:offset:2]=-par['k']*y[:offset:2]-par['c']*y[1:offset:2]
    elif mode=='time-dependent':ans[:offset]=t-par['k']*y[:offset]
    for j,(e,weight) in enumerate(zip(s['edges'],w)):
     a,b=e['from']*nf,e['to']*nf
     q=y[a]-y[b]
     if mode=='oscillator':flux=weight*q;a+=1;b+=1
     elif mode=='adaptation':
      flux=weight*y[offset+j]*q;ans[offset+j]=par['r']*(q*q-y[offset+j])
     elif mode=='diffusion':flux=par['k']*weight*q
     else:flux=weight*q
     ans[a]-=flux;ans[b]+=flux
    return ans
   np.testing.assert_allclose(result['rhs'],rhs(0,initial),atol=1e-12,rtol=1e-12)
   checks+=len(initial)
   exact=solve_ivp(rhs,[0,o['duration']],initial,method='DOP853',t_eval=r['times'],rtol=1e-12,atol=1e-14)
   assert exact.success
   if mode in ['diffusion','oscillator']:
    matrix=np.column_stack([rhs(0,v) for v in np.eye(len(initial))])
    truth=np.array([expm(t*matrix)@initial for t in r['times']])
    np.testing.assert_allclose(exact.y.T,truth,atol=2e-11,rtol=2e-11)
    checks+=truth.size
   else:truth=exact.y.T
   err=float(np.max(abs(np.asarray(r['states'])-truth)))
   stat['maxReferenceError'][o['method']]=max(stat['maxReferenceError'][o['method']],err)
   # Chosen bounded non-stiff cases; these are comparison tolerances, not guaranteed solver bounds.
   assert err < (3e-7 if o['method']=='rk4' else 2e-4),err
   checks+=truth.size
   y=initial.copy();h=o['duration']/o['steps']
   for j in range(o['steps']):
    t=j*h;a=rhs(t,y)
    if o['method']=='heun':y=y+h*(a+rhs(t+h,y+h*a))/2
    else:
     b=rhs(t+h/2,y+h*a/2);c=rhs(t+h/2,y+h*b/2);d=rhs(t+h,y+h*c)
     y=y+h*(a+2*b+2*c+d)/6
   dev=float(np.max(abs(y-np.asarray(r['final']))))
   stat['maxDiscreteReplayError']=max(stat['maxDiscreteReplayError'],dev)
   np.testing.assert_allclose(r['final'],y,atol=1e-12,rtol=1e-12);checks+=len(y)
   if mode in ['diffusion','adaptation']:
    conservation=float(np.max(abs(np.asarray(r['states'])[:,:offset].sum(axis=1)-initial[:offset].sum())))
    stat['maxConservationDefect']=max(stat['maxConservationDefect'],conservation);assert conservation<3e-13
    checks+=len(r['states'])
   stat['passed']+=1
  except Exception as e:failures.append({'case':case,'error':repr(e),'result':line[:300]})
 print(start+len(block),'/',len(cases),flush=True)
report={'seed':seed,'validCases':len(cases),'passed':sum(x['passed'] for x in stats.values()),'scalarChecks':checks,'modules':stats,'failures':failures,
 'limitations':'Bounded synthetic non-stiff cases. Numerical comparisons and invariants do not prove global accuracy, stability, physical relevance or general conservation.'}
print(json.dumps(report,indent=2))
(root/'verification'/'coupled-system-reference.json').write_text(json.dumps(report,indent=2)+'\n')
assert not failures
