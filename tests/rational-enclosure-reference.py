#!/usr/bin/env python3
"""Independent Fraction interval arithmetic and point-containment tests.
Exact endpoint/directed-rounding comparisons are deterministic; point checks
are regression evidence, not the mathematical enclosure justification."""
from fractions import Fraction as F
import random,subprocess,json,collections,math,platform
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SEED=28122872
rng=random.Random(SEED)
def random_ast(depth):
 if depth==0 or rng.random()<.25:
  return ('v',rng.choice('xab')) if rng.random()<.65 else ('c',str(rng.randrange(-12,13)/10))
 op=rng.choice(['+','-','*','/','abs','neg','^'])
 a=random_ast(depth-1)
 if op in ['abs','neg']:return (op,a)
 if op=='^':return (op,a,rng.choice([-4,-3,-2,-1,0,1,2,3,4]))
 return (op,a,random_ast(depth-1))
def render(t):
 o=t[0]
 if o in ['v','c']:return '('+t[1]+')'
 if o=='abs':return 'abs('+render(t[1])+')'
 if o=='neg':return '(-'+render(t[1])+')'
 if o=='^':return '('+render(t[1])+'^('+str(t[2])+'))'
 return '('+render(t[1])+o+render(t[2])+')'
def names(t):
 if t[0]=='v':return {t[1]}
 if t[0]=='c':return set()
 if t[0] in ['abs','neg','^']:return names(t[1])
 return names(t[1])|names(t[2])
def interval(t,box):
 o=t[0]
 if o=='v':return box[t[1]]
 if o=='c':return F(t[1]),F(t[1])
 a=interval(t[1],box)
 if a is None:return None
 lo,hi=a
 if o=='abs':return (F(0) if lo<=0<=hi else min(abs(lo),abs(hi))),max(abs(lo),abs(hi))
 if o=='neg':return -hi,-lo
 if o=='^':
  n=t[2]
  if n<=0 and lo<=0<=hi:return None
  v=[lo**n,hi**n]
  if lo<=0<=hi:v.append(F(0))
  return min(v),max(v)
 b=interval(t[2],box)
 if b is None:return None
 p,q=b
 if o=='+':return lo+p,hi+q
 if o=='-':return lo-q,hi-p
 if o=='/' and p<=0<=q:return None
 vals=[a*b if o=='*' else a/b for a in (lo,hi) for b in (p,q)]
 return min(vals),max(vals)
def eval_point(t,point):
 o=t[0]
 if o=='v':return point[t[1]]
 if o=='c':return F(t[1])
 a=eval_point(t[1],point)
 if o=='abs':return abs(a)
 if o=='neg':return -a
 if o=='^':return a**t[2]
 b=eval_point(t[2],point)
 return a+b if o=='+' else a-b if o=='-' else a*b if o=='*' else a/b
def sign(lo,hi):
 return 'strictly-positive' if lo>0 else 'strictly-negative' if hi<0 else 'zero' if lo==hi==0 else 'nonnegative' if lo==0 else 'nonpositive' if hi==0 else 'undetermined'
cases=[];refs=[]
for i in range(1200):
 ast=random_ast(3+i%2)
 box={}
 for name in sorted(names(ast)):
  a,b=sorted([rng.randrange(-30,31),rng.randrange(-30,31)])
  box[name]=[str(a/10),str(b/10)]
 exact_box={k:tuple(map(F,v)) for k,v in box.items()}
 cases.append(dict(expression=render(ast),bindings=box));refs.append((ast,exact_box,interval(ast,exact_box)))
# Targeted exact decimal endpoints which cannot be recovered from rounded
# binary64 bindings. Affine cancellation is intentionally parser-sensitive.
for i in range(60):
 lo=F(rng.randrange(1,999999),10**18);hi=lo+F(rng.randrange(1,1000),10**20)
 fmt=lambda x: str(x.numerator*(10**20//x.denominator)).zfill(20)
 def dec(x):
  s=fmt(x);return '0.'+s
 # All reduced denominators divide 10**20, so this formatting is exact.
 ast=('-',('+',('v','x'),('c','10000000000000000')),('c','10000000000000000'))
 box={'x':(lo,hi)}
 cases.append(dict(expression=render(ast),bindings={'x':[dec(lo),dec(hi)]}));refs.append((ast,box,(lo,hi)))
counts=collections.Counter();fails=[];withheld=collections.Counter()
def ck(k,v,i,d=None):
 if v:counts[k]+=1
 else:
  fails.append({'check':k,'case':i,'input':cases[i],'details':d})
for start in range(0,len(cases),80):
 rs=json.loads(subprocess.check_output(['node','tests/rational-enclosure-reference.mjs'],input=json.dumps(cases[start:start+80]),cwd=ROOT,text=True))
 for i,r in enumerate(rs,start):
  ast,box,expected=refs[i]
  if expected is None:
   ck('unresolved-domain-withheld',not r['ok'],i,r);withheld['domain']+=not r['ok'];continue
  # Very deeply composed powers can hit bounded implementation rational size /
  # floating endpoint representability; distinguish a conservative withholding
  # from mis-enclosure. These generated modest boxes normally all resolve.
  if not r['ok']:
   withheld['conservative']+=1;fails.append({'check':'unexpected-withholding','case':i,'input':cases[i],'details':r});continue
  lo,hi=expected
  a,b=F(r['exactLower']),F(r['exactUpper'])
  ck('exact-lower',a==lo,i,[str(a),str(lo)]);ck('exact-upper',b==hi,i,[str(b),str(hi)])
  ck('sign-classification',r['sign']==sign(lo,hi),i,[r['sign'],sign(lo,hi)])
  fl,fh=float(r['lower']),float(r['upper'])
  ck('outward-lower',F.from_float(fl)<=lo,i,[fl,str(lo)])
  ck('outward-upper',F.from_float(fh)>=hi,i,[fh,str(hi)])
  ck('tight-directed-lower',F.from_float(math.nextafter(fl,math.inf))>lo,i,[fl,str(lo)])
  ck('tight-directed-upper',F.from_float(math.nextafter(fh,-math.inf))<hi,i,[fh,str(hi)])
  for k,pair in box.items():ck('box-roundtrip',tuple(map(F,r['box'][k]))==pair,i,[k,r['box'][k]])
  for _ in range(16):
   point={k:a+(b-a)*F(rng.randrange(0,101),100) for k,(a,b) in box.items()}
   value=eval_point(ast,point)
   ck('independent-rational-point-containment',a<=value<=b,i,[str(a),str(value),str(b)])
report=dict(seed=SEED,configurations=len(cases),passing=counts,withheld=withheld,failures=fails,versions=dict(python=platform.python_version(),node=subprocess.check_output(['node','--version'],text=True).strip()),method='Independent Fraction interval recursion, exact point evaluation, canonical box roundtrip, proof-status/sign comparison and exact binary64 rational/nextafter checks. Containment is a mathematical interval argument; finite regression samples do not prove completeness.')
print(json.dumps(report,indent=2));raise SystemExit(bool(fails))
