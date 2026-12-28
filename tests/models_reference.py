"""Independent Python, NumPy and SciPy references for the seven model pages."""
from fractions import Fraction as F
from itertools import product
from math import comb,pi
import json
import random
import subprocess
import numpy as np
from scipy import stats
from scipy.integrate import quad, solve_ivp
from scipy.linalg import expm
rng=random.Random(28122026)

def run(body,data=None):
    src="""
import {triangle} from './mathematical-engine/models/geometry.mjs';
import {ode,phase,orbit,bifurcation} from './mathematical-engine/models/dynamics.mjs';
import {fourier} from './mathematical-engine/models/fourier.mjs';
import {distribution,inference} from './mathematical-engine/models/statistics.mjs';
import {readFileSync} from 'node:fs';
const input=JSON.parse(readFileSync(0,'utf8'));
const send=x=>console.log(JSON.stringify(x));
"""
    proc=subprocess.run(['node','--input-type=module','-e',src+body],input=json.dumps(data),text=True,capture_output=True)
    if proc.returncode: raise RuntimeError(proc.stderr[:1200])
    return [json.loads(line) for line in proc.stdout.splitlines()]
def close(x,y,rtol=2e-11,atol=1e-12):
    np.testing.assert_allclose(x,y,rtol=rtol,atol=atol,equal_nan=False)

cases=[dict(zip(('ax','ay','bx','by','cx','cy'),(rng.randrange(11) for _ in range(6))),construction='height') for _ in range(1500)]
for s,r in zip(cases,run('for(const s of input)send(triangle(s))',cases),strict=True):
    pts=np.array([[s[k+'x'],s[k+'y']] for k in 'abc'],float)
    lengths=np.linalg.norm(np.roll(pts,1,axis=0)-np.roll(pts,-1,axis=0),axis=1)
    close(lengths,r['lengths'])
    a,b,c=lengths
    t=sum(lengths)/2
    close(r['area']**2,t*(t-a)*(t-b)*(t-c),atol=1e-10)
    if r['area']:
        close(r['angles'],np.degrees(np.arccos([(b*b+c*c-a*a)/(2*b*c),(a*a+c*c-b*b)/(2*a*c),(a*a+b*b-c*c)/(2*a*b)])),atol=1e-10)
        close(r['centroid'],pts.mean(axis=0))
        close(np.linalg.norm(pts[2]-r['foot']),2*r['area']/c)
        close((pts[2]-r['foot'])@(pts[0]-pts[1]),0)
    else:assert r['angles'] is None and r['height'] is None
print(len(cases),'triangles matched independent length, area and construction checks',flush=True)

cases=[dict(model=m,initial=y,rate=r,duration=6,steps=n) for m,y,r,n in product(
    ('decay','relax','growth','logistic'),(0,.1,1,5,9.9,10),(0,.1,.7,1),(6,37,120))]
for s,rows in zip(cases,run('for(const s of input)send(ode(s).rows)',cases),strict=True):
    def f(t,y):
        return s['rate']*{'growth':y,'decay':-y,'relax':5-y,'logistic':y-y**2/10}[s['model']]
    t=[row['t'] for row in rows]
    exact=solve_ivp(f,(0,6),[float(s['initial'])],t_eval=t,rtol=1e-12,atol=1e-14,method='DOP853')
    assert exact.success
    close([row['reference'] for row in rows],exact.y[0],rtol=3e-10,atol=1e-11)
    euler=rk=s['initial']
    h=6/s['steps']
    for row in rows:
        close([row['euler'],row['rk']],[euler,rk],atol=1e-11)
        euler+=h*f(None,euler)
        z1=h*f(None,rk)
        z2=h*f(None,rk+z1/2)
        z3=h*f(None,rk+z2/2)
        z4=h*f(None,rk+z3)
        rk+=(z1+2*z2+2*z3+z4)/6
print(len(cases),'initial-value cases checked against DOP853 and independent updates',flush=True)

cases=[dict(k=k,c=c/10,x=rng.randrange(-30,31)/10,v=rng.randrange(-30,31)/10,time=2.5)
       for k,c in product(range(1,5),range(61))]
cases += [dict(k=3,c=4,x=1,v=-3,time=10),dict(k=1,c=0,x=0,v=0,time=0)]
for s,rows in zip(cases,run('for(const s of input)send(phase(s).rows.filter((_,i)=>i%25===0))',cases),strict=True):
    matrix=np.array([[0,1],[-s['k'],-s['c']]])
    states=[expm(matrix*row['t'])@[s['x'],s['v']] for row in rows]
    close([[row['x'],row['v']] for row in rows],states)
    energy=[row['energy'] for row in rows]
    assert np.max(np.diff(energy))<1e-12
    if not s['c']:close(energy,energy[0])
print(len(cases)*21,'phase states checked by matrix exponentials',flush=True)

