from fractions import Fraction as F
from itertools import product
from math import pi, isqrt
from numpy.polynomial import Legendre
from numpy.polynomial.legendre import leggauss
import json
import subprocess
import numpy as np
from scipy.integrate import quad

def run(name,cases,expr):
    src=f"""
import * as M from './mathematical-engine/models/{name}.mjs';
import {{readFileSync}} from 'node:fs';
for(const s of JSON.parse(readFileSync(0,'utf8'))){{
  const row=(()=>{{{expr}}})();
  console.log(JSON.stringify(row));
}}"""
    proc=subprocess.run(['node','--input-type=module','-e',src],input=json.dumps(cases),capture_output=True,text=True,check=True)
    return zip(cases,map(json.loads,proc.stdout.splitlines()),strict=True)

def close(a,b):
    np.testing.assert_allclose(a,b,atol=1e-12,rtol=2e-12,equal_nan=False)


R=np.array([[0,-1],[1,0]])
H=np.diag([1,-1])
I=np.eye(2,dtype=int)
D=[np.linalg.matrix_power(R,i%4)@(H if i>=4 else I) for i in range(8)]
cases=[dict(firstOp=a,secondOp=b) for a,b in product(range(8),repeat=2)]
for s,v in run('algebra',cases,'return M.symmetry(s)'):
    a,b=s.values()
    points=np.array([[1,1],[-1,1],[-1,-1],[1,-1]])
    A=D[b]@D[a]
    assert np.array_equal(A,D[v['result']])
    assert np.array_equal(D[a]@D[b],D[v['reverse']])
    assert np.array_equal(points[v['permutations'][v['result']]],points@A.T)
    assert np.array_equal(A@D[v['inverse']],I)
    assert v['order']==next(j for j in range(1,5) if np.array_equal(np.linalg.matrix_power(A,j),I))
print(len(cases),'square symmetry pairs checked against matrices',flush=True)

cases=[dict(modulus=n,left=i,right=j,operation=o) for n,i,j,o in product(range(2,13),range(12),range(12),['add','multiply'])]
for s,v in run('algebra',cases,'return M.residues(s)'):
    n,i,j,o=s.values()
    assert v['field']==all(n%d for d in range(2,isqrt(n)+1))
    assert v['value']==(i+j if o=='add' else i*j)%n
    assert v['a']==i%n and v['b']==j%n
    for k,row in enumerate(v['rows']):
        assert (row['negative']+k)%n==0
        assert (row['inverse']!=-1)==(sorted(row['products'])==list(range(n)))
        if row['inverse']!=-1:assert k*row['inverse']%n==1
        if row['partner']!=-1:assert k and row['partner'] and k*row['partner']%n==0
        assert (k in v['divisors'])==(k!=0 and row['inverse']==-1)
print(len(cases),'residue settings',flush=True)

cases=[dict(mesh=str(n),mode=k,ratio=r/10,steps=m) for n,k,r,m in product([8,16,32,64],range(1,8),range(1,6),range(101))]
for s,v in run('evolution',cases,'const v=M.heat(s);return [v.time,v.error,v.rows.map(q=>q.v),v.rows.map(q=>q.exact)]'):
    n,k,r,m=s.values()
    n=int(n)
    t=m*r/n**2
    wave=np.sin(k*pi*np.arange(n+1)/n)
    grid=wave*(1-4*r*np.sin(k*pi/(2*n))**2)**m
    ref=wave*np.exp(-k*k*pi*pi*t)
    close(v[:2],[t,max(abs(grid-ref))])
    close(v[2:],[grid,ref])
    assert v[2][0]==v[2][-1]==0
print(len(cases),'heat settings compared to the discrete sine eigenvalue and continuous solution',flush=True)

