# Reuse common helpers without running first batch. Independent seeded tests.
exec(open('audit.py').read().split('for i in range(120):')[0])
def pca(v,A):
    n,m=A.shape; k=v['retained']; s=np.linalg.svd(A-A.mean(0),compute_uv=False)
    expected=s**2/(n-1); observed=np.asarray(v['variance'])[:min(n,m)]
    # Scale-normalised scores and mean reconstruction, compare variance and retained projection.
    err=rel(observed,expected)
    C=np.asarray(v['components']);S=np.asarray(v['scores'])
    if k:
        err=max(err,rel(C.T@C,np.eye(k)))
        # centred reconstruction may lose tiny differences at huge offsets; use total input scale
        err=max(err,rel(np.asarray(v['mean'])+S@C.T,v['reconstructed']))
    return err<1e-7,err
for i in range(100):
    n=rng.randint(2,8);m=rng.randint(1,8); A=nr.integers(-10,11,(n,m)).astype(float)
    if i%3==0 and m>1:A[:,1]=A[:,0]*2
    if i%4==0:A+=100000
    A*=10.**rng.randint(-8,0)
    k=rng.randint(1,min(n,m))
    add('pca','linear/decomposition','pca',[A.tolist(),k],(pca,A))
def poly(v,coefs):
    err=rel(v['coefficients'],coefs)
    return err<1e-8,err
def power(v,r):
    err=rel(v['power'],r)
    return err<1e-9,err
for i in range(100):
    n=rng.randint(1,8); A=nr.integers(-7,8,(n,n))
    S=sp.Matrix(A)
    vals=list(map(int,S.charpoly().all_coeffs()))
    add('characteristic','linear/decomposition','characteristic',[A.tolist()],(poly,vals))
    k=rng.randint(0,8);P=np.array(S**k,float)
    add('matrixPower','linear/decomposition','matrixPower',[A.tolist(),k],(power,P))
# Integer similar to nilpotent. Reference exp is finite polynomial evaluated exactly.
for i in range(100):
    n=3; S=np.eye(n,dtype=int)
    for _ in range(4):
        j,k=rng.sample(range(n),2);S[j]+=rng.choice([-2,-1,1,2])*S[k]
    J=np.zeros((n,n),dtype=int);J[0,1]=J[1,2]=1
    A=S@J@np.rint(np.linalg.inv(S)).astype(int)*10**rng.randint(0,3)
    t=rng.choice([.1,1.,10.])
    M=sp.Matrix(A); assert M**3==sp.zeros(3)
    R=sp.eye(n)+sp.Rational(str(t))*M+sp.Rational(str(t))**2/2*M**2
    add('exp_nilpotent','linear/decomposition','matrixExponential',[A.tolist(),t],(exp,np.array(R,float)),f'exact nilpotent power 3; max A {np.max(abs(A))}')
def binom(v,ref):
    n,k,p,event=ref; w=[F(math.comb(n,j))*p**j*(1-p)**(n-j) for j in range(n+1)]
    a=sum(w[:k+1]) if event=='le' else sum(w[k:]) if event=='ge' else w[k]
    return (frac(v['probability'])==a and frac(v['other'])==1-a and all(frac(r['mass'])==x and frac(r['cdf'])==sum(w[:j+1]) for j,(r,x) in enumerate(zip(v['rows'],w))),None)
for i in range(100):
    n=rng.choice([0,1,59,60,rng.randint(0,60)]); k=rng.randint(0,n);p=rng.choice([0,1,50,99,100,rng.randint(0,100)]);event=rng.choice(['eq','le','ge'])
    add('binomial','discrete/finite','binomial',[dict(n=n,k=k,p=p,event=event)],(binom,(n,k,F(p,100),event)))
