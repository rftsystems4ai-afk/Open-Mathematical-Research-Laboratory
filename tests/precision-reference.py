#!/usr/bin/env python3
"""Public synthetic reference: mpmath direct values and differentiation.
No lab interval or derivative calculation is reused by the reference."""
import json, subprocess, pathlib, random, mpmath as mp
mp.mp.dps=270
r=random.Random(429256)
root=pathlib.Path(__file__).resolve().parents[1]
tests=[]; checks=[]; classes={}
def D(x): return mp.mpf(str(x))
def add(label,expr,kind,bindings,f,bits=320):
    bindings={k:v for k,v in bindings.items() if k in expr}
    tests.append(dict(expression=expr,kind=kind,bindings=bindings,bits=bits,**({'keys':list('xyz')} if kind=='partials' else {})))
    checks.append((label,f))
def ref(x,y,z,which):
    if which==0:return mp.exp(x-y)/(1+z*z)
    if which==1:return (mp.exp(x)-1)-y
    if which==2:return (x-y)**4+mp.exp(x*y)-z
    if which==3:return (1+mp.exp(x))/(2+(y-z)**2)
    if which==4:return (x*x+1)**-3*(y-z)+mp.exp(z)
    if which==5:return -(x-y)**3/(1+mp.exp(z))
    if which==6:return mp.exp(-x*x)+y**4-z*z
    if which==7:return mp.exp(x+z)-mp.exp(y+z)+(x-y)
    raise AssertionError()
expressions=['exp(x-y)/(1+z^2)','(exp(x)-1)-y','(x-y)^4+exp(x*y)-z','(1+exp(x))/(2+(y-z)^2)','(x^2+1)^-3*(y-z)+exp(z)','-(x-y)^3/(1+exp(z))','exp(-x^2)+y^4-z^2','exp(x+z)-exp(y+z)+(x-y)']
for i in range(200):
    w=i%8; expr=expressions[w]; f=lambda x,y,z,w=w:ref(x,y,z,w)
    v=[f'{r.uniform(-2,2):.12f}' for _ in range(3)]
    if i%9==0:v[1]=v[0]
    add('point',expr,'point',dict(zip('xyz',v)),lambda v=v,f=f:[f(*map(D,v))])
    add('partials',expr,'partials',dict(zip('xyz',v)),lambda v=v,f=f:[f(*map(D,v)),*[mp.diff(lambda q,j=j:f(*[q if k==j else D(v[k]) for k in range(3)]),D(v[j])) for j in range(3)]])
for i in range(160):
    w=i%8; f=lambda x,y,z,w=w:ref(x,y,z,w); v=[[f'{r.uniform(-2,2):.12f}',f'{r.uniform(-2,2):.12f}'] for _ in range(3)]
    if i%8==0:v[1]=v[0][:]
    b=[sorted(q,key=D) for q in v]
    samples=[[D(x[0])+(D(x[1])-D(x[0]))*mp.mpf(j)/16 for x in v] for j in range(17)]
    # Sample all corners and sixteen pseudorandom box interior points.
    corners=[[D(b[k][(j>>k)&1]) for k in range(3)] for j in range(8)]
    samples2=corners+[[D(x[0])+(D(x[1])-D(x[0]))*D(r.random()) for x in b] for _ in range(16)]
    add('box',expressions[w],'box',dict(zip('xyz',b)),lambda ss=samples2,f=f:[f(*q) for q in ss],bits=192)
    add('line',expressions[w],'line',dict(zip('xyz',v)),lambda ss=samples,f=f:[f(*q) for q in ss],bits=96)
for n in [-50,-35,-20,-12,-8,-4,0,4,8,12,20,35,50]:
    for sign in [-1,1]:
        x=f'{sign}e{n}' if n<=0 else str(sign*min(n,64))
        add('exp-cancellation','exp(x)-1','point',{'x':x},lambda x=x:[mp.expm1(D(x))],bits=512)
for s in ['-64','-63.9999999999999999999999','-1','-0.125','0','0.125','1','63.99999999999999','64']:
    add('exp-endpoints','exp(x)','point',{'x':s},lambda s=s:[mp.exp(D(s))],bits=512)
out=json.loads(subprocess.check_output(['node','tests/precision-reference.mjs'],input=json.dumps(tests).encode(),cwd=root))
assert len(out)==len(tests)
fail=[]; count=0; rounded=0; maxwidth=mp.mpf(0)
def contained(a,v,i,label):
    global count,rounded,maxwidth
    lo=mp.mpf(a['lowerNumerator'])/mp.mpf(a['denominator']); hi=mp.mpf(a['upperNumerator'])/mp.mpf(a['denominator'])
    count+=1;classes[label]=classes.get(label,0)+1
    if not lo<=v<=hi:fail.append({'i':i,'label':label,'lo':str(lo),'hi':str(hi),'v':str(v)})
    if a['rounded'] is not None:
        rounded+=1
        if float(v)!=a['rounded']:fail.append({'i':i,'label':label,'rounded':a['rounded'],'expected':float(v)})
    if label in ['point','partials','exp-cancellation','exp-endpoints']:maxwidth=max(maxwidth,(hi-lo)/max(1,abs(v)))
for i,((label,fn),o) in enumerate(zip(checks,out)):
    if not o['ok']:fail.append({'i':i,'label':label,'error':o.get('reason')});continue
    vals=fn();q=o['result']
    if label=='partials':
        for a,v in zip([q['value'],*[q['partials'][k] for k in 'xyz']],vals):contained(a,v,i,label)
    else:
        for v in vals:contained(q,v,i,label)
report=dict(cases=len(tests),checks=count,by_kind=classes,rounded_values_checked=rounded,max_relative_point_enclosure_width=str(maxwidth),failures=fail,reference='mpmath 270 decimal digits; independently expressed formulas, derivatives and finite sampled box/line points; not a proof by sampling.')
print(json.dumps(report,indent=2))
raise SystemExit(bool(fail))
