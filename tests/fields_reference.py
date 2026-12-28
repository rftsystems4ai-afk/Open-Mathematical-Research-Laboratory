from fractions import Fraction as F
from itertools import product
from math import pi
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

cases=[dict(n=n,divisor=d) for n,d in product(range(1,121),range(1,13))]
for s,(ds,q,r,pc) in run('structures',cases,'const v=M.integers(s);return [v.divisors,v.selected.q,v.selected.r,v.primes]'):
    n,d=s.values()
    assert (q,r)==divmod(n,d)
    assert ds==[i for i in range(1,n+1) if F(n,i).denominator==1]
    composites={j for i in range(2,n+1) for j in range(2*i,n+1,i)}
    assert pc==n-1-len(composites)
print(len(cases),'divisor and remainder cases',flush=True)

cases=[dict(family=f,subset=i) for f,i in product(range(64),range(8))]
def points(k):return frozenset(i for i in range(3) if k&(1<<i))
X=points(7)
families=[{points(0),X}|{points(i+1) for i in range(6) if f&(1<<i)} for f in range(64)]
spaces=[U for U in families if all((a|b) in U and (a&b) in U for a,b in product(U,repeat=2))]
assert len(spaces)==29
for s,v in run('structures',cases,'return M.topology(s)'):
    f,i=s.values()
    U=set.intersection(*(u for u in spaces if u>=families[f]))
    assert {points(row['i']) for row in v['rows'] if row['open']}==U
    assert v['connected']==(not any(X-a in U for a in U-{X,frozenset()}))
    assert (v['witness'] is None)==(U==families[f])
    if v['witness']:
        a,b,op,z=v['witness']
        assert {points(a),points(b)}<=families[f] and points(z) not in families[f]
        assert (points(a)|points(b) if op=='∪' else points(a)&points(b))==points(z)
    row=v['selected']
    inside=frozenset.union(*(a for a in U if a<=points(i)))
    closure=frozenset.intersection(*(X-a for a in U if X-a>=points(i)))
    assert (inside,closure,closure-inside)==tuple(points(row[k]) for k in ('inside','closure','boundary'))
print(len(cases),'topology settings compared to all 29 spaces',flush=True)

cases=[dict(a=a,b=b,c=c,goal=g,probe=.3) for a,b,c,g in product(range(-4,5),range(-8,9),range(-5,6),['min','max'])]
for s,(pts,flat,val,slope) in run('analysis',cases,'const v=M.optimum(s);return [v.winners.map(p=>[p.x.exact,p.y.exact]),v.constant,v.probe.y.exact,v.slope.exact]'):
    a,b,c,g,x=s.values()
    z=F(str(x))
    assert flat==(a==b==0) and F(val)==a*z*z+b*z+c and F(slope)==2*a*z+b
    if flat:
        assert all(F(y)==c for x,y in pts)
        continue
    # Integer substitution on a grid containing both endpoints and every possible stationary point.
    d=max(1,2*abs(a))
    vals={F(j,d):F(a*j*j+b*j*d+c*d*d,d*d) for j in range(-4*d,4*d+1)}
    best=(min if g=='min' else max)(vals.values())
    assert [(F(x),F(y)) for x,y in pts]==[(x,y) for x,y in vals.items() if y==best]
print(len(cases),'quadratic extrema',flush=True)

cases=[dict(curve=f,left=l,right=r,pairs=m,method='simpson') for f,l,r,m in product(['linear','cubic','quartic','absolute'],range(-3,4),range(-3,4),range(1,21))]
for s,(exact,values) in run('analysis',cases,'const v=M.quadrature(s);return [v.exact.exact,v.results.map(t=>[t.value.exact,t.error])]'):
    name,l,r,m,_=s.values()
    f={'linear':lambda x:2*x-1,'cubic':lambda x:x**3-x,'quartic':lambda x:x**4,'absolute':abs}[name]
    integral=F(quad(f,l,r,points=[0] if l*r<0 else None)[0]).limit_denominator(60)
    assert F(exact)==integral
    h=F(r-l,2*m)
    x=[l+h*i for i in range(2*m+1)]
    mid=sum(h*f(t+h/2) for t in x[:-1])
    trap=sum(h*(f(a)+f(b))/2 for a,b in zip(x,x[1:]))
    simp=(4*trap-sum(h*(f(x[i])+f(x[i+2])) for i in range(0,2*m,2)))/3
    for expected,(value,error) in zip((mid,trap,simp),values,strict=True):
        assert expected==F(value) and abs(expected-integral)==F(error)