cases=[dict(wave=w,cycles=c,terms=n,amplitude=a,phase=p) for w,c,n,a,p in product(
    ('square','saw','triangle'),(1,3),(1,7,20),(0,.7,3),(0,37,360))]
for s,data in zip(cases,run('for(const s of input)send(fourier(s))',cases),strict=True):
    def target(theta):
        if s['wave']=='square':return s['amplitude']*np.sign(np.sin(theta))
        if s['wave']=='triangle':return s['amplitude']*2/pi*np.arcsin(np.sin(theta))
        return s['amplitude']*np.arctan2(np.sin(theta),np.cos(theta))/pi
    angle=np.arange(1441)*2*pi*s['cycles']/1440+np.deg2rad(s['phase'])
    out=np.zeros_like(angle)
    for n,b in data['harmonics']:
        coefficient=quad(lambda t:target(t)*np.sin(n*t),-pi,pi,points=[-pi/2,0,pi/2],limit=200)[0]/pi
        assert abs(b-coefficient)<1e-11
        out+=coefficient*np.sin(n*angle)
    close(out,[v['sum'] for v in data['rows']],atol=1e-10)
    goal=target(angle)
    if s['wave']=='triangle':
        goal=s['amplitude']*2/pi*np.arctan2(np.sin(angle),abs(np.cos(angle)))
    if s['wave']=='square':goal[np.abs(np.sin(angle))<1e-12]=0
    if s['wave']=='saw':goal[np.abs(np.cos(angle)+1)<1e-13]=0
    close(goal,[v['target'] for v in data['rows']],atol=1e-11)
    close(np.sqrt(np.mean((goal[:-1]-out[:-1])**2)),data['rms'],atol=1e-10)
print(len(cases),'Fourier settings matched quadrature and independent waveforms',flush=True)

cases=[dict(rate=r/100,seed=x/100,steps=200) for r,x in product(range(401),(0,1,20,50,99,100))]
for s,rows in zip(cases,run('for(const s of input)send(orbit(s).map(v=>v.x))',cases),strict=True):
    assert len(rows)==201 and min(rows)>=0 and max(rows)<=1
    x=F(str(s['seed']))
    for v in rows[:8]:
        assert abs(float(x)-v)<1e-11
        x=F(str(s['rate']))*x*(1-x)
branch=run('send(bifurcation())')[0]
assert len(branch)==401*48
for i in range(401):
    r=i/100
    x=.317
    for j in range(348):
        x=r*x*(1-x)
        if j>=300:assert branch[48*i+j-300]==[r,x]
print(len(cases),'orbit prefixes checked against rationals and',len(branch),'bifurcation values replayed in binary64',flush=True)

count=0
for family in ['normal','uniform','exponential','poisson']:
    cases=[dict(family=family,offset=m,scale=d,threshold=k/10) for m,d,k in product(range(-3,4),range(1,5),range(-60,121))]
    rows=run('for(const s of input){const r=distribution(s);send([r.lower,r.upper,r.height,r.mean,r.variance])}',cases)
    x=np.array([s['threshold'] for s in cases]);m=np.array([s['offset'] for s in cases]);d=np.array([s['scale'] for s in cases])
    dist={'normal':stats.norm(loc=m,scale=d),'uniform':stats.uniform(loc=m,scale=d),
          'exponential':stats.expon(loc=m,scale=d),'poisson':stats.poisson(d,loc=m)}[family]
    checks=[dist.cdf(x),dist.sf(x),dist.pmf(x) if family=='poisson' else dist.pdf(x),dist.mean(),dist.var()]
    close(np.array(rows).T,np.array(checks),rtol=5e-13,atol=0)
    count+=len(rows)
print(count,'distribution settings matched SciPy, including both tails with no absolute tolerance',flush=True)

cases=[dict(n=n,k=k,p=rng.randrange(101),alpha=rng.randrange(1,21)) for n in range(1,61) for k in range(n+1)]
cases+=[dict(n=1,k=1,p=5,alpha=10),dict(n=60,k=60,p=0,alpha=1),dict(n=60,k=0,p=100,alpha=20)]
rows=run('for(const s of input){const r=inference(s);send([r.pvalue.exact,r.reject,r.interval])}',cases)
for s,(pv,reject,(lo,hi)) in zip(cases,rows,strict=True):
    n,k,p,alpha=(s[t] for t in ['n','k','p','alpha'])
    mass=[comb(n,i)*p**i*(100-p)**(n-i) for i in range(n+1)]
    expected=min(F(1),F(2*min(sum(mass[:k+1]),sum(mass[k:])),100**n))
    assert expected==F(pv) and reject==(expected<F(alpha,100))
    lower=stats.beta.ppf(alpha/200,k,n-k+1) if k else 0
    upper=stats.beta.isf(alpha/200,k+1,n-k) if k<n else 1
    assert -2e-14<=lower-lo<=1.00001e-8 and -2e-14<=hi-upper<=1.00001e-8
print(len(cases),'binomial inferences matched exact tails and SciPy beta quantiles',flush=True)
