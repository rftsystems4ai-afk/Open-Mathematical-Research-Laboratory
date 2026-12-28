#!/usr/bin/env python3
"""Additional adversarial checks for OMRL core pure mathematics and statistics.
All fixtures synthetic. Exact/independent Python, SciPy and Decimal reference.
Run: python core-sweep.py [path-to-OMRL-source].
"""
import itertools, json, math, pathlib, random, subprocess, sys, platform
from decimal import Decimal, localcontext
from fractions import Fraction as F
from collections import Counter
import numpy as np
from scipy import special, stats
src=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parents[3]).resolve()
rng=random.Random(202612281624)
counts=Counter();fails=[];maxdiff={}
def check(label,ok,s,actual=None,expected=None):
    counts[label]+=1
    if not ok:fails.append(dict(check=label,input=s,actual=actual,expected=expected))
def near(label,a,b,s,atol=2e-12,rtol=2e-12):
    d=abs(a-b);maxdiff[label]=max(maxdiff.get(label,0),float(d))
    check(label,math.isfinite(a) and math.isfinite(b) and d<=atol+rtol*abs(b),s,a,b)
def run(module,expression,cases):
    js=f"""import * as M from './mathematical-engine/{module}.mjs';import fs from 'node:fs';
    for(const s of JSON.parse(fs.readFileSync(0,'utf8'))){{try{{const result=(()=>{{{expression}}})();console.log(JSON.stringify({{result}},(_,v)=>typeof v==='bigint'?v.toString():v))}}catch(e){{console.log(JSON.stringify({{error:e.message}}))}}}}"""
    p=subprocess.run(['node','--input-type=module','-e',js],cwd=src,input=json.dumps(cases),text=True,capture_output=True,check=True)
    records=[json.loads(l) for l in p.stdout.splitlines()]
    assert len(records)==len(cases)
    return zip(cases,records)
def result(s,r,label):
    check(label+' accepted',not 'error' in r,s,r.get('error'))
    return r.get('result')
# Quadratic near degree boundaries, discriminants, small/large roots, exact degeneracies.
triples=list(itertools.product([-50,-1,0,1,50],repeat=3))+[tuple(rng.randint(-50,50) for _ in range(3)) for _ in range(3200)]
cases=[dict(a=A/10,b=B/10,c=C/10) for A,B,C in triples]
for (s,r),(A,B,C) in zip(run('polynomial/quadratic','return M.solve(s.a,s.b,s.c)',cases),triples):
    g=result(s,r,'quadratic')
    if not g:continue
    D=B*B-4*A*C
    with localcontext() as ct:
        ct.prec=60
        if not A:expected='linear' if B else 'empty' if C else 'all';roots=[float(-F(C,B))] if B else []
        elif D<0:expected='empty';roots=[]
        elif D==0:expected='double';roots=[float(-F(B,2*A))]
        else:expected='pair';d=Decimal(D).sqrt();roots=sorted([float((-Decimal(B)+d)/(2*A)),float((-Decimal(B)-d)/(2*A))])
    check('quadratic root classification',g['kind']==expected and len(g['roots'])==len(roots),s,g,expected)
    for x,y in zip(g['roots'],roots):near('quadratic root values',x,y,s)
    if A:
        near('quadratic discriminant',g['discriminant'],D/100,s)
        near('quadratic vertex x',g['vertex'][0],-B/(2*A),s)
        near('quadratic vertex y',g['vertex'][1],-D/(40*A),s)
# Rational bisection cubic factored construction, independent Fraction sign checks.
cases=[];actual_roots=[]
for _ in range(520):
    r=F(rng.randint(-4000,4000),1000);k=rng.randint(1,9);steps=rng.choice([0,1,5,20,40,60])
    # polynomial (x-r)(x²+k); one unique real root. All coefficients have <=3 decimals.
    lo=math.floor(r)-rng.randint(0,3);hi=math.ceil(r)+rng.randint(0,3)
    if lo==hi:hi+=1
    if rng.random()<.12:lo=float(r)
    if rng.random()<.12:hi=float(r) if lo<float(r) else float(r)+1
    if not hi>lo:hi=lo+1
    coeffs=[1,-r,k,-r*k]
    cases.append(dict(coefficients=','.join(str(float(v)) for v in coeffs),lo=format(lo,'.3f'),hi=format(hi,'.3f'),steps=steps));actual_roots.append(r)
