import numpy as np, scipy.linalg as sl, sympy as sp, math, itertools, json, subprocess, random
from fractions import Fraction as F
from collections import defaultdict
from pathlib import Path
rng=random.Random(280122)
nr=np.random.default_rng(280122)
root=Path(__file__).resolve().parents[3]
node=r"""
import fs from 'node:fs';
const root=process.argv[1];const cases=JSON.parse(fs.readFileSync(0,'utf8'));
const mods={};
for(const q of cases){const path=root+'/mathematical-engine/'+q[0]+'.mjs';mods[q[0]]??=await import(path);}
console.log(JSON.stringify(cases.map(([m,f,args])=>{try{return {value:mods[m][f](...args)}}catch(e){return {error:e.message}}}),(_,v)=>typeof v==='bigint'?v.toString():typeof v==='number'&&!Number.isFinite(v)?String(v):v));
"""
cases=[]; specs=[]
def add(kind,m,f,a,ref,desc=''):
    cases.append([m,f,a]);specs.append((kind,ref,desc))
def frac(v): return F(v['exact']) if v is not None else None
def rel(x,y):
    x,y=np.asarray(x,dtype=float),np.asarray(y,dtype=float)
    return float(np.max(np.abs(x-y))/max(1e-300,np.max(np.abs(y))))
def near(x,y,tol=1e-8):return rel(x,y)<=tol
def exact(v,ref):return (v==ref,None)
def invcheck(v,ref): return (near(v['inverse'],ref[0]) and near(v['det'],ref[1]),max(rel(v['inverse'],ref[0]),rel(v['det'],ref[1])))
def eliminate(v,ref):
    rank,cons,A,b=ref
    return (v['rank']==rank and v['consistent']==cons and (not cons or near(np.asarray(A)@v['solution'],b,1e-5 if rank<1 else 1e-7)),None)
def qr(v,ref):
    A,b=ref; Q=np.asarray(v['Q']); R=np.asarray(v['R']); errors=[rel(Q@R,A),rel(Q.T@Q,np.eye(len(A)))]
    if v['solution'] is not None:
        x=np.asarray(v['solution']); r=A@x-b
        errors.append(float(np.linalg.norm(A.T@r)/(max(1e-300,np.linalg.norm(A)*max(np.linalg.norm(b),1e-300)))))
    return max(errors)<1e-7,max(errors)
def lu(v,A):
    P,L,U=map(lambda k:np.asarray(v[k]),['P','L','U'])
    err=rel(L@U,P@A)
    return err<1e-8,err
def svd(v,ref):
    A,b=ref; U=np.asarray(v['U']); V=np.asarray(v['V']); s=np.asarray(v['singular'])[:min(A.shape)]
    sref=np.linalg.svd(A,compute_uv=False)
    r=int(sum(sref>sref[0]*1e-10)); errs=[rel(s,sref)]
    if r:
        errs+=[rel(U@np.diag(s[:r])@V.T,A),rel(U.T@U,np.eye(r)),rel(V.T@V,np.eye(r))]
    return r==v['rank'] and max(errs)<1e-7,max(errs)
def eigen(v,A):
    sref=np.linalg.eigvalsh(A)[::-1]; V=np.asarray(v['vectors']); errs=[rel(v['eigenvalues'],sref),rel(V@np.diag(v['eigenvalues'])@V.T,A),rel(V.T@V,np.eye(len(A)))]
    return bool(v['converged']) and max(errs)<1e-8,max(errs)
def roots(v,ref):
    z=[complex(*e) for e in v['eigenvalues']]; r=[complex(x) for x in ref]
    e=min(max(abs(x-y) for x,y in zip(z,p)) for p in itertools.permutations(r))/max(1e-20,max(abs(x) for x in r))
    return e<1e-6,e
def exp(v,ref):
    e=rel(v['exponential'],ref)
    return e<1e-7,e
def eigvec(v,A):
    V=np.array(v['vectorRealRows'])+1j*np.array(v['vectorImagRows']); l=np.array([complex(*x) for x in v['eigenvalues']]); err=np.max(np.abs(A@V.T-V.T*l))/max(1e-300,np.max(np.abs(A))); norm=float(np.max(np.abs(np.linalg.norm(V,axis=1)-1)))
    return err<1e-7 and norm<1e-7,max(float(err),norm)
