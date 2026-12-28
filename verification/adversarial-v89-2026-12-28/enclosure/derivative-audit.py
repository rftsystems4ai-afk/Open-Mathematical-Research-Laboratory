import os
"""Independent exact derivative checks against SymPy symbolic differentiation."""
from fractions import Fraction as F
import sympy as sp
import pathlib,random,math,subprocess,json,collections
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2];SEED=901826;rng=random.Random(SEED)
x,y,p=sp.symbols('x y p',real=True); symbols={'x':x,'y':y,'p':p}; cases=[];refs=[]
def val(v):return sp.Rational(str(v))
def add(expr,bindings,ref=None,tag='symbolic',keys=None,must=True):
    keys=list(bindings) if keys is None else keys
    cases.append(dict(expr=expr,bindings=bindings,keys=keys));
    expected=None if ref is None else {key:str(sp.diff(ref,symbols[key]).subs({symbols[n]:val(v) for n,v in bindings.items() if n in symbols})) if key in symbols else '0' for key in keys}
    refs.append((tag,expected,must))
for i in range(260):
    # Repeated variables in quotient, product, negative integer powers and sums.
    a,b,c=[rng.choice([-3,-2,-1,0,1,2,3]) for _ in range(3)]; k=rng.choice([-4,-3,-2,-1,1,2,3,4]);m=rng.choice([1,2,3,4]);
    n=(x+p*y+a);d=(x*x+y*y+p*p+1);s=(x-y+b);expr=f'((x+p*y+({a}))^({k})/(x^2+y^2+p^2+1))+(x-y+({b}))^{m}+({c})*x*p*x';ref=n**k/d+s**m+c*x*p*x
    bindings={name:rng.randrange(-25,26)/10 for name in symbols}
    if k<0 and n.subs({symbols[t]:val(v) for t,v in bindings.items()})==0:add(expr,bindings,None,'pole',must=False)
    else:add(expr,bindings,ref,'quotient-product',keys=['p','x','y','unused','x'])
for i in range(130):
    # Arbitrarily narrow feature: central slope can be sign-flipped by a coarser secant.
    k=rng.randrange(4,151);a=10.**(-k);astr=str(a);expr=f'x*(x^2-({astr}))+p*x^2';ref=x*(x*x-val(a))+p*x*x;add(expr,{'x':0,'p':rng.uniform(-2,2)},ref,'narrow-feature',keys=['x','p','y'])
for i in range(110):
    # Extreme scales with finite function values and derivative, avoiding finite differences.
    k=rng.randrange(-90,91);a=10.**k; l=rng.choice([-1,1]);expr='x/(p^2+1)+x*p-x*p';ref=x/(p*p+1);add(expr,{'x':l*a,'p':rng.choice([.01,-.01,100,-100])},ref,'scale-cancellation',keys=['x','p'])
for i in range(100):
    # Absolute-value sign change with repeated parameter dependencies; exact cusp deliberately avoided.
    a=rng.randrange(-99,100)/7; b=rng.randrange(-30,31)/9; c=rng.randrange(-9,10);expr=f'abs(x*p-({c}))/(x^2+1)+abs(p+x)*p';ref=sp.Abs(x*p-c)/(x*x+1)+sp.Abs(p+x)*p
    if val(a)*val(b)==c or val(a)+val(b)==0:add(expr,{'x':a,'p':b},None,'abs-zero',must=False)
    else:add(expr,{'x':a,'p':b},ref,'abs-away',keys=['x','p'])
for i in range(100):
    k=rng.choice([-4,-3,-2,-1,0,1,2,3,4]);v=rng.choice([-2,-1,0,1,2]);expr=f'x^({k})';
    if v==0 and k<=0:add(expr,{'x':v},None,'invalid-power',must=False)
    else:add(expr,{'x':v},x**k,'integer-power',keys=['x','p'])
for expr,bindings in [('abs(x)',{'x':0}),('abs(x^2)',{'x':0}),('abs(x)*abs(x)',{'x':0}),('0*abs(x)',{'x':0}),('0/(x-x)',{'x':1}),('1/(x-p)',{'x':1,'p':1}),('x^0',{'x':0}),('sqrt(4)+x',{'x':1}),('x^(cos(0))',{'x':1}),('pi/pi*x',{'x':1}),('sin(x)',{'x':1}),('x^p',{'x':1,'p':2}),('x^0.5',{'x':1}),('abs(x-p)',{'x':0,'p':0}),('x+p',{'x':1}),('x',{'x':'1.0'}),('x',{'x':None})]:add(expr,bindings,None,'unsupported-nonsmooth-domain',must=False)
# Exact derivative of a constant with unrelated coordinates.
for s in ['0','1','1/3','abs(-2)','(2+3)^(-2)']:add(s,{},sp.sympify(s.replace('^','**')), 'constant',keys=['x','y','unused'])
# Empty request should not certify a singular point: no derivative evaluated.
add('1/x',{'x':0},None,'empty-key-domain',keys=[],must=False)

adapter='''import fs from 'node:fs';import {compile} from './mathematical-engine/parser/expression.mjs';let req=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(req.map(r=>{try{let s=compile(r.expr).exactPartials(r.bindings,r.keys); if(s.ok)s.partials=Object.fromEntries(Object.entries(s.partials).map(([k,v])=>[k,v.map(String).join('/') ]));return s;}catch(e){return {ok:false,reason:e.message}}})));'''
counts=collections.Counter();groups=collections.defaultdict(collections.Counter);failures=[]
for j in range(0,len(cases),80):
    out=json.loads(subprocess.check_output(['node','--input-type=module','-e',adapter],cwd=ROOT,text=True,input=json.dumps(cases[j:j+80])))
    for i,r in enumerate(out,j):
        tag,expected,must=refs[i];counts['cases']+=1;groups[tag]['cases']+=1
        if not r['ok']:
            counts['withheld']+=1;groups[tag]['withheld']+=1
            if must:failures.append({'case':cases[i],'tag':tag,'reason':'unexpected withholding','actual':r,'expected':expected})
            continue
        counts['numeric_derivative_results']+=1;groups[tag]['numeric_derivative_results']+=1
        if expected is None:failures.append({'case':cases[i],'tag':tag,'reason':'point/derivative status should be withheld','actual':r});continue
        for key,v in expected.items():
            counts['exact_partials_checked']+=1
            if key not in r['partials'] or F(v)!=F(r['partials'][key]):failures.append({'case':cases[i],'tag':tag,'reason':'exact derivative mismatch','actual':r,'expected':expected})
report=dict(seed=SEED,sympy=sp.__version__,counts=counts,groups=groups,failures=failures,notes='SymPy exact symbolic derivatives at rational decimal interpretations; no numeric tolerance. Conservative abs-zero and unsupported/domain withholds counted separately. Repeated coordinate names and unrelated coordinates tested. Empty derivative coordinate set needs explicit semantics.')
(HERE/'rerun-derivative-audit-results.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2));raise SystemExit(bool(failures))
