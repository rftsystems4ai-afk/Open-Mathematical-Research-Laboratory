"""From repository root. Requires NumPy, SciPy, SymPy and Node."""
import json, subprocess
import numpy as np
from scipy.linalg import expm
from scipy.optimize import linear_sum_assignment
from sympy import Matrix
rng=np.random.default_rng(120628)
inputs=[]
for n in range(1,9):
    for m in range(1,9):
        for mode in range(5):
            a=rng.integers(-8,9,(n,m))
            b=rng.integers(-5,6,n)
            if mode==1: a[-1]=a[0] if n>1 else 0
            if mode==2: a[:,-1]=a[:,0] if m>1 else 0
            if mode==3: a[:]=0
            if mode==4: b=a@rng.integers(-3,4,m)
            inputs.append([a.tolist(),b.tolist()])
res=json.loads(subprocess.run(['node','--input-type=module','-e',"""
import * as f from './mathematical-engine/linear/decomposition.mjs';
import {eliminate} from './mathematical-engine/linear/elimination.mjs';
import {multiply,interpolate,analyse} from './mathematical-engine/linear/matrix2.mjs';
import {inverse3,transform3} from './mathematical-engine/linear/matrix3.mjs';
import {readFileSync} from 'node:fs';
console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(([A,b])=>{
  const n=A.length,m=A[0].length,e=eliminate(A,b);
  const row={rank:e.rank,consistent:e.consistent,x:e.solution,s:f.svd(A,b),q:f.qr(A,b)};
  if(n>1) row.p=f.pca(A,Math.min(n,m));
  if(n===m){
    if(e.rank===n)row.l=f.lu(A);
    row.exp=f.matrixExponential(A,.125).exponential;
    row.pow=f.matrixPower(A,5).power;
    row.ev=f.symmetricEigen(A.map((r,i)=>r.map((x,j)=>x+A[j][i])));
    row.ch=f.characteristic(A).coefficients;
    if(n<=3)row.spec=f.spectral3(A).eigenvalues;
    if(n===2){row.inv=analyse(...A.flat()).inverse;row.comp=interpolate(multiply(A.flat(),[2,1,0,-1]),.25)}
    if(n===3){row.inv=inverse3(A.flat());row.v=transform3(A.flat(),b)}
  }
  return row;
})));
"""],input=json.dumps(inputs),text=True,check=True,capture_output=True).stdout)
def close(x,y):
    np.testing.assert_allclose(x,y,atol=1e-8,rtol=1e-8)
for (A,b),r in zip(inputs,res):
    a=np.array(A,dtype=float)
    n,m=a.shape
    rank=Matrix(A).rank()
    assert rank==r['rank']==r['s']['rank']
    assert (Matrix(A).row_join(Matrix(b)).rank()==rank)==r['consistent']
    if r['consistent']: close(a@r['x'],b)
    s=r['s']
    close(s['singular'][:min(n,m)],np.linalg.svd(a,compute_uv=False))
    pinv=np.array(s['pseudoinverse'])
    close(pinv,np.linalg.pinv(a,rcond=1e-10))
    close(a@pinv@a,a);close(pinv@a@pinv,pinv)
    close((a@pinv).T,a@pinv);close((pinv@a).T,pinv@a)
    q=r['q']; Q=np.array(q['Q'])
    close(Q@q['R'],a);close(Q.T@Q,np.eye(n))
    if rank==m: close(q['solution'],np.linalg.lstsq(a,b,rcond=None)[0])
    if n>1:
        p=r['p']
        close(p['mean'],a.mean(axis=0));close(p['reconstructed'],a)
        close(p['variance'][:min(n,m)],np.linalg.svd(a-a.mean(axis=0),compute_uv=False)**2/(n-1))
    if n==m:
        if rank==n:
            l=r['l'];close(np.array(l['P'])@a,np.array(l['L'])@l['U'])
        close(r['pow'],np.linalg.matrix_power(a,5));close(r['exp'],expm(a/8))
        close(r['ev']['eigenvalues'],np.linalg.eigvalsh(a+a.T)[::-1])
        close(r['ch'],np.array(Matrix(A).charpoly().all_coeffs(),dtype=float))
        if n<=3:
            v=np.array([complex(*z) for z in r['spec']]); w=np.linalg.eigvals(a)
            i,j=linear_sum_assignment(abs(v[:,None]-w));close(v[i],w[j])
        if n in (2,3):
            if rank==n: close(r['inv'],np.linalg.inv(a).flatten())
            else: assert r['inv'] is None
        if n==2:close(r['comp'],(.75*np.eye(2)+.25*a@[[2,1],[0,-1]]).flatten())
        if n==3:close(r['v'],a@b)
print(len(inputs),'matrix cases passed')