for i in range(120):
    n=rng.randint(1,6); m=rng.randint(1,6); A=nr.integers(-9,10,(n,m))
    if i%3==0 and m>1:A[:,1]=A[:,0]*2
    if i%5==0 and n>1:A[1,:]=A[0,:]*3
    x=nr.integers(-3,4,m); b=A@x if i%2 else nr.integers(-5,6,n)
    S=sp.Matrix(A); rank=S.rank(); cons=S.row_join(sp.Matrix(b)).rank()==rank
    add('eliminate','linear/elimination','eliminate',[A.tolist(),b.tolist()],(eliminate,(rank,cons,A,b)))
    if n==m and rank==n:
        add('inverse','linear/elimination','inverseAndDeterminant',[A.tolist()],(invcheck,(np.array(S.inv(),dtype=float).flatten(),float(S.det()))))
    if i%2:
        A=A.astype(float)*10.**rng.randint(-14,5)
    add('svd','linear/decomposition','svd',[A.tolist(),b.tolist()],(svd,(A,b)))
    add('qr','linear/decomposition','qr',[A.tolist(),b.tolist()],(qr,(A,b)))
    if n==m and rank==n:add('lu','linear/decomposition','lu',[A.tolist()],(lu,A))
for i in range(100):
    n=rng.randint(2,8); A=nr.normal(size=(n,n)); A=(A+A.T)/2
    A*=10.**rng.randint(-14,5)
    add('symmetricEigen','linear/decomposition','symmetricEigen',[A.tolist()],(eigen,A))
for i in range(120):
    # Exact known eigenvalues via integer triangular similarities, including repetitions
    n=3; target=[rng.randint(-3,3) for _ in range(n)]
    if i%3==0:target[1]=target[0]
    if i%5==0:target[2]=target[0]
    S=np.eye(n,dtype=int)
    for _ in range(4):
        j,k=rng.sample(range(n),2); S[j]+=rng.choice([-2,-1,1,2])*S[k]
    J=np.diag(target)
    if i%2:J[0,1]=1;J[1,2]=1
    A=(S@J@np.rint(np.linalg.inv(S)).astype(int))
    ref=target
    if max(abs(A.flatten())):
        add('spectral3_exact','linear/decomposition','spectral3',[A.tolist()],(roots,ref),f'exact integer similar to triangular {J.tolist()}')
        add('complexEigenvectors','linear/decomposition','complexEigenvectors',[A.tolist()],(eigvec,A),'exact integer similarity')
for i in range(90):
    n=rng.randint(1,5);A=nr.normal(size=(n,n));t=rng.uniform(-2,2)
    add('matrixExp','linear/decomposition','matrixExponential',[A.tolist(),t],(exp,sl.expm(A*t)))
for k in range(1,9):
    # nearly repeated eigenvalues but normal, rank deficient in numerical threshold
    for sc in [1.,1e5,1e-12]:
        eps=10.**(-k)
        A=np.array([[1.,eps],[eps,1.]])*sc
        add('spectral3_close','linear/decomposition','spectral3',[A.tolist()],(roots,[(1+eps)*sc,(1-eps)*sc]))
        B=np.diag([1.,eps,eps*eps])*sc
        add('svd_close','linear/decomposition','svd',[B.tolist(),[0,0,0]],(svd,(B,np.zeros(3))))
