import json,subprocess, pathlib, random,itertools
from fractions import Fraction
from scipy.stats import beta
from math import comb
D=pathlib.Path(__file__).parent; S=D.parents[2]
rng=random.Random(202612281625)
cases=[]
for n in [1,2,3,15,30,59,60]:
 for k in sorted({0,1,n//2,max(0,n-1),n}):
  if k>n:continue
  for p in [0,1,5,50,95,99,100]:cases.append(dict(n=n,k=k,p=p,alpha=rng.choice([1,5,10,20])))
for _ in range(100): 
 n=rng.randint(1,60)
 cases.append(dict(n=n,k=rng.randint(0,n),p=rng.randint(0,100),alpha=rng.randint(1,20)))
src="""import {inference} from './mathematical-engine/models/statistics.mjs';
import {readFileSync} from 'node:fs';
for(const s of JSON.parse(readFileSync(0,'utf8'))){try{const r=inference(s);console.log(JSON.stringify({pvalue:r.pvalue.exact,decision:r.reject,interval:r.interval,lower:r.lower.exact,upper:r.upper.exact,reject:r.rows.map(x=>x.reject)}))}catch(e){console.log(JSON.stringify({error:e.message}))}}
"""
p=subprocess.run(['node','--input-type=module','-e',src],input=json.dumps(cases),capture_output=True,text=True,cwd=S);assert p.returncode==0,p.stderr
failures=[];passed=0;checks=0
for s,line in zip(cases,p.stdout.splitlines(),strict=True):
 try:
  r=json.loads(line)
  n,k,p,alpha=[s[x] for x in ['n','k','p','alpha']]
  m=[comb(n,i)*p**i*(100-p)**(n-i) for i in range(n+1)]
  d=100**n
  decisions=[]
  for i in range(n+1):
   a,b=Fraction(sum(m[:i+1]),d),Fraction(sum(m[i:]),d)
   pv=min(Fraction(1),2*min(a,b))
   decisions.append(pv < Fraction(alpha,100))
   if i==k:
    assert Fraction(r['lower'])==a and Fraction(r['upper'])==b and Fraction(r['pvalue'])==pv
    assert r['decision']==decisions[-1]
  assert r['reject']==decisions
  lo=beta.ppf(alpha/200,k,n-k+1) if k else 0
  hi=beta.isf(alpha/200,k+1,n-k) if k<n else 1
  assert -1e-14<=lo-r['interval'][0]<=1.000001e-8
  assert -1e-14<=r['interval'][1]-hi<=1.000001e-8
  checks+=n+7;passed+=1
 except Exception as e:failures.append({'s':s,'error':str(e),'output':line})
# Unsupported values and selection types: reject instead of coercion or stale values.
boundary_src="""import {ode,odeGrid,phase,phaseGrid,orbit,chaosGrid} from './mathematical-engine/models/dynamics.mjs';
import {heat,heatGrid,monte,monteGrid,descent,descentGrid} from './mathematical-engine/models/evolution.mjs';
import {fourier,grid} from './mathematical-engine/models/fourier.mjs';
import {quadrature,quadratureGrid} from './mathematical-engine/models/analysis.mjs';
import {distribution,distributionGrid,inference} from './mathematical-engine/models/statistics.mjs';
const suites=[
 [ode,odeGrid,{model:'growth'}],[phase,phaseGrid,{}],[orbit,chaosGrid,{}],[heat,heatGrid,{mesh:'16'}],[monte,monteGrid,{}],[descent,descentGrid,{}],[fourier,grid,{wave:'square'}],[quadrature,quadratureGrid,{curve:'linear',method:'mid'}],[distribution,distributionGrid,{family:'normal'}],[inference,{n:[1,60],k:[0,1],p:[0,100],alpha:[1,20]},{}]];
let cases=0,failed=[];
for(const [fn,g,choices] of suites){const def={...choices,...Object.fromEntries(Object.entries(g).map(([k,[min]])=>[k,min]))};
 for(const [key,[min,max,scale=1]] of Object.entries(g)) for(const v of [min-1/scale,max+1/scale,min+.5/scale,String(min),null,undefined,NaN,Infinity,-Infinity,[],{}]){cases++;try{fn({...def,[key]:v});failed.push([fn.name,key,String(v)])}catch{}}
 for(const key of Object.keys(choices))for(const v of ['',null,undefined,42,[],'unsupported']){cases++;try{fn({...def,[key]:v});failed.push([fn.name,key,String(v)])}catch{}}
}console.log(JSON.stringify({cases,failed}))
"""
p=subprocess.run(['node','--input-type=module','-e',boundary_src],capture_output=True,text=True,cwd=S);assert p.returncode==0,p.stderr
r={'inference':{'cases':len(cases),'passed':passed,'checks':checks,'failures':failures},'invalid_boundaries':json.loads(p.stdout),'seed':202612281625}
print(json.dumps(r,indent=2));(D/'rerun-stress_boundaries.json').write_text(json.dumps(r,indent=2))
