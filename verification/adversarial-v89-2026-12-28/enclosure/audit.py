import os
"""Independent Fraction property audit of v89 exact rational enclosure.
Does not use production interval arithmetic to calculate the reference.
"""
from fractions import Fraction as F
from decimal import Decimal, localcontext
import random, math, json, subprocess, itertools, collections, pathlib, platform
HERE=pathlib.Path(__file__).resolve().parent
ROOT=pathlib.Path(os.environ.get('OMRL_BASELINE',HERE.parents[2])).resolve()
seed=892812; rng=random.Random(seed); cases=[]; refs=[]

def add(expr,bindings,expected=None,tag='exact',points=None,must_return=True):
    cases.append({'expression':expr,'bindings':bindings}); refs.append((tag,expected,points,must_return))

def rand_decimal(lo=-30,hi=30):
    return ('-' if rng.randrange(2) else '')+str(rng.randrange(1,10**18))+'e'+str(rng.randint(lo,hi)-18)

def decimal_of(f):
    with localcontext() as ctx:
        ctx.prec=2200; v=Decimal(f.numerator)/Decimal(f.denominator); return str(v)

def mkbox(a,b):
    a,b=sorted([F(a),F(b)]); return [decimal_of(a),decimal_of(b)]

def exact_sign(lo,hi):return 'strictly-positive' if lo>0 else 'strictly-negative' if hi<0 else 'zero' if lo==hi==0 else 'nonnegative' if lo==0 else 'nonpositive' if hi==0 else 'undetermined'

# Directed binary64 conversions: random exact decimal intervals, exponent extremes,
# decimal perturbations of half-way points (not copied from source arithmetic).
for i in range(625):
    ex=rng.randint(-323,307); a=rand_decimal(ex,ex); b=rand_decimal(ex,ex); bb=mkbox(a,b)
    add('x',{'x':bb},tuple(map(F,bb)),'float-extreme',must_return=False)
for i in range(225):
    exponent=rng.randint(-250,250); n=rng.randrange(10**15,10**16); d=f'{n}e{exponent-15}'; v=float(d)
    if not math.isfinite(v) or v==0:continue
    left=F.from_float(v); right=F.from_float(math.nextafter(v,math.inf)); midpoint=(left+right)/2
    # Exact terminating decimal lengths grow for small values; cap at API input limit.
    for val in [midpoint,(2*left+right)/3,(left+2*right)/3]:
        # For thirds, use a 90-digit decimal, then use that exact submitted value.
        with localcontext() as ctx:
            ctx.prec=90; s=str(Decimal(val.numerator)/Decimal(val.denominator))
        add('x',{'x':[s,s]},(F(s),F(s)),'float-midpoint')
# Composition of independent monotone terms; exact global extrema from corners.
for i in range(420):
    bb=mkbox(rand_decimal(-2,2),rand_decimal(-2,2)); cc=mkbox(rand_decimal(-2,2),rand_decimal(-2,2)); a,b=map(F,bb); c,d=map(F,cc)
    if c<=0<=d:cc=['0.125','3.8'];c,d=map(F,cc)
    k=rng.choice([1,2,3,4,5]); n=rng.choice([-4,-3,-2,-1,1,2,3,4]); shift=F(rng.randint(-99,99),100)
    # Split expression to avoid dependency: abs(x)^k and reciprocal powers y.
    expr=f'abs(x)^{k}+y^({n})+({decimal_of(shift)})'; xvals=[abs(a)**k,abs(b)**k];
    if a<=0<=b:xvals.append(F(0))
    yvals=[c**n,d**n]; expected=(min(xvals)+min(yvals)+shift,max(xvals)+max(yvals)+shift)
    add(expr,{'x':bb,'y':cc},expected,'independent-composition')
# Severe cancellations and dependency widening, exact point references.
for i in range(270):
    a=rand_decimal(-90,-20); b=rand_decimal(-90,-20); bb=mkbox(a,b); lo,hi=map(F,bb); large=f'1e{rng.randrange(20,250)}'
    expression=f'((x+{large})-{large})';add(expression,{'x':bb},(lo,hi),'cancellation')
    expression=f'((x+{large})-({large}+x))';add(expression,{'x':bb},(lo-hi,hi-lo),'dependency-widening')
# Exact degenerate boxes with generic rational arithmetic, signs and nested powers.
for i in range(330):
    a=F(rand_decimal(-6,6)); b=F(rand_decimal(-6,6)); c=F(rand_decimal(-6,6));
    if not b or not c:continue
    k=rng.choice([-3,-2,-1,1,2,3]); formula='((x*y-z)/(y^2+1))'; value=((a*b-c)/(b*b+1));
    if not value and k<0:continue
    expr=f'({formula})^({k})'; p=value**k
    add(expr,{'x':[decimal_of(a)]*2,'y':[decimal_of(b)]*2,'z':[decimal_of(c)]*2},(p,p),'degenerate-composition')
# Direct exact sampled-point containment for correlated variable expressions.
for i in range(240):
    a,b=map(F,mkbox(rand_decimal(-2,2),rand_decimal(-2,2))); c,d=map(F,mkbox(rand_decimal(-2,2),rand_decimal(-2,2)))
    expr='((x-y)^2+abs(x*y))/(y^2+1)'; vals=[((x-y)**2+abs(x*y))/(y*y+1) for x,y in itertools.product([a+(b-a)*F(k,8) for k in range(9)],[c+(d-c)*F(k,8) for k in range(9)])];
    add(expr,{'x':[decimal_of(a),decimal_of(b)],'y':[decimal_of(c),decimal_of(d)]},None,'sample-containment',points=vals)
