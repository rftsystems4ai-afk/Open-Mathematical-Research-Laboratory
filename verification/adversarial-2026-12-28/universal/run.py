#!/usr/bin/env python3
import json, math, collections, pathlib, subprocess, platform
from fractions import Fraction as F
import numpy as np
import scipy
from scipy.integrate import quad
from scipy.optimize import brentq
rng=np.random.default_rng(920261228)
cases=[];refs=[]
def add(mode,settings,ref,label): cases.append(dict(mode=mode,settings=settings));refs.append((ref,label))
def parser(e,ref,label='exact',bindings=None,box=None):
 add('parser',dict(expression=e,bindings=bindings or {},box=box),ref,label)
for i in range(320):
 a,b,c,d=[int(n) for n in rng.integers(-99,100,4)]; b=b or 1; d=d or 1
 e=f'(({a}/100)+({b}/10))*({c}/7)-({d}/13)'
 parser(e,F(F(a,100)+F(b,10))*F(c,7)-F(d,13))
for i in range(150):
 a=round(float(rng.uniform(-3,3)),4); x=round(float(rng.uniform(.02,3)),4)
 for e,ref in [
 ('sin(x)+a',math.sin(x)+a),('cos(x)*a',math.cos(x)*a),('log(x)+a',math.log(x)+a),
 ('sqrt(x)*a',math.sqrt(x)*a),('exp(a*x)',math.exp(a*x)),('atan(x)+a',math.atan(x)+a),
 ('cbrt(-x)+a',-x**(1/3)+a),('tanh(x)+a',math.tanh(x)+a)]:
  parser(e,ref,'approx',dict(a=a,x=x))
for e,v in [('2^3^2',512),('-2^2',-4),('(-2)^2',4),('2^-3',F(1,8)),('0.1+0.2',F(3,10)),('1e16+1-1e16',1),('sin(19*pi/2)',-1),('cos(-7*pi)',-1),('tan(pi)',0)]:
 parser(e,F(v))
for e in ['sqrt(-1)','log(0)','asin(1.0000000000000001)','acos(-1.0000000000000001)','1/0','tan(pi/2)','0^0','(-8)^(1/3)','1e309','1e-400','exp(-1000)','exp(1000)','2x','sin(x','1;alert(1)','x.__proto__','NaN','Infinity','sin(1000000000000000000)','2**3','x+','', 'foo(x)', '1e99999']:
 parser(e,None,'reject',dict(x=2))
for i in range(75):
 a=round(float(rng.uniform(.4,2.5)),2); b=round(float(rng.uniform(-.6,.6)),2)
 # A distinct family of smooth, monotone curves with non-polynomial primitive.
 e='a*atan(x-b)'; f=lambda x,a=a,b=b:a*np.arctan(x-b); df=lambda x,a=a,b=b:a/(1+(x-b)**2)
 add('analysis',dict(expression=e,parameters=dict(a=a,b=b),lo=-2,hi=3,point=.85,intervals=[100,200,600][i%3]),(f,df,[b]),'atan')
for i in range(60):
 a=round(float(rng.uniform(.3,2.5)),2); b=round(float(rng.uniform(-.5,.5)),2); k=round(float(rng.uniform(.2,2.5)),2)
 e='a*tanh(k*(x-b))'; f=lambda x,a=a,b=b,k=k:a*np.tanh(k*(x-b));df=lambda x,a=a,b=b,k=k:a*k/np.cosh(k*(x-b))**2
 add('analysis',dict(expression=e,parameters=dict(a=a,b=b,k=k),lo=-2,hi=2,point=.75,intervals=[100,200,600][i%3]),(f,df,[b]),'tanh')
for i in range(40):
 b=round(float(rng.uniform(-.65,.65)),2); a=round(float(rng.uniform(.4,2)),2)
 e='a*cosh(x-b)';f=lambda x,a=a,b=b:a*np.cosh(x-b);df=lambda x,a=a,b=b:a*np.sinh(x-b)
 add('analysis',dict(expression=e,parameters=dict(a=a,b=b),lo=-2,hi=2,point=1.1,intervals=[100,200,600][i%3]),(f,df,[]),'cosh')
