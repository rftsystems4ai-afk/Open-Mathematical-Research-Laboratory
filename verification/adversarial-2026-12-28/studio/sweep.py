import numpy as np, scipy, scipy.optimize as so, subprocess, json, pathlib, math, collections
ROOT=pathlib.Path(__file__).resolve().parents[3]; HERE=pathlib.Path(__file__).resolve().parent
rng=np.random.default_rng(912804); specs=[]; refs=[]; tags=[]
def add(training,challenge,models,refs_,tag,tol=1e-5):
    specs.append(dict(training=np.asarray(training).tolist(),challenge=np.asarray(challenge).tolist(),models=models,tolerance=tol));refs.append(refs_);tags.append(tag)
def fixed(expression='0'): return dict(name='fixed',type='fixed',expression=expression)
def model(typ,**kw): return dict(name=typ,type=typ,**kw)
for i in range(225):
    n=int(rng.integers(5,55)); d=int(rng.integers(1,4)); typ=['linear','quadratic','cubic'][d-1]; center=float(rng.choice([0,1e-50,1e50,1e12])); width=float(rng.choice([1e-50,1,1e50,1e12])); width=max(width,abs(center)*1e-12)
    x=np.sort(center+width*rng.uniform(-1,1,n)); x=np.unique(x);
    if len(x)<d+1: continue
    u=2*(x-x.min())/(x.max()-x.min())-1; xc=np.array([x.min()-(x.max()-x.min())*.3,(x.min()+x.max())/2,x.max()+(x.max()-x.min())*.5]); uc=2*(xc-x.min())/(x.max()-x.min())-1
    A=np.vander(u,d+1,increasing=True); B=np.vander(uc,d+1,increasing=True); mag=float(rng.choice([1e-85,1,1e85])); y=mag*(A@rng.normal(size=d+1)+rng.normal(scale=.1,size=len(x))); co=np.linalg.lstsq(A,y/mag,rcond=None)[0]*mag
    add(np.c_[x,y],xc,[model(typ),fixed()],[B@co,np.zeros(3)],'polynomial')
for i in range(160):
    n=int(rng.integers(7,40)); x=np.sort(rng.uniform(-3,3,n)); xc=np.array([-4,0,4]); k=int(rng.integers(1,5)); bas=['1','sin(x)','cos(x)','exp(x/3)'][:k]; func=[lambda x:np.ones_like(x),np.sin,np.cos,lambda x:np.exp(x/3)][:k]; A=np.column_stack([f(x) for f in func]); B=np.column_stack([f(xc) for f in func]); mag=float(rng.choice([1e-80,1,1e80])); y=mag*(A@rng.normal(size=k)+rng.normal(scale=.02,size=n)); co=np.linalg.lstsq(A,y/mag,rcond=None)[0]*mag
    add(np.c_[x,y],xc,[model('custom',bases=bas),fixed('sin(x)+cos(x)')],[B@co,np.sin(xc)+np.cos(xc)],'custom')
for i in range(110):
    x=np.sort(rng.uniform(.1,4,10)); xc=np.array([0,5,6]); p=float(rng.uniform(.01,3)); y=np.exp(-p*x)+rng.normal(scale=.003,size=len(x)); fit=so.minimize_scalar(lambda p:np.mean((y-np.exp(-p*x))**2),bounds=(0,3),method='bounded',options={'xatol':1e-13}); pr=fit.x; fun=lambda x:np.exp(-pr*x)
    add(np.c_[x,y],xc,[model('bounded',expression='exp(-p*x)',pLo=0,pHi=3,samples=[21,41,81][i%3]),fixed('exp(-x)')],[fun(xc),np.exp(-xc)],'bounded')
# Exact expectations for rank deficiency and expression-domain boundaries.
for i in range(35):
    n=int(rng.integers(3,15)); x=np.linspace(1,2,n); y=2*x; xc=np.array([0,3]); add(np.c_[x,y],xc,[model('custom',bases=['x','2*x']),fixed('2*x')],[None,2*xc],'rank')
# challenge extrapolation singular at x=0; other candidate defined
for i in range(35):
    x=np.linspace(1,2,5); y=1/x; xc=np.array([0,-1]); add(np.c_[x,y],xc,[fixed('1/x'),model('linear')],[[None,-1],None],'domain')
js='''import {freezePlan,restoreSnapshot,evaluateOutcome} from "../../../mathematical-engine/models/model-studio.mjs";import fs from 'node:fs'; const inputs=JSON.parse(fs.readFileSync(0,'utf8'));let out=inputs.map(s=>{try{let p=freezePlan(s);let o=p.spec.challenge.map(x=>[x,0]).reverse();let r=evaluateOutcome(p,o);return {p,r,replay:JSON.stringify(restoreSnapshot(JSON.parse(JSON.stringify(p))))===JSON.stringify(p)}}catch(e){return {error:e.message}}});console.log(JSON.stringify(out));'''
res=subprocess.run(['node','--input-type=module','-e',js],input=json.dumps(specs),capture_output=True,text=True,cwd=HERE,check=True); vals=json.loads(res.stdout); failures=[]; count=collections.Counter(); checks=collections.Counter(); worst=collections.defaultdict(float)
for index,(s,rr,v,tag) in enumerate(zip(specs,refs,vals,tags)):
    count[tag]+=1
    def fail(reason,**extra):failures.append(dict(index=index,tag=tag,reason=reason,spec=s,actual=v,**extra))
    if 'error' in v: fail('freeze unexpected',error=v['error']);continue
    if not v['replay']:fail('roundtrip changed');continue
    checks['roundtrip']+=1
    for j,(expected,actual) in enumerate(zip(rr,v['p']['candidates'])):
        if expected is None:
            if tag=='rank':
                checks['rank rejection']+=1
                if actual['status']!='unresolved':fail('rank incorrectly accepted',candidate=j)
            continue
        for k,(a,e) in enumerate(zip(actual['predictions'],expected)):
            checks['predictions']+=1
            if e is None:
                if a is not None: fail('singularity not rejected',candidate=j,point=k)
                continue
            if a is None: fail('prediction unexpectedly unresolved',candidate=j,point=k,expect=float(e));continue
            scale=max(abs(float(e)),max(abs(float(t)) for t in expected if t is not None),1e-100);err=abs(a-e)/scale;worst[tag]=max(worst[tag],err)
            if err>(3e-7 if tag=='bounded' else 3e-9):fail('reference mismatch',candidate=j,point=k,expect=float(e),error=float(err))
        if all(p is not None for p in actual['predictions']):
            a=np.array(actual['predictions']);r=v['r']['results'][j]['score'];scale=max(np.max(abs(a)),1e-100);expectedrmse=scale*np.sqrt(np.mean((a/scale)**2));checks['outcome RMSE']+=1
            if abs(r['rmse']-expectedrmse)>1e-12*scale:fail('outcome RMSE mismatch',candidate=j)
report=dict(seed=912804,numpy=np.__version__,scipy=scipy.__version__,cases=dict(count),checks=dict(checks),worst_relative_to_max_predictor_scale=worst,failures=failures)
(HERE/'rerun-sweep-results.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='failures'},indent=2));print('failures',len(failures));print([(f['tag'],f['reason'],f.get('error','')) for f in failures[:12]])