cases=[dict(a=a,b=b,x=x,y=y,rate=r/10,steps=12) for a,b,x,y,r in product(range(1,4),range(1,4),range(-3,4),range(-3,4),range(1,11))]
for s,(rows,all_starts,behaviour) in run('evolution',cases,"const v=M.descent(s);return [v.rows.map(p=>[p.X,p.Y,p.value].map(q=>q.join('/'))),v.all,v.behaviour]"):
    a,b,x,y,t,_=s.values()
    t=F(str(t))
    assert all_starts==(t*max(a,b)<2)
    x,y=F(x),F(y)
    history=[]
    for row in rows:
        gradx=((a+b)*x+(a-b)*y)/2
        grady=((a-b)*x+(a+b)*y)/2
        loss=(gradx*x+grady*y)/2
        assert list(map(F,row))==[x,y,loss]
        history.append(loss)
        x,y=x-t*gradx,y-t*grady
    if not history[0]:assert behaviour.startswith('Starts')
    elif not history[1]:assert behaviour.startswith('Reaches')
    elif behaviour.startswith('Converges'):assert all(u>v for u,v in zip(history,history[1:]))
    elif behaviour.startswith('Persistent'):assert history[-1]>0 and history[-1]<=history[0]
    else:assert behaviour=='Diverges' and history[-1]>history[-2]
print(len(cases)*13,'exact descent states checked with direct gradient updates',flush=True)

cases=[dict(frequency=p,other=q,amplitude=a,bin=(p+q)%32) for p,q,a in product(range(33),range(33),range(-2,3))]
for s,v in run('transforms',cases,'const v=M.transform(s);return [v.bins.map(b=>b.value),v.power,v.rows.map(r=>r.inverse),v.bins.map(b=>b.re),v.bins.map(b=>b.im)]'):
    p,q,a,k=s.values()
    x=np.arange(32)*2*pi/32
    y=np.cos(p*x)+a*np.cos(q*x)
    spec=np.fft.fft(y)/32
    close(v[0],spec)
    close(v[1],np.mean(y*y))
    close(v[2],y)
    close(np.array(v[3])+1j*np.array(v[4]),spec)
print(len(cases),'32-point transforms compared with NumPy FFT',flush=True)

cases=[dict(seed=j,batches=40) for j in range(1,101)]
for s,rows in run('evolution',cases,'return M.monte(s).rows.map(p=>[Number(p.u),Number(p.v),p.hits,p.estimate])'):
    M=2147483647
    hits=0
    assert len(rows)==4000
    for i,(u,v,count,estimate) in enumerate(rows,1):
        assert u==s['seed']*pow(16807,2*i-1,M)%M and v==s['seed']*pow(16807,2*i,M)%M
        hits+=v<=isqrt(M*M-u*u)
        assert count==hits and estimate==4*hits/i
print(len(cases)*4000,'seeded point pairs, integer hit tests and running estimates',flush=True)

cases=[dict(power=p,linear=a,constant=b,degree=d) for p,a,b,d in product(range(7),range(-2,3),range(-2,3),range(7))]
nodes,w=leggauss(10)
L=np.array([Legendre.basis(i)(nodes) for i in range(7)])
for s,v in run('transforms',cases,"const v=M.projection(s);return [v.terms.map(t=>t.weight.join('/')),[v.energy,v.retained,v.error].map(t=>t.join('/')),v.rows.filter((_,i)=>i%20===0)]"):
    p,a,b,d=s.values()
    y=nodes**p+a*nodes+b
    coeff=(L@(w*y))/(L**2@w)
    z=coeff[:d+1]@L[:d+1]
    close([float(F(c)) for c in v[0]],coeff)
    close([float(F(c)) for c in v[1]],[w@(y*y),w@(z*z),w@((y-z)**2)])
    assert F(v[1][0])==F(v[1][1])+F(v[1][2])
    t,f,g,e=np.array(v[2]).T
    close(f,t**p+a*t+b)
    close(g,Legendre(coeff[:d+1])(t))
    close(e,f-g)
print(len(cases),'Legendre projections checked with Gauss quadrature and basis evaluation',flush=True)