for i in range(60):
 a=round(float(rng.uniform(.5,1.5)),2);b=round(float(rng.uniform(-.4,.4)),2);c=round(float(rng.uniform(.5,1.6)),2)
 # Positive, entirely in-domain rational with a pair of intersections.
 f=lambda x,b=b,a=a:a/(1+(x-b)**2); g=lambda x,a=a,c=c:a/(1+c*c)+0*x
 add('comparison',dict(expressions=['a/(1+(x-b)^2)','a/(1+c^2)'],visible=[True,True],parameters=dict(a=a,b=b,c=c),lo=-3,hi=3,intervals=[100,200,400,600,1200][i%5]),(f,g,[b-c,b+c]),'rational crossings')
for i in range(60):
 k=round(float(rng.uniform(.2,1.1)),2)
 f=lambda x,p,k=k: p*np.cos(k*x); d=lambda x,p,k=k: np.cos(k*x)
 add('sweep',dict(expression='a*cos(k*x)',parameters=dict(a=1,k=k),parameter='a',lo=-2,hi=2,probe=.7,pLo=-2,pHi=3,spacing='linear',pIntervals=[10,20,40][i%3],xIntervals=[50,100,200][i%3],selected=0),(f,d),'cos sweep')
for i in range(60):
 k=round(float(rng.uniform(.2,1.1)),2)
 f=lambda x,p,k=k: np.log(1+p*x*x+k); d=lambda x,p,k=k: x*x/(1+p*x*x+k)
 add('sweep',dict(expression='log(1+a*x^2+k)',parameters=dict(a=1,k=k),parameter='a',lo=-1,hi=1,probe=.7,pLo=.01,pHi=5,spacing='log',pIntervals=[10,20,40][i%3],xIntervals=[50,100,200][i%3],selected=0),(f,d),'log sweep')
for i in range(60):
 pole=round(float(rng.uniform(.02,.98)),6)
 # non-grid poles; test ordinary domain screen vs cancellation-heavy equivalent
 for e,label in [(f'1/(x-{pole})','pole ordinary'),(f'1/((x+1e16)-1e16-{pole})','pole cancellation'),(f'1/abs((x+1e16)-1e16-{pole})','positive pole cancellation')]:
  add('analysis',dict(expression=e,parameters={},lo=0,hi=1,point=.25,intervals=100),None,label)
# Explicit invalid comparison/sweep configuration
for bad in [dict(lo=1,hi=1),dict(intervals=7),dict(parameters={'extra':1}),dict(visible=[True]),dict(lo=1e16,hi=1e16+4)]:
 s=dict(expressions=['x','0'],visible=[True,True],parameters={},lo=-1,hi=1,intervals=100); s.update(bad); add('comparison',s,None,'invalid settings')
for bad in [dict(pLo=-1,spacing='log'),dict(selected=11),dict(probe=3),dict(pIntervals=12),dict(xIntervals=99),dict(pHi=1000001),dict(parameters={'a':1.001})]:
 s=dict(expression='a*x',parameters={'a':1},parameter='a',lo=-1,hi=1,probe=0,pLo=-2,pHi=3,spacing='linear',pIntervals=10,xIntervals=50,selected=0);s.update(bad);add('sweep',s,None,'invalid settings')
passes=collections.Counter();fails=collections.Counter();examples={}; withholding=collections.Counter();counts=collections.Counter()
def check(k,ok,i,detail=None):
 (passes if ok else fails)[k]+=1
 if not ok and len(examples.setdefault(k,[]))<10:examples[k].append(dict(case=i,settings=cases[i]['settings'],detail=detail))
def near(a,b,rt=1e-8,at=1e-10):
 return a is not None and math.isclose(a,float(b),rel_tol=rt,abs_tol=at)