print(len(cases)*3,'quadrature values including reversed and zero widths',flush=True)

cases=[dict(a=a,b=b,c=c,d=d,x=.7,y=-1.1,radius=r) for a,b,c,d,r in product(range(-3,4),range(-3,4),range(-3,4),range(-3,4),range(1,4))]
theta=np.arange(32)*2*pi/32
unit=np.array([np.cos(theta),np.sin(theta)])
for s,(xy,flux,circ) in run('planes',cases,'const v=M.field(s);return [v.selected,v.flux,v.circulation]'):
    a,b,c,d,x,y,r=s.values()
    mat=np.array([[a,b],[c,d]])
    values=mat@(r*unit)
    close([*xy,flux,circ],[*(mat@[x,y]),2*r*np.sum(values*unit)/32,2*r*np.sum(values*np.array([-unit[1],unit[0]]))/32])
print(len(cases),'fields checked by boundary integration',flush=True)

cases=[dict(map=f,x=i/10,y=j/10) for f,i,j in product(['inverse','square','rotate','conjugate'],range(-30,31),range(-30,31)) if (i or j or f!='inverse')]
for s,(image,derivative,r,theta) in run('planes',cases,'const v=M.complex(s);return [v.image,v.derivative,v.modulus,v.theta]'):
    name,x,y=s.values()
    z=complex(x,y)
    w,d={'inverse':lambda:(1/z,-1/(z*z)),'square':lambda:(z*z,2*z),'rotate':lambda:(1j*z,1j),'conjugate':lambda:(z.conjugate(),None)}[name]()
    close([complex(*image),r],[w,abs(z)])
    if d is None:assert derivative is None
    else:close(complex(*derivative),d)
    if z:close(theta,np.angle(z))
    else:assert theta is None
print(len(cases),'defined complex inputs',flush=True)

cases=[dict(a=a,b=b,angle=0) for a,b in product(range(1,5),repeat=2)]
for s,rows in run('planes',cases,'return M.curvature(s).rows'):
    a,b,_=s.values()
    for v in rows:
        t=v['i']*pi/180
        p=np.array([a*np.cos(t),b*np.sin(t)])
        u=np.array([-a*np.sin(t),b*np.cos(t)])
        acc=-p
        normal=acc-u*(acc@u)/(u@u)
        speed=np.linalg.norm(u)
        k=np.linalg.norm(normal)/speed**2
        N=normal/np.linalg.norm(normal)
        close([v['x'],v['y'],v['speed'],v['kappa'],v['radius'],*v['T'],*v['N'],*v['centre']],[*p,speed,k,1/k,*(u/speed),*N,*(p+N/k)])
print(len(cases)*361,'ellipse frames, curvature and centres',flush=True)

# Check the coordinates used by the two plots, independently of the selected readout.
cases=[dict(map=f,x=i,y=j) for f,i,j in product(['inverse','square','rotate','conjugate'],[-3,0,.1,2],[-2,0,.1,3]) if i or j or f!='inverse']
for s,rows in run('planes',cases,'return M.complex(s).rows'):
    angles,x,y,u,v=np.array(rows).T
    close(angles,np.arange(361))
    z=abs(complex(s['x'],s['y']))*np.exp(1j*np.deg2rad(angles))
    close(x+1j*y,z)
    w={'inverse':lambda:1/z,'square':lambda:z*z,'rotate':lambda:1j*z,'conjugate':lambda:z.conjugate()}[s['map']]()
    close(u+1j*v,w)
print(len(cases)*361,'complex circle pairs',flush=True)

cases=[dict(curve=name,left=l,right=r,pairs=m,method='mid') for name,l,r,m in product(['linear','quartic','cubic','absolute'],range(-3,4),range(-3,4),[1,7,20])]
for s,(trace,samples) in run('analysis',cases,'const v=M.quadrature(s);return [v.trace,v.samples.map(t=>[t.x,t.y])]'):
    name,l,r,m,_=s.values()
    for coords,axis in [(trace,np.linspace(min(l,r),max(l,r),361)),(samples,np.linspace(l,r,4*m+1))]:
        x,y=np.array(coords).T
        close(x,axis)
        close(y,{'linear':2*axis-1,'quartic':axis**4,'cubic':axis**3-axis,'absolute':abs(axis)}[name])
print(len(cases),'quadrature plot grids',flush=True)
