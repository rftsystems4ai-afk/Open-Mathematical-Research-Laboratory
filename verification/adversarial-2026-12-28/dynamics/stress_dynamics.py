import itertools as it, json, random, subprocess, math, pathlib, collections
import numpy as np
from scipy.linalg import expm
from scipy.stats import norm, uniform, expon, poisson
from fractions import Fraction as F
DIR=pathlib.Path(__file__).parent
SRC=DIR.parents[2]
rng=random.Random(202612281624)
cases=collections.defaultdict(list)
def add(name, **s): cases[name].append(s)
for m in ('growth','decay','logistic','relax'):
 for i in range(100): add('ode',model=m, initial=rng.randint(0,100)/10,rate=rng.randint(0,10)/10,duration=rng.randint(1,6),steps=rng.randint(6,120))
 for y,r,t,n in it.product((0,5,10),(0,1),(1,6),(6,120)): add('ode',model=m,initial=y,rate=r,duration=t,steps=n)
for k,c in it.product(range(1,5),range(61)):
 for x,v in [(rng.randint(-30,30)/10,rng.randint(-30,30)/10),(-3,3),(0,0)]: add('phase',k=k,c=c/10,x=x,v=v,time=rng.randint(0,100)/10)
for k,n,r,steps in it.product(range(1,8),('8','16','32','64'),(.1,.2,.3,.4,.5),(0,1,100)):
 add('heat',mode=k,mesh=n,ratio=r,steps=steps)
for w in ('square','saw','triangle'):
 for _ in range(100): add('fourier',wave=w,terms=rng.randint(1,20),cycles=rng.randint(1,3),amplitude=rng.randint(0,30)/10,phase=rng.randint(0,360))
for curve in ('linear','cubic','quartic','absolute'):
 for l,r in it.product(range(-3,4),repeat=2):
  for n in [1,20,rng.randint(1,20)]: add('quadrature',curve=curve,left=l,right=r,pairs=n,method='simpson')
for _ in range(400): add('orbit',rate=rng.randint(0,400)/100,seed=rng.randint(0,100)/100,steps=rng.randint(1,200))
for seed in range(1,101):
 for b in (1,40): add('monte',seed=seed,batches=b)
for _ in range(300):
 add('distribution',family=rng.choice(('normal','uniform','exponential','poisson')),offset=rng.randint(-3,3),scale=rng.randint(1,4),threshold=rng.randint(-60,120)/10)