for (s,g),root in zip(run('polynomial/bisection','const q=M.bisect(s);return {rows:q.rows,last:q.last,values:[q.values[0],q.values[80],q.values[160]]}',cases),actual_roots):
    a=result(s,g,'bisection')
    if not a:continue
    pol=lambda x:(x-root)*(x*x+F(s['coefficients'].split(',')[2]))
    sign=lambda x:(x>0)-(x<0)
    for row in a['rows']:
        l,u,m=map(F,(row['lo'],row['hi'],row['mid']))
        check('bisection rational signs',row['l']==sign(pol(l)) and row['h']==sign(pol(u)) and row['sign']==sign(pol(m)),s,row)
        check('bisection midpoint',m==(l+u)/2,s,row)
        if row['kind']!='unresolved':
            e=F(row['estimate']);err=F(row['error'])
            check('bisection certified bracket',l<=root<=u and abs(e-root)<=err and err==(0 if row['kind']=='exact' else (u-l)/2),s,row,str(root))
    for x,v in zip([F(s['lo']),(F(s['lo'])+F(s['hi']))/2,F(s['hi'])],a['values']):near('bisection plotted values',v,float(pol(x)),s)
# Additional unresolved polynomial brackets; endpoint zero records and unsupported data.
bad=[dict(coefficients='1,0,1',lo='-1',hi='1',steps=60),dict(coefficients='1,-2,1',lo='0',hi='2',steps=60),dict(coefficients='1,-2,1',lo='0',hi='1',steps=60),dict(coefficients='1,-4,4',lo='0',hi='3',steps=60)]
for s,r in run('polynomial/bisection','return M.bisect(s).last',bad):
    g=result(s,r,'bisection same-sign')
    if g:check('bisection same-sign semantics',g['kind']==('exact' if s['coefficients']=='1,-2,1' else 'unresolved'),s,g)