def cond(v,ref):
    a,b,c,d,g=ref; total=a+b+c+d
    vals={'B':(a,a+c),'notB':(b,b+d),'A':(a,a+b),'notA':(c,c+d)}
    a1,b1=vals[g];r=F(a1,b1) if b1 else None
    return (frac(v['probability'])==r and v['independent']==(F(a,total)==F(a+b,total)*F(a+c,total)) and frac(v['both'])==F(a,total),None)
for i in range(100):
    a,b,c,d=[rng.choice([0,1,999,1000,rng.randint(0,1000)]) for _ in range(4)]
    if a+b+c+d==0:a=1
    g=rng.choice(['B','notB','A','notA'])
    add('conditional','discrete/finite','conditional',[dict(a=a,b=b,c=c,d=d,given=g)],(cond,(a,b,c,d,g)))
# Exhaust all 64 generator families and independently form closure as intersection of all valid topologies.
def family(mask):return {0,7}|{i for i in range(1,7) if mask>>(i-1)&1}
topos=[family(i) for i in range(64) if all(a|b in family(i) and a&b in family(i) for a,b in itertools.product(family(i),repeat=2))]
def topo(v,ref):
    target,i=ref; rows=v['rows']; 
    for a in range(8):
        inside=0
        for u in target:
            if a&u==u: inside|=u
        closure=7
        for u in target:
            c=7^u
            if c&a==a:closure&=c
        if rows[a]['inside']!=inside or rows[a]['closure']!=closure or rows[a]['boundary']!=(closure&~inside) or rows[a]['open']!=(a in target):return False,None
    return v['size']==len(target) and v['connected']==(not any(a in target and (7^a) in target for a in range(1,7))) and v['selected']==rows[i],None
for f in range(64):
    T=set.intersection(*[t for t in topos if family(f)<=t])
    for i in range(8):
        add('topology','models/structures','topology',[dict(family=f,subset=i)],(topo,(T,i)))
# Test in-bound invalid graph and stochastic requests are rejected.
def reject(v,ref):return False,None
for req in [dict(order='3',edges='1-2,2-1',source='1',target='3'),dict(order='3',edges='2-2',source='1',target='3'),dict(order='3',edges='1-4',source='1',target='3'),dict(order='3',edges='1-2:3',source='1',target='3')]:
    add('graph_invalid_expected','discrete/networks','network',[req],(reject,None))
for p,q,a,n in [(-1,50,50,1),(50,101,50,1),(50,50,-1,1),(50,50,50,61),(1.5,50,50,1),(50,50,50,-1)]:
    add('markov_invalid_expected','discrete/process','processLaw',[dict(mode='chain',steps=n,ab=p,ba=q,start=a)],(reject,None))
res=subprocess.run(['node','--input-type=module','-e',node,str(root)],input=json.dumps(cases),capture_output=True,text=True,check=True)
values=json.loads(res.stdout); report={'seed':280122,'case_count':len(cases),'summary':{},'failures':[]}
counts=defaultdict(lambda:{'pass':0,'failure':0,'explicit_rejection':0,'max_relative_error':0})
for i,((kind,(check,ref),desc),r) in enumerate(zip(specs,values)):
    c=counts[kind]
    if 'error' in r:
        if 'invalid_expected' in kind:c['pass']+=1;continue
        c['explicit_rejection']+=1; report['failures'].append({'kind':kind,'status':'explicit_rejection','case':cases[i],'description':desc,'error':r['error']});continue
    try:ok,err=check(r['value'],ref)
    except Exception as e:ok,err=False,None
    if err is not None and math.isfinite(err):c['max_relative_error']=max(c['max_relative_error'],err)
    if ok:c['pass']+=1
    else:
        c['failure']+=1
        report['failures'].append({'kind':kind,'status':'unexpected_result','case':cases[i],'description':desc,'error':err,'value':r['value']})
report['summary']=dict(counts); Path('rerun-supplemental.json').write_text(json.dumps(report,indent=2,default=str))
print(json.dumps({'case_count':len(cases),'summary':report['summary'],'first_failures':report['failures'][:3]},indent=2,default=str))