# Singularities deliberately placed inside boxes, independent exact construction.
for i in range(240):
    c=F(rng.randrange(-1000,1001),100); l=c-F(rng.randrange(0,30),100); h=c+F(rng.randrange(0,30),100); s=decimal_of(c); box={'x':[decimal_of(l),decimal_of(h)]}
    expr=rng.choice([f'1/(x-({s}))',f'(x-({s}))^(-2)',f'(x-({s}))^0',f'0/(x-({s}))',f'(x-({s}))/(x-({s}))',f'1/(abs(x-({s})))']);add(expr,box,None,'known-singularity',must_return=False)
for i in range(80):
    # dependency overestimates, true function has no pole; intentionally classify safe withholding as not numeric.
    a,b=sorted([rng.randint(-10,0),rng.randint(1,10)]); add('1/(x-x+1)',{'x':[a,b]},None,'expected-dependency-withhold',must_return=False)
# unsupported syntax even if folded to rational, and malformed binding tests.
for expr in ['sqrt(4)','sin(pi)','cos(0)','pi/pi','exp(0)','log(1)','x^sqrt(4)','x^(sin(pi)+1)','abs(cos(0))','x^(1/2)','x^y','NaN','Infinity','x**2','x//2','x%2','x;','x+','(',')','x^','0^0','0^(-1)','0/0','sin(x)','pow(x,2)','x[0]','1,2','1e','1e3000','x^2001','abs()','sin((1)']:
    n=[k for k in ['x','y'] if k in expr and not (k=='x' and 'exp' in expr)];add(expr,{k:[1,2] for k in n},None,'unsupported/malformed',must_return=False)
for b in [{},None,[],{'x':[2,1]},{'x':[0]},{'x':[0,1,2]},{'x':['1/3','2/3']},{'x':[True,1]},{'x':[{},2]},{'x':[1,2],'junk':[0,1]},{'x':['1e-999','2e-999']},{'x':['1e999','2e999']},{'x':['0.10000000000000001','0.1']},{'x':[' 1','2']},{'x':['1_000','2_000']},{'x':[None,1]}]:add('x',b,None,'bad-bindings',must_return=False)

adapter='''import fs from 'node:fs';import {encloseRationalBox} from './mathematical-engine/models/rational-enclosure.mjs';const inputs=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(inputs.map(encloseRationalBox)));'''
counts=collections.Counter(); groups=collections.defaultdict(collections.Counter);failures=[]; withheld=[]
def check(cond,what,i,actual=None,expect=None):
    counts['assertions']+=1
    if cond:counts['passed_assertions']+=1
    else:failures.append({'index':i,'tag':refs[i][0],'check':what,'input':cases[i],'actual':actual,'expected':expect})
for j in range(0,len(cases),100):
    results=json.loads(subprocess.check_output(['node','--input-type=module','-e',adapter],cwd=ROOT,text=True,input=json.dumps(cases[j:j+100])))
    for i,r in enumerate(results,j):
        tag,expected,points,must=refs[i];groups[tag]['cases']+=1;counts['cases']+=1
        if not r['ok']:
            counts['withheld']+=1;groups[tag]['withheld']+=1
            if must:check(False,'unexpected-withholding',i,r['reason'])
            elif expected is not None:withheld.append({'index':i,'tag':tag,'input':cases[i],'reason':r['reason']})
            else:check(True,'required-withholding',i)
            continue
        counts['numeric_returns']+=1;groups[tag]['numeric_returns']+=1
        if expected is None and points is None:check(False,'false certification or unsupported expression accepted',i,r);continue
        lo,hi=F(r['exactLower']),F(r['exactUpper']); fl,fh=float(r['lower']),float(r['upper'])
        if expected is not None:
            check((lo,hi)==expected,'exact endpoints',i,[str(lo),str(hi)],list(map(str,expected)))
        else:
            check(all(lo<=x<=hi for x in points),'sample containment',i,[str(lo),str(hi)]);counts['sampled_exact_points']+=len(points)
        check(r['sign']==exact_sign(lo,hi),'sign classification',i,r['sign'],exact_sign(lo,hi))
        check(F.from_float(fl)<=lo and F.from_float(fh)>=hi,'outward floating containment',i,[fl,fh],[str(lo),str(hi)])
        fu=math.nextafter(fl,math.inf);fd=math.nextafter(fh,-math.inf)
        check((not math.isfinite(fu) or F.from_float(fu)>lo) and (not math.isfinite(fd) or F.from_float(fd)<hi),'tight directed floats',i,[fl,fh],[str(lo),str(hi)])
report=dict(seed=seed,python=platform.python_version(),counts=counts,groups=groups,failures=failures,conservative_withheld_extreme=withheld,notes='Exact Fraction equality/containment (no numeric tolerance); tight floats checked by nextafter. Finite sampled containment is additional regression evidence, not proof. Withholds counted separately from numeric passes; expected dependency/domain withholds not represented as successful numeric enclosures.')
(HERE/'rerun-audit-results.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({**report,'failures':failures[:6],'conservative_withheld_extreme':len(withheld)},indent=2));raise SystemExit(bool(failures))
