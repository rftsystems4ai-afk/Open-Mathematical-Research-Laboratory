"""Independent high-precision mpmath reference checks for the public smooth derivative parser."""
import json, math, random, subprocess, pathlib, collections, mpmath as mp
ROOT=pathlib.Path(__file__).resolve().parents[1];mp.mp.dps=100;SEED=912661;rng=random.Random(SEED);cases=[];refs=[]
def add(expr,b,f,tag):
 keys=list(b)+['unused'];args=[mp.mpf(str(v)) for v in b.values()];d=[mp.diff(f,tuple(args),tuple(1 if i==j else 0 for i in range(len(args)))) for j in range(len(args))];d.append(mp.mpf('0'));cases.append(dict(expr=expr,bindings=b,keys=keys));refs.append((tag,f(*args),d))
funcs={n:getattr(mp,n if n!='log' else 'log') for n in ['exp','sin','cos','tan','sinh','cosh','tanh','log','sqrt','asin','acos','atan']};funcs['cbrt']=lambda x:mp.sign(x)*abs(x)**(mp.mpf(1)/3)
for name,f in funcs.items():
 for i in range(35):
  if name in ['asin','acos']:x=rng.uniform(-.98,.98)
  elif name in ['log','sqrt']:x=10**rng.uniform(-100,100)
  elif name=='cbrt':x=rng.choice([-1,1])*10**rng.uniform(-100,100)
  elif name=='tanh':x=rng.uniform(-70,70)
  elif name in ['exp','sinh','cosh']:x=rng.uniform(-100,100)
  elif name=='atan':x=rng.choice([-1,1])*10**rng.uniform(-100,100)
  elif name=='tan':x=rng.uniform(-1.2,1.2)
  else:x=rng.uniform(-20,20)
  add(f'{name}(x)',{'x':x},f,name)
for i in range(140):
 x=rng.uniform(.2,2.2);y=rng.uniform(-1.5,1.5)
 # Generic composite functions, including variable exponent and mixed exact/numeric terms.
 if i%4==0:expr='exp(x*y)/(1+x^2)+x^y';f=lambda x,y:mp.exp(x*y)/(1+x*x)+x**y
 elif i%4==1:expr='sin(x*y)+cos(y)/(1+x^2)+x*y';f=lambda x,y:mp.sin(x*y)+mp.cos(y)/(1+x*x)+x*y
 elif i%4==2:expr='tanh(x-y)*(sqrt(x)+exp(y))';f=lambda x,y:mp.tanh(x-y)*(mp.sqrt(x)+mp.exp(y))
 else:expr='atan(x*y)+log(x)*sinh(y)+x^3';f=lambda x,y:mp.atan(x*y)+mp.log(x)*mp.sinh(y)+x**3
 add(expr,{'x':x,'y':y},f,'composition')
# Stable very small derivatives (do not use finite difference of rounded function values).
for x in [20.,30.,60.,100.,150.]:
 add('tanh(x)',{'x':x},mp.tanh,'tail')
# mpmath diff can lose derivatives of a rounded constant at huge magnitude, so use analytic reference for atan and tanh.
for i,(tag,value,ds) in enumerate(refs):
 x=cases[i]['bindings'].get('x')
 if tag in ('tanh','tail'):
  z=mp.mpf(str(x));refs[i]=(tag,value,[1/mp.cosh(z)**2,mp.mpf(0)])
 if tag=='atan':
  z=mp.mpf(str(x));refs[i]=(tag,value,[1/(1+z*z),mp.mpf(0)])
adapter='''import fs from 'node:fs';import {compile} from './mathematical-engine/parser/expression.mjs';let req=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(req.map(r=>{try{return compile(r.expr).smoothPartials(r.bindings,r.keys)}catch(e){return {ok:false,reason:e.message}}})));'''
counts=collections.Counter();groups=collections.defaultdict(collections.Counter);failures=[];worst=0.;threshold=2e-10
for start in range(0,len(cases),100):
 out=json.loads(subprocess.check_output(['node','--input-type=module','-e',adapter],cwd=ROOT,text=True,input=json.dumps(cases[start:start+100])))
 for i,r in enumerate(out,start):
  tag,value,ds=refs[i];counts['cases']+=1;groups[tag]['cases']+=1
  if not r['ok']:counts['withheld']+=1;groups[tag]['withheld']+=1;failures.append(dict(case=cases[i],reason='unexpected withhold',actual=r));continue
  counts['computed']+=1;groups[tag]['computed']+=1
  for key,d in zip(cases[i]['keys'],ds):
   counts['derivative_checks']+=1;actual=r['partials'][key];exact=float(d);err=abs(actual-exact)/max(abs(exact),abs(actual),1e-300);worst=max(worst,err)
   if err>threshold:failures.append(dict(case=cases[i],coordinate=key,actual=actual,reference=exact,relative=err))
  counts['value_checks']+=1;expected=float(value);err=abs(r['value']-expected)/max(abs(expected),abs(r['value']),1e-300)
  if err>threshold:failures.append(dict(case=cases[i],reason='value',actual=r['value'],reference=expected,relative=err))
report=dict(seed=SEED,mpmath=mp.__version__,threshold=threshold,worst_relative_derivative_error=worst,counts=counts,groups=groups,failures=failures,notes='Independent high precision numerical reference checks; no interval certificate for transcendental operations. Stable analytic tail derivatives avoid subtraction of saturated values. Relative criterion uses max observed/reference magnitude and floor 1e-300.')
(ROOT/'verification'/'smooth-derivative-reference.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({**report,'failures':failures[:6]},indent=2));raise SystemExit(bool(failures))