for i in range(160):
    n=rng.randint(1,10); p=rng.choice([0,.1,.5,.9,1]); E=[e for e in itertools.combinations(range(1,n+1),2) if rng.random()<p]
    s,t=rng.randint(1,n),rng.randint(1,n);D=np.full((n,n),np.inf); np.fill_diagonal(D,0)
    for a,b in E:D[a-1,b-1]=D[b-1,a-1]=1
    for k in range(n):D=np.minimum(D,D[:,k,None]+D[None,k,:])
    comp=[]; seen=set()
    for a in range(n):
        if a not in seen:
            C=set(np.where(np.isfinite(D[a]))[0]);seen.update(C);comp.append(C)
    # independent exhaustive colouring
    bip=any(all((bits>>(a-1)&1)!=(bits>>(b-1)&1) for a,b in E) for bits in range(1<<n))
    ds=[None if not np.isfinite(x) else int(x) for x in D[s-1]]
    def graph(v,ref):
        ds,comp,bip,E,s,t=ref;path=v['path']; edges={tuple(e) for e in E}; d=ds[t-1]
        path_ok=(not path if d is None else (len(path)==d+1 and path[0]==s and path[-1]==t and all(tuple(sorted(e)) in edges for e in zip(path,path[1:]))))
        return (v['distance'][1:]==ds and {frozenset(j-1 for j in x) for x in v['components']}=={frozenset(x) for x in comp} and v['bipartite']==bip and v['cycle']==(len(E)>len(ds)-len(comp)) and v['tree']==(len(comp)==1 and len(E)==len(ds)-1) and path_ok,None)
    rng.shuffle(E)
    add('graph','discrete/networks','network',[dict(order=str(n),edges=','.join(f'{a}-{b}' for a,b in E),source=str(s),target=str(t))],(graph,(ds,comp,bip,E,s,t)))
def markov(v,ref):
    p,q,a,n=ref
    # exact closed form, not native recurrence
    stat=F(q,p+q) if p+q else None
    A=[a if stat is None else stat+(a-stat)*(1-F(p+q,100))**k for k in range(n+1)]
    return (frac(v['stationary'])==stat and all(frac(r['mass'])==x and frac(r['other'])==1-x for r,x in zip(v['rows'],A)) and len(v['rows'])==len(A),None)
def walk(v,ref):
    p,n=ref
    A=[F(math.comb(n,k))*p**k*(1-p)**(n-k) for k in range(n+1)]
    return (len(v['rows'])==n+1 and all(frac(r['mass'])==x and r['x']==2*k-n for k,(r,x) in enumerate(zip(v['rows'],A))) and frac(v['mean'])==n*(2*p-1) and frac(v['variance'])==4*n*p*(1-p) and frac(v['origin'])==(A[n//2] if n%2==0 else 0),None)
for i in range(170):
    p,q,a=[rng.choice([0,1,49,50,99,100,rng.randrange(101)]) for j in range(3)]
    n=rng.choice([0,1,2,59,60,rng.randrange(61)])
    add('markov','discrete/process','processLaw',[dict(mode='chain',steps=n,ab=p,ba=q,start=a)],(markov,(p,q,F(a,100),n)))
    add('walk','discrete/process','processLaw',[dict(mode='walk',steps=n,ab=p,ba=q,start=a)],(walk,(F(p,100),n)))
def sel(v,ref):return (v['items']==ref,None)
for i in range(100):
    n=rng.randint(0,8); k=rng.randint(0,n); mode=rng.choice(['ordered','unordered'])
    obj=list((itertools.permutations if mode=='ordered' else itertools.combinations)(range(1,n+1),k))
    pos=rng.randint(1,len(obj))
    add('selection','discrete/finite','selection',[dict(n=n,k=k,mode=mode,position=str(pos))],(sel,list(obj[pos-1])))
res=subprocess.run(['node','--input-type=module','-e',node,str(root)],input=json.dumps(cases),capture_output=True,text=True,check=True)
values=json.loads(res.stdout)
report={'seed':280122,'case_count':len(cases),'summary':{},'failures':[]}
counts=defaultdict(lambda:{'pass':0,'failure':0,'explicit_rejection':0,'max_relative_error':0})
for i,((kind,(check,ref),desc),r) in enumerate(zip(specs,values)):
    c=counts[kind]
    if 'error' in r:
        c['explicit_rejection']+=1; report['failures'].append({'kind':kind,'status':'explicit_rejection','case':cases[i],'description':desc,'error':r['error']})
        continue
    try:ok,err=check(r['value'],ref)
    except Exception as e:ok,err=False,None
    if err is not None and math.isfinite(err):c['max_relative_error']=max(c['max_relative_error'],err)
    if ok:c['pass']+=1
    else:
        c['failure']+=1
        report['failures'].append({'kind':kind,'status':'unexpected_result','case':cases[i],'description':desc,'error':err,'value':r['value']})
report['summary']=dict(counts)
Path('rerun-report.json').write_text(json.dumps(report,indent=2,default=str))
print(json.dumps({'case_count':len(cases),'summary':report['summary'],'first_failures':report['failures'][:8]},indent=2,default=str))