invalid=[dict(coefficients='0,0',lo='0',hi='1',steps=0),dict(coefficients='1,1',lo='1',hi='1',steps=4),dict(coefficients='1,1e-2',lo='0',hi='1',steps=4),dict(coefficients='1,-1',lo='0',hi='1',steps=61)]
for s,g in run('polynomial/bisection','return M.bisect(s).last',invalid):check('bisection invalid rejected','error' in g,s,g)
# Euclidean triangle geometry including deliberate degenerate constructions.
points=[tuple(rng.randint(0,10) for _ in range(6)) for _ in range(2000)]
points.extend((a,b,c,d,a,b) for a,b,c,d in itertools.product((0,5,10),repeat=4))
points.extend((a,b,(a+c)//2,(b+d)//2,c,d) for a,b,c,d in itertools.product((0,4,10),repeat=4))
cases=[dict(zip(('ax','ay','bx','by','cx','cy'),p),construction=rng.choice(['height','sides','medians'])) for p in points]
for s,r in run('models/geometry','return M.triangle(s)',cases):
    g=result(s,r,'triangle')
    if not g:continue
    A=np.array([s['ax'],s['ay']]);B=np.array([s['bx'],s['by']]);C=np.array([s['cx'],s['cy']]);x=B-A;y=C-A
    det=int(x[0]*y[1]-x[1]*y[0]);near('triangle area',g['area'],abs(det)/2,s)
    if det:
        sides=sorted(int(q@q) for q in [B-C,C-A,A-B]);t='Right' if sides[0]+sides[1]==sides[2] else 'Acute' if sides[0]+sides[1]>sides[2] else 'Obtuse'
        t+=' isosceles' if len(set(sides))<3 else ' scalene';t+=' triangle'
        check('triangle exact type',g['type']==t,s,g['type'],t)
        near('triangle angle sum',sum(g['angles']),180,s)
        near('triangle altitude',g['height'],abs(det)/np.linalg.norm(x),s)
        near('triangle foot orthogonality',float((C-np.array(g['foot']))@x),0,s,atol=1e-11)
        near('triangle foot on base',float((np.array(g['foot'])-A)[0]*x[1]-(np.array(g['foot'])-A)[1]*x[0]),0,s,atol=1e-11)
        for a,b in zip(g['centroid'],(A+B+C)/3):near('triangle centroid',a,float(b),s)
    else:
        check('triangle degenerate withholding',g['angles'] is None and g['centroid'] is None and g['height'] is None,s,g)
# D4 group independent coordinates using rotate/reflect matrices, exhaustive.
corners=[(1,1),(-1,1),(-1,-1),(1,-1)]
def op(i,v):
    x,y=v
    if i>=4:y=-y
    for _ in range(i%4):x,y=-y,x
    return x,y
cases=[dict(firstOp=a,secondOp=b) for a,b in itertools.product(range(8),repeat=2)]
for s,r in run('models/algebra','return M.symmetry(s)',cases):
    g=result(s,r,'square symmetry')
    if not g:continue
    target=[op(s['secondOp'],op(s['firstOp'],v)) for v in corners]
    check('D4 composition',[op(g['result'],v) for v in corners]==target,s,g['result'])
    check('D4 inverse',all(op(g['inverse'],op(g['result'],v))==v for v in corners),s,g['inverse'])
# Gaussian tails around z=2 switch and throughout wide supported domain. Use ndtr(-z) relative error.
zs=[0.,1e-14,.025,.5,1.9999999999999998,2.,2.0000000000000004,29.99999999999,30.]+[rng.uniform(0,30) for _ in range(1024)]
for s,r in run('models/statistics','return M.normalTail(s.z)',[dict(z=z) for z in zs]):
    g=result(s,r,'normal tail')
    if g is not None:
        expected=float(special.ndtr(-s['z']));near('Gaussian tail relative',g,expected,s,atol=0,rtol=4e-12)
# Four distribution families: decide cdf/sf independently across shifted bounds.
cases=[dict(family=f,offset=rng.randint(-3,3),scale=rng.randint(1,4),threshold=rng.randint(-60,120)/10) for f in ['normal','uniform','exponential','poisson'] for _ in range(320)]
for s,r in run('models/statistics','const v=M.distribution(s);return {lower:v.lower,upper:v.upper,height:v.height,mean:v.mean,variance:v.variance}',cases):
    g=result(s,r,'distribution')
    if not g:continue
    f,m,d,x=s['family'],s['offset'],s['scale'],s['threshold']
    dist={'normal':stats.norm(loc=m,scale=d),'uniform':stats.uniform(loc=m,scale=d),'exponential':stats.expon(loc=m,scale=d),'poisson':stats.poisson(mu=d,loc=m)}[f]
    for key,expected in [('lower',dist.cdf(x)),('upper',dist.sf(x)),('height',dist.pmf(x) if f=='poisson' else dist.pdf(x)),('mean',dist.mean()),('variance',dist.var())]:
        near('distribution '+key,g[key],float(expected),s,atol=5e-13,rtol=5e-12)
# Exact equal-tail p-values with independent integer arithmetic and outward-rounded beta CI.
cases=[dict(n=rng.randint(1,60),p=rng.randint(0,100),alpha=rng.randint(1,20)) for _ in range(220)]
for s in cases:s['k']=rng.randint(0,s['n'])
cases.extend(dict(n=n,p=p,alpha=a,k=k) for n in (1,60) for p in (0,50,100) for a in (1,20) for k in (0,n))
for s,r in run('models/statistics','const q=M.inference(s);return {interval:q.interval,pvalue:q.pvalue,reject:q.reject,lower:q.lower,upper:q.upper}',cases):
    g=result(s,r,'exact inference')
    if not g:continue
    n,k,p,alpha=s['n'],s['k'],s['p'],s['alpha']
    mass=[F(math.comb(n,j)*p**j*(100-p)**(n-j),100**n) for j in range(n+1)]
    lower=sum(mass[:k+1]);upper=sum(mass[k:]);pv=min(F(1),2*min(lower,upper))
    for name,v in [('lower',lower),('upper',upper),('pvalue',pv)]:
        got=F(int(g[name]['num']),int(g[name]['den']));check('exact inference '+name,got==v,s,str(got),str(v))
    check('exact inference decision',g['reject']==(pv<F(alpha,100)),s,g['reject'])
    lo=0 if k==0 else float(stats.beta.ppf(alpha/200,k,n-k+1));hi=1 if k==n else float(stats.beta.ppf(1-alpha/200,k+1,n-k))
    check('Clopper-Pearson outward endpoints',g['interval'][0]<=lo+1e-13 and g['interval'][1]>=hi-1e-13 and lo-g['interval'][0]<=1.0001e-8 and g['interval'][1]-hi<=1.0001e-8,s,g['interval'],[lo,hi])
report=dict(seed=202612281624,source=str(src.name),python=platform.python_version(),numpy=np.__version__,scipy=__import__('scipy').__version__,checks=dict(counts),total_checks=sum(counts.values()),failure_count=len(fails),failures=fails,maximum_absolute_differences=maxdiff,limits='Selected synthetic parameters and supported grids; no universal correctness guarantee.')
pathlib.Path(__file__).with_name('rerun-core-sweep-results.json').write_text(json.dumps(report,indent=2,default=lambda x:x.item() if isinstance(x,np.generic) else str(x))+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='failures'},indent=2));print('first failures',fails[:5])