for _ in range(200): add('descent',a=rng.randint(1,3),b=rng.randint(1,3),x=rng.randint(-3,3),y=rng.randint(-3,3),rate=rng.randint(1,10)/10,steps=rng.randint(0,12))
modules={'ode':'dynamics','phase':'dynamics','orbit':'dynamics','heat':'evolution','monte':'evolution','descent':'evolution','fourier':'fourier','quadrature':'analysis','distribution':'statistics'}
results={}
for name,params in cases.items():
 counts={'cases':len(params),'passed':0,'checks':0,'failures':[],'max_abs_error':0.0}
 ext=f"""
 import {{{name}}} from './mathematical-engine/models/{modules[name]}.mjs';
 import {{readFileSync}} from 'node:fs';
 for(const s of JSON.parse(readFileSync(0,'utf8'))) {{
 try {{ let r={name}(s); if('{name}'==='phase')r.rows=r.rows.filter((v,i)=>i%25===0); console.log(JSON.stringify(r,(_,v)=>typeof v==='bigint'?v.toString():v)); }}catch(e){{console.log(JSON.stringify({{error:String(e)}}))}}
 }}
 """
 # restrict memory for large traces
 for base in range(0,len(params),25):
  batch=params[base:base+25]
  p=subprocess.run(['node','--input-type=module','-e',ext],input=json.dumps(batch),text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,cwd=SRC)
  assert p.returncode==0,p.stderr
  for s,row in zip(batch,p.stdout.splitlines(),strict=True):
   try:
    r=json.loads(row)
    assert not isinstance(r,dict) or ('error' not in r or name=='heat'),str(r)
    def close(actual,expected,atol=1e-11,rtol=1e-10):
     actual=np.array(actual,float);expected=np.array(expected,float)
     counts['checks']+=actual.size
     err=float(np.max(np.abs(actual-expected))) if actual.size else 0
     counts['max_abs_error']=max(counts['max_abs_error'],err)
     np.testing.assert_allclose(actual,expected,atol=atol,rtol=rtol)
    if name=='ode':
     y=s['initial']; r0=s['rate']; n=s['steps']; h=s['duration']/n
     t=np.linspace(0,s['duration'],n+1)
     m=s['model']
     ref={'growth':y*np.exp(r0*t),'decay':y*np.exp(-r0*t),'relax':5+(y-5)*np.exp(-r0*t),'logistic':10*y/(y+(10-y)*np.exp(-r0*t))}[m]
     close([x['reference'] for x in r['rows']],ref)
     f=lambda y:r0*{'growth':y,'decay':-y,'relax':5-y,'logistic':y-y*y/10}[m]
     e=q=y; es=[]; qs=[]
     for _ in range(n+1):
      es.append(e);qs.append(q)
      e+=h*f(e)
      A=h*f(q); B=h*f(q+A/2); C=h*f(q+B/2); D=h*f(q+C)
      q+=(A+2*B+2*C+D)/6
     close([x['euler'] for x in r['rows']],es);close([x['rk'] for x in r['rows']],qs)
    elif name=='phase':
     M=np.array([[0,1],[-s['k'],-s['c']]])
     values=np.array([expm(M*x['t'])@[s['x'],s['v']] for x in r['rows']]);close([[x['x'],x['v']] for x in r['rows']],values)
     E=(s['k']*values[:,0]**2+values[:,1]**2)/2
     close([x['energy'] for x in r['rows']],E);assert max(np.diff(E))<1e-10
    elif name=='heat':
     n=int(s['mesh']);k=s['mode'];rho=s['ratio'];j=np.arange(n+1)
     ini=np.sin(np.pi*k*j/n);ini[0]=ini[-1]=0
     factor=(1-4*rho*np.sin(np.pi*k/(2*n))**2)**s['steps']
     close([x['v'] for x in r['rows']],ini*factor)
     close([x['exact'] for x in r['rows']],ini*np.exp(-np.pi**2*k*k*s['steps']*rho/n**2))
    elif name=='fourier':
     t=np.arange(1441)*2*np.pi*s['cycles']/1440+s['phase']*np.pi/180
     a=s['amplitude'];w=s['wave'];n=np.arange(1,s['terms']+1) if w=='saw' else 2*np.arange(s['terms'])+1
     b=2*(-1)**np.arange(s['terms'])*a/(np.pi*n) if w=='saw' else 4*a/(np.pi*n) if w=='square' else 8*(-1)**np.arange(s['terms'])*a/(np.pi*n)**2
     close(r['harmonics'],np.column_stack((n,b)))
     approx=np.sin(t[:,None]*n)@b
     close([x['sum'] for x in r['rows']],approx,atol=2e-10)
     if w=='saw':
      target=a*np.arctan2(np.sin(t),np.cos(t))/np.pi;target[abs(np.cos(t)+1)<1e-13]=0
     elif w=='square':
      target=a*np.sign(np.sin(t)); target[abs(np.sin(t))<1e-12]=0
     else:target=2*a/np.pi*np.arctan2(np.sin(t),abs(np.cos(t)))
     close([x['target'] for x in r['rows']],target)
     close(r['rms'],np.sqrt(np.mean((target[:-1]-approx[:-1])**2)))
    elif name=='quadrature':
     l=F(s['left']);h=F(s['right']-s['left'],2*s['pairs']); n=2*s['pairs'];curve=s['curve']
     f=lambda x: {'linear':2*x-1,'cubic':x**3-x,'quartic':x**4,'absolute':abs(x)}[curve]
     p=lambda x: {'linear':x*x-x,'cubic':x**4/4-x*x/2,'quartic':x**5/5,'absolute':x*abs(x)/2}[curve]
     exact=p(l+n*h)-p(l)
     vals=[f(l+j*h) for j in range(n+1)]
     ans=[h*sum(f(l+(j+F(1,2))*h) for j in range(n)),h*(sum(vals[1:-1])+(vals[0]+vals[-1])/2),h*(vals[0]+vals[-1]+4*sum(vals[1:-1:2])+2*sum(vals[2:-1:2]))/3]
     assert F(r['exact']['exact'])==exact
     for a,b in zip(ans,r['results']):
      assert F(b['value']['exact'])==a;assert F(b['error'])==abs(a-exact)
     counts['checks']+=7
    elif name=='orbit':
     x=s['seed'];y=x-1e-6 if x==1 else x+1e-6
     for row in r:
      assert 0<=row['x']<=1 and 0<=row['y']<=1
      close([row['x'],row['y'],row['gap']],[x,y,abs(y-x)],atol=1e-15,rtol=1e-15)
      x=s['rate']*x*(1-x);y=s['rate']*y*(1-y)
    elif name=='monte':
     m=2147483647;state=s['seed'];hits=0
     for row in r['rows']:
      state=state*16807%m;u=state;state=state*16807%m;v=state;hit=u*u+v*v<=m*m
      hits+=hit
      assert int(row['u'])==u and int(row['v'])==v and hit==row['inside'] and hits==row['hits']
      assert row['estimate']==4*hits/row['i']
      counts['checks']+=5
     assert r['hits']==hits
    elif name=='distribution':
     m=s['offset'];d=s['scale'];x=s['threshold'];w=s['family']
     if w=='normal':q=norm(loc=m,scale=d);pdf=q.pdf(x)
     elif w=='uniform':q=uniform(loc=m,scale=d);pdf=q.pdf(x)
     elif w=='exponential':q=expon(loc=m,scale=d);pdf=q.pdf(x)
     else:q=poisson(mu=d,loc=m);pdf=q.pmf(x)
     close([r['lower'],r['upper'],r['height'],r['mean'],r['variance']],[q.cdf(x),q.sf(x),pdf,q.mean(),q.var()],atol=2e-15)
    elif name=='descent':
     a,b=s['a'],s['b']; x=F(s['x']);y=F(s['y']);rate=F(str(s['rate']))
     for row in r['rows']:
      loss=(a*(x+y)**2+b*(x-y)**2)/4
      assert F(*map(int,row['X']))==x and F(*map(int,row['Y']))==y and F(*map(int,row['value']))==loss
      counts['checks']+=3
      x,y=x-rate*(a*(x+y)+b*(x-y))/2,y-rate*(a*(x+y)-b*(x-y))/2
    counts['passed']+=1
   except Exception as e:
    counts['failures'].append({'input':s,'error':str(e)[:1200]})
 results[name]=counts
 print(name,counts['passed'],counts['cases'],counts['checks'],len(counts['failures']),flush=True)
 (DIR/'rerun-stress_dynamics.json').write_text(json.dumps({'seed':202612281624,'results':results},indent=2))
