"""Run with Python 3.10+ and Node from the repository root. No packages required."""
from fractions import Fraction as F
from itertools import permutations, combinations, product
import math, subprocess, json
from random import Random

# Stream rows rather than keeping every distribution in memory.
def reference(script, data=None):
    prefix = """
import {selection, counts, binomial, conditional} from './mathematical-engine/discrete/finite.mjs';
const send=x=>console.log(JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v));
"""
    with subprocess.Popen(['node','--input-type=module','-e',prefix+script],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as worker:
        if data is not None:
            json.dump(data,worker.stdin)
        worker.stdin.close()
        for line in worker.stdout:
            yield json.loads(line)
        assert worker.wait()==0

rows=reference("""
for(let n=0;n<=60;n++)for(let k=0;k<=n;k++)send(counts(n,k));
""")
for n in range(61):
    for k in range(n+1):
        row=next(rows)
        assert int(row['ordered'])==math.perm(n,k)
        assert int(row['unordered'])==math.comb(n,k)
        assert int(row['factorial'])==math.factorial(k)
assert next(rows,None) is None
print('1891 parameter pairs checked against math.perm and math.comb',flush=True)

rows=reference("""
for(let n=0;n<=7;n++)for(let k=0;k<=n;k++)for(const mode of ['unordered','ordered']){
  const end=counts(n,k)[mode];
  for(let j=1n;j<=end;j++)send(selection({n,k,mode,position:String(j)}).items);
}
""")
checked=0
for n in range(8):
    for k in range(n+1):
        for generate in (combinations,permutations):
            for expected in generate(range(1,n+1),k):
                assert tuple(next(rows))==expected
                checked+=1
assert next(rows,None) is None
print(checked,'enumerated outcomes matched itertools',flush=True)

rng=Random(28122026)
cases=[]
for n,k in [(60,60),(52,52),(60,30),(53,24),(58,44)]:
    for mode,m in [('ordered',math.perm(n,k)),('unordered',math.comb(n,k))]:
        for idx in [1,m]+[rng.randint(1,m) for _ in range(50)]:
            cases.append(dict(n=n,k=k,mode=mode,position=str(idx)))
rows=reference("""
import {readFileSync} from 'node:fs';
for(const s of JSON.parse(readFileSync(0,'utf8')))send(selection(s).items);
""",cases)
for s,items in zip(cases,rows,strict=True):
    n,k=s['n'],s['k']
    assert len(items)==len(set(items))==k and min(items)>0 and max(items)<=n
    if s['mode']=='ordered':
        rank=1+sum((x-1-sum(y<x for y in items[:j]))*math.perm(n-j-1,k-j-1)
                   for j,x in enumerate(items))
    else:
        assert items==sorted(items)
        rank=math.comb(n,k)-sum(math.comb(n-x,k-j) for j,x in enumerate(items))
    assert rank==int(s['position'])
print(len(cases),'large-position inverse rank checks passed',flush=True)

rows=reference("""
for(let p=0;p<=100;p++)for(let n=0;n<=60;n++){
  const k=(p*13+n*7)%(n+1),event=['le','ge','eq'][(p+n)%3];
  const r=binomial({p,n,k,event});
  send([k,event,r.rows.map(x=>[x.mass.exact,x.cdf.exact]),r.mean.exact,r.variance.exact,
        r.probability.exact,r.other.exact]);
}
""")
checked=0
for p in range(101):
    weights=[1]
    for n in range(61):
        den=100**n
        k,event,values,mean,var,answer,other=next(rows)
        cumulative=target=0
        for i,(w,(mass,cdf)) in enumerate(zip(weights,values,strict=True)):
            cumulative+=w
            assert F(mass)==F(w,den) and F(cdf)==F(cumulative,den)
            if {'eq':i==k,'le':i<=k,'ge':i>=k}[event]:
                target+=w
            checked+=1
        assert F(answer)==F(target,den)==1-F(other)
        mu=F(sum(i*w for i,w in enumerate(weights)),den)
        assert F(mean)==mu and F(var)==F(sum(i*i*w for i,w in enumerate(weights)),den)-mu*mu
        weights=[x*(100-p)+y*p for x,y in zip(weights+[0],[0]+weights)]
assert next(rows,None) is None
print(checked,'mass and cumulative pairs, all means and variances checked by convolution',flush=True)

rows=reference("""
for(let a=0;a<9;a++)for(let b=0;b<9;b++)for(let c=0;c<9;c++)for(let d=0;d<9;d++){
  if(a+b+c+d===0)continue;
  const results=['B','notB','A','notA'].map(given=>conditional({a,b,c,d,given}));
  send([results[0].independent,...results.map(r=>r.probability?.exact??null)]);
}
""")
checked=0
for a,b,c,d in product(range(9),repeat=4):
    total=a+b+c+d
    if not total: continue
    indep,*values=next(rows)
    assert indep==(F(a,total)==F(a+b,total)*F(a+c,total))
    for actual,(num,den) in zip(values,[(a,a+c),(b,b+d),(a,a+b),(c,c+d)],strict=True):
        assert (F(actual) if actual is not None else None)==(F(num,den) if den else None)
        checked+=1
assert next(rows,None) is None
print(checked,'conditional probabilities and undefined cases checked',flush=True)