harness=pathlib.Path(__file__).with_name('harness.mjs')
for start in range(0,len(cases),40):
 subset=cases[start:start+40]
 results=json.loads(subprocess.check_output(['node',str(harness)],input=json.dumps(subset),text=True))
 for i,r in enumerate(results,start):
  s=cases[i]['settings'];mode=cases[i]['mode'];ref,label=refs[i];counts[mode]+=1
  if label in ['reject','invalid settings']:check(label,'error' in r,i,r);continue
  if 'error' in r:check(mode+' execution',False,i,r);continue
  if mode=='parser':
   if label=='exact':
    check('parser binary64 exact conversion',r['value']==float(ref),i,[r, str(ref)])
    check('parser exact rational',r['exact']==str(ref),i,[r,str(ref)])
   else:check('parser approximate functions',near(r['value'],ref,1e-12,1e-12),i,[r,ref])
  elif mode=='analysis':
   if 'pole' in label:
    check(label,not r['integral']['ok'],i,r['integral']);continue
   f,d,roots=ref
   for x,y in r['rows']:check('analysis sample',near(y,f(x),1e-11,1e-11),i,[x,y,float(f(x))])
   q=r['integral'];expected=quad(f,s['lo'],s['hi'],epsabs=1e-12)[0]
   check('analysis integral',q['ok'] and near(q['fine'],expected,1e-7,2e-7),i,[q,expected])
   t=r['tangent']
   if not t['ok']:withholding['analysis tangent']+=1
   else:check('analysis tangent',near(t['slope'],d(s['point']),1e-6,1e-7),i,[t,float(d(s['point']))])
   actual=r['roots']['candidates'];check('analysis root count',len(actual)==len(roots),i,actual)
   for a,b in zip(actual,roots):check('analysis root coordinate',near(a['x'],b,0,2e-8),i,[a,b])
  elif mode=='comparison':
   f,g,roots=ref
   for x,y,z in r['rows']:
    check('comparison sample 1',near(y,f(x),1e-11,1e-11),i,[x,y,float(f(x))]); check('comparison sample 2',near(z,g(x),1e-11,1e-11),i,[x,z,float(g(x))])
   actual=r['pairs'][0]['candidates'];check('comparison crossing count',len(actual)==len(roots),i,actual)
   for a,b in zip(actual,roots):check('comparison crossing coordinate',near(a['x'],b,0,2e-8),i,[a,b])
  elif mode=='sweep':
   f,d=ref;xs=np.array(r['xs']);base=f(xs,1)
   for j,q in enumerate(r['scenarios']):
    p=q['p']; expected=f(xs,p)
    for y,t in zip(q['ys'],expected):check('sweep sample',near(y,t,1e-10,1e-10),i,[p,y,float(t)])
    check('sweep min',near(q['min'],np.min(expected)),i,[p,q['min'],float(np.min(expected))])
    check('sweep max',near(q['max'],np.max(expected)),i,[p,q['max'],float(np.max(expected))])
    check('sweep RMS',near(q['rms'],np.sqrt(np.mean((expected-base)**2))),i,[p,q['rms'],float(np.sqrt(np.mean((expected-base)**2)))])
    check('sweep probe',near(q['probe'],f(s['probe'],p)),i,[p,q['probe'],float(f(s['probe'],p))])
    if j==0 or j==len(r['scenarios'])-1:check('sweep endpoint withheld',q['sensitivity']['value'] is None,i,q['sensitivity'])
    elif q['sensitivity']['value'] is None:withholding['sweep derivative']+=1
    else:check('sweep derivative',near(q['sensitivity']['value'],d(s['probe'],p),1e-5,1e-7),i,[p,q['sensitivity'],float(d(s['probe'],p))])
report=dict(seed=920261228,configurations=len(cases),by_mode=counts,pass_assertions=passes,fail_assertions=fails,withheld=withholding,failure_examples=examples,versions=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,node=subprocess.check_output(['node','--version'],text=True).strip()),note='Probe and sample checks use analytic reference functions with NumPy; integrals via SciPy QUADPACK, exact rational values via fractions.Fraction. Pole fixtures analytically divergent. Withheld numerical derivatives counted separately, not passes.')
print(json.dumps(report,indent=2,allow_nan=False))
