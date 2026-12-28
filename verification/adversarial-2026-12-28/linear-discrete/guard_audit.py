exec(open('audit.py').read().split('for i in range(120):')[0])
for i in range(150):
    n=3; S=np.eye(n,dtype=int)
    for _ in range(4):
        j,k=rng.sample(range(n),2); S[j]+=rng.choice([-2,-1,1,2])*S[k]
    J=np.zeros((n,n),int);J[0,1]=J[1,2]=1
    A=S@J@np.rint(np.linalg.inv(S)).astype(int)*10**rng.randint(0,3)
    t=rng.choice([.1,1.,10.]); shift=rng.choice([-1.,-.1,.01,1.]);M=sp.Matrix(A);assert M**3==sp.zeros(3)
    R=math.exp(t*shift)*np.array(sp.eye(n)+sp.Rational(str(t))*M+sp.Rational(str(t))**2/2*M**2,float)
    add('shifted_nilpotent','linear/decomposition','matrixExponential',[(A+shift*np.eye(n)).tolist(),t],(exp,R),f'exact scalar shift={shift}')
for k in [1,10,100,1000,10000]:
    for t in [.1,1.,10.]:
        for A,ref in [(np.array([[0,k],[-k,0]]),np.array([[math.cos(k*t),math.sin(k*t)],[-math.sin(k*t),math.cos(k*t)]])),(np.array([[k,0],[0,-k]]),np.diag([math.exp(k*t),math.exp(-k*t)]))] if k*t<700 else [(np.array([[0,k],[-k,0]]),np.array([[math.cos(k*t),math.sin(k*t)],[-math.sin(k*t),math.cos(k*t)]]))]:
            add('normal_exp','linear/decomposition','matrixExponential',[A.tolist(),t],(exp,ref))
res=subprocess.run(['node','--input-type=module','-e',node,str(root)],input=json.dumps(cases),capture_output=True,text=True,check=True)
values=json.loads(res.stdout); report={'seed':280122,'case_count':len(cases),'summary':{},'failures':[]}
counts=defaultdict(lambda:{'pass':0,'failure':0,'explicit_rejection':0,'max_relative_error':0})
for i,((kind,(check,ref),desc),r) in enumerate(zip(specs,values)):
    c=counts[kind]
    if 'error' in r:
        c['explicit_rejection']+=1;report['failures'].append({'kind':kind,'status':'explicit_rejection','case':cases[i],'description':desc,'error':r['error']});continue
    try:ok,err=check(r['value'],ref)
    except Exception as e:ok,err=False,None
    if err is not None and math.isfinite(err):c['max_relative_error']=max(c['max_relative_error'],err)
    if ok:c['pass']+=1
    else:
        c['failure']+=1;report['failures'].append({'kind':kind,'status':'unexpected_result','case':cases[i],'description':desc,'error':err,'value':r['value'],'reference':np.asarray(ref).tolist()})
report['summary']=dict(counts);Path('rerun-guard_report.json').write_text(json.dumps(report,indent=2,default=str));print(report['summary'])
