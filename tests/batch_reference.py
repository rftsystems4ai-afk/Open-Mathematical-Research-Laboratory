"""Independent checks. Run from repository root using Python 3.10+ and Node."""
from fractions import Fraction as F
from itertools import combinations, product
import json
import random
import subprocess

rng=random.Random(281226)
def run(js, data=None):
    src="""
import {network} from './mathematical-engine/discrete/networks.mjs';
import {truth} from './mathematical-engine/discrete/logic.mjs';
import {sets} from './mathematical-engine/discrete/sets.mjs';
import {processLaw} from './mathematical-engine/discrete/process.mjs';
import {bisect} from './mathematical-engine/polynomial/bisection.mjs';
import {readFileSync} from 'node:fs';
const input=JSON.parse(readFileSync(0,'utf8'));
const send=result=>console.log(JSON.stringify(result));
"""
    with subprocess.Popen(['node','--input-type=module','-e',src+js],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as p:
        json.dump(data,p.stdin)
        p.stdin.close()
        for line in p.stdout:yield json.loads(line)
        assert p.wait()==0

# All simple graphs up to five vertices, including every start/end pair.
graphs=paths=0
for n in range(1,6):
    edges=list(combinations(range(n),2))
    cases=[[(a,b) for i,(a,b) in enumerate(edges) if k>>i&1] for k in range(1<<len(edges))]
    ref=run("""
    for(const pairs of input.cases){
      const results=[];
      for(let i=1;i<=input.n;i++)for(let j=1;j<=input.n;j++){
        const r=network({order:String(input.n),edges:pairs.map(([a,b])=>(a+1)+'-'+(b+1)).join(','),source:String(i),target:String(j)});
        results.push([r.path,r.distance[j],r.components.length,r.tree,r.cycle,r.bipartite]);
      }
      send(results);
    }
    """,dict(n=n,cases=cases))
    for es,results in zip(cases,ref,strict=True):
        d=[[0 if i==j else 99 for j in range(n)] for i in range(n)]
        for a,b in es:d[a][b]=d[b][a]=1
        for k,i,j in product(range(n),repeat=3):d[i][j]=min(d[i][j],d[i][k]+d[k][j])
        parts=len({tuple(v<99 for v in row) for row in d})
        bip=any(all(bits[a]!=bits[b] for a,b in es) for bits in product([0,1],repeat=n))
        for (i,j),(path,length,components,tree,cycle,bi) in zip(product(range(n),repeat=2),results,strict=True):
            assert (components,tree,cycle,bi)==(parts,parts==1 and len(es)==n-1,len(es)>n-parts,bip)
            if d[i][j]==99:assert not path and length is None
            else:
                assert length==d[i][j]==len(path)-1 and path[0]==i+1 and path[-1]==j+1
                assert all(tuple(sorted((x-1,y-1))) in es for x,y in zip(path,path[1:]))
            paths+=1
        graphs+=1
print(graphs,'graphs and',paths,'endpoint pairs matched shortest distances and colouring tests',flush=True)

def formula(depth):
    if not depth or rng.random()<.2:
        k=rng.choice('ABCDEF01')
        return k,lambda env:env[k] if k in env else k=='1'
    a,left=formula(depth-1)
    if rng.random()<.2:return '!'+a,lambda env:not left(env)
    b,right=formula(depth-1)
    op,fn=rng.choice([('&',lambda l,r:l and r),('|',lambda l,r:l or r),
                      ('->',lambda l,r:l<=r),('<->',lambda l,r:l==r)])
    return '('+a+op+b+')',lambda env:fn(left(env),right(env))
pairs=[(formula(4),formula(4)) for _ in range(1000)]
checks=0
for ((a,f),(b,g)),r in zip(pairs,run("for(const pair of input)send(truth(pair))",
        [dict(left=a,right=b) for (a,_),(b,_) in pairs]),strict=True):
    names=sorted(set(a+b)&set('ABCDEF'))
    assert names==r['names']
    first=-1
    for j,(bits,row) in enumerate(zip(product([False,True],repeat=len(names)),r['rows'],strict=True)):
        env=dict(zip(names,bits))
        assert tuple(row['bits'])==bits and (row['l'],row['r'])==(f(env),g(env))
        if first<0 and f(env)!=g(env):first=j
        checks+=1
    assert r['first']==first
print(checks,'assignments across 1000 generated formula pairs matched Python Boolean functions',flush=True)

U=set('12345')
subsets=[set(s) for k in range(6) for s in combinations(sorted(U),k)]
cases=[dict(a=','.join(sorted(a)),b=','.join(sorted(b)),universe='1,2,3,4,5') for a,b in product(subsets,repeat=2)]
ref=run("""for(const s of input)send(['union','intersection','onlyA','onlyB','exclusive','notA','notB','outside','A','B']
 .map(operation=>sets({...s,operation}).result))""",cases)
for (a,b),rows in zip(product(subsets,repeat=2),ref,strict=True):
    assert rows==[sorted(x) for x in (a|b,a&b,a-b,b-a,a^b,U-a,U-b,U-(a|b),a,b)]
print(len(cases)*10,'finite set operations matched Python',flush=True)

# Independent closed form, including nonergodic endpoints.
ref=run("""
for(let ab=0;ab<=100;ab++)for(let ba=0;ba<=100;ba++){
  const steps=(ab*17+ba*31)%61,start=(ab*23+ba*11)%101;
  const r=processLaw({mode:'chain',ab,ba,steps,start}),last=r.rows.at(-1);
  send([last.mass.exact,last.other.exact,r.stationary?.exact??null]);
}
""")
for (p,q),(a,b,stationary) in zip(product(range(101),repeat=2),ref,strict=True):
    n=(p*17+q*31)%61
    init=F((p*23+q*11)%101,100)
    lim=F(q,p+q) if p+q else None
    assert lim==(F(stationary) if stationary is not None else None)
    expected=lim+(init-lim)*(1-F(p+q,100))**n if p+q else init
    assert expected==F(a)==1-F(b)
print('10201 chain transition pairs matched the closed form at varied times and starts',flush=True)

ref=run("""
for(let ab=0;ab<=100;ab++)for(let steps=0;steps<=60;steps++){
  const r=processLaw({mode:'walk',steps,ab,ba:0,start:0});
  send([r.rows.map(x=>[x.x,x.mass.exact]),r.mean.exact,r.variance.exact,r.origin.exact]);
}
""")
checks=0
for p in range(101):
    counts={0:1}
    for n in range(61):
        rows,mean,var,origin=next(ref)
        denom=100**n
        assert {x:F(m) for x,m in rows}=={x:F(m,denom) for x,m in counts.items()}
        assert F(mean)==F(sum(x*m for x,m in counts.items()),denom)
        assert F(var)==F(sum(x*x*m for x,m in counts.items()),denom)-F(mean)**2
        assert F(origin)==F(counts.get(0,0),denom)
        counts={x:p*counts.get(x-1,0)+(100-p)*counts.get(x+1,0) for x in range(-n-1,n+2,2)}
        checks+=len(rows)
assert next(ref,None) is None
print(checks,'walk masses and all 6161 sets of moments and origin probabilities matched independent recurrences',flush=True)

cases=[dict(coefficients='1,0,-2',lo='1',hi='2',steps=60),
       dict(coefficients='1,-2,1',lo='0',hi='3',steps=60),
       dict(coefficients='1,-0.000001',lo='0',hi='0.000002',steps=60)]
for _ in range(400):
    c=[rng.randint(1,8)]+[rng.randint(-12,12) for _ in range(rng.randint(1,8))]
    cases.append(dict(coefficients=','.join(map(str,c)),lo=str(-rng.randint(1,8)),hi=str(rng.randint(1,8)),steps=rng.randrange(61)))
sign=lambda x:int(x>0)-int(x<0)
checks=0
for case,result in zip(cases,run("for(const s of input)send(bisect(s))",cases),strict=True):
    coef=list(reversed(list(map(F,case['coefficients'].split(',')))))
    def poly(x):return sum(c*x**j for j,c in enumerate(coef))
    a,b=F(case['lo']),F(case['hi'])
    for i,value in enumerate(result['values']):
        assert value==float(poly(a+(b-a)*F(i,160)))
    for i,row in enumerate(result['rows']):
        m=(a+b)/2
        assert row['i']==i and [a,b,m]==list(map(F,[row['lo'],row['hi'],row['mid']]))
        l,h,s=map(lambda x:sign(poly(x)),(a,b,m))
        assert [l,h,s]==[row['l'],row['h'],row['sign']]
        checks+=1
        if row['kind']=='exact':
            assert not poly(F(row['estimate'])) and row['error']=='0'
            break
        if row['kind']=='unresolved':
            assert l*h>0 and s and row['estimate'] is None and row['error'] is None
            break
        assert l*h<0 and s and F(row['estimate'])==m and F(row['error'])==(b-a)/2
        if s==l:a=m
        else:b=m
    assert i==len(result['rows'])-1 and (row['kind']!='bracket' or i==case['steps'])
print(checks,'bisection rows and',161*len(cases),'plot samples matched direct rational powers',flush=True)
