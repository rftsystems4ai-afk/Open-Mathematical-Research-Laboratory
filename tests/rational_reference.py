"""Run from repository root with Python 3 and Node 20+."""
from fractions import Fraction as F
from random import Random
from subprocess import run
import json
r = Random(282612)
cases=[]
for i in range(6000):
    def literal():
        return f'{r.randrange(-10**17,10**17)}.{r.randrange(1000):03}e{r.randint(-24,24)}'
    a,b,c=literal(),literal(),literal()
    x=r.randint(-999,999)/1000
    k=r.choice([-3,-2,-1,1,2,3])
    op=r.choice('+-*/')
    p,q=F(a)+F(str(x)),F(b)
    if not q or not p: continue
    result={'+':p+q,'-':p-q,'*':p*q,'/':p/q}[op]**k-F(c)
    exp=f'((({a})+x){op}({b}))^({k})-({c})'
    cases.append((exp,x,str(result),float(result)))
for _ in range(2000):
    a,b=r.randrange(1,10**21),r.randrange(1,10**21)
    k=r.randrange(-306,306)
    result=F(a,b)*F(10)**k
    try: value=float(result)
    except OverflowError: continue
    if value: cases.append((f'({a}/{b})*10^({k})',0,str(result),value))
run(['node','--input-type=module','-e',"""
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {exact} from './mathematical-engine/parser/exact.mjs';
import {compile} from './mathematical-engine/parser/expression.mjs';
const data=JSON.parse(readFileSync(0,'utf8'));
for(const [s,x,r,v] of data) {
  const t=s.replace('x','('+x+')');
  assert.equal(exact(t).value,r,t);
  assert.equal(compile(t).exactValue,r,t);
  assert.equal(compile(s).evaluate({x}),v,s);
}
console.log(data.length,'Python Fraction comparisons passed');
"""],input=json.dumps(cases),text=True,check=True)
