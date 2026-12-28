import os
import json, subprocess, sys, math, random, itertools
from pathlib import Path
from fractions import Fraction
from collections import defaultdict
import numpy as np
from scipy.integrate import solve_ivp
from scipy.linalg import expm
seed=291227
rng=np.random.default_rng(seed);pr=random.Random(seed)
root=Path(os.environ['OMRL_BASELINE']).resolve()
candidate=Path(__file__).resolve().parents[3]
cases=[];refs=[]
def add(kind,data,ref):cases.append({'kind':kind,**data});refs.append(ref)
def make_sys(n,edges,nodes,nodeRates,edgeRates,fluxes,params, nf=['u','v'],ef=['g','h']):
    return {'nodeFields':nf,'edgeFields':ef,'nodes':nodes,'edges':edges,'parameters':params,'nodeRates':nodeRates,'edgeRates':edgeRates,'fluxes':fluxes}
def independent_rhs(n,edges,weights,k,c,nonlinear,t,y):
    z=y[:2*n].reshape(n,2);q=y[2*n:].reshape(len(edges),2);r=np.zeros_like(z);s=np.zeros_like(q)
    r[:,0]=-k*z[:,0]+.2*z[:,1]+.1*t
    r[:,1]=-.4*z[:,1]+c*z[:,0]
    for i,(a,b) in enumerate(edges):
        du=z[a,0]-z[b,0];dv=z[a,1]-z[b,1];g,h=q[i];w=weights[i]
        Fu=w*(g*du if nonlinear else .7*du+.1*g)
        Fv=w*(.3*dv+.2*h)
        r[a,0]-=Fu;r[b,0]+=Fu;r[a,1]-=Fv;r[b,1]+=Fv
        s[i]=[.2*(du**2 if nonlinear else du)-.4*g+.1*t,.1*(z[a,1]+z[b,1])-.3*h]
    return np.r_[r.ravel(),s.ravel()]
def discrete(rhs,y,T,N,method):
    y=np.array(y,float);h=T/N
    for i in range(N):
        t=T*i/N;end=T*(i+1)/N;a=rhs(t,y)
        if method=='heun':
            b=rhs(end,y+h*a);y=y+h*(a+b)/2
        else:
            b=rhs(t+h/2,y+h*a/2);c=rhs(t+h/2,y+h*b/2);d=rhs(end,y+h*c);y=y+h*(a+2*b+2*c+d)/6
    return y
for i in range(100):
    n=int(rng.integers(2,5));m=int(rng.integers(0,5))
    pairs=[tuple(map(int,rng.choice(n,2,replace=False))) for _ in range(m)]
    init=rng.uniform(-1,1,(n,2));edgeinit=rng.uniform(.1,.8,(m,2));baseweights=rng.uniform(-1.5,1.5,m);weights=baseweights*rng.uniform(.7,1.3,m)
    k=float(rng.uniform(.1,.9));c=float(rng.uniform(-.4,.4));params={'k':k/2,'c':c/2}
    nonlinear=i%2==0
    spec=make_sys(n,[dict(from_=a,to=b,weight=float(w),state=x.tolist()) for (a,b),w,x in zip(pairs,baseweights,edgeinit)],init.tolist(),
      {'u':'-k*u+0.2*v+0.1*t','v':'-0.4*v+c*u'},{'g':'0.2*(a_u-b_u)^2-0.4*g+0.1*t' if nonlinear else '0.2*(a_u-b_u)-0.4*g+0.1*t','h':'0.1*(a_v+b_v)-0.3*h'},
      {'u':'w*g*(a_u-b_u)' if nonlinear else 'w*(0.7*(a_u-b_u)+0.1*g)','v':'w*(0.3*(a_v-b_v)+0.2*h)'},params)
    for e in spec['edges']:e['from']=e.pop('from_')
    T=float(rng.uniform(.05,.4));N=int(rng.integers(8,25));method='rk4' if i%2 else 'heun';interval=int(rng.integers(1,N+1))
    y=np.r_[init.ravel(),edgeinit.ravel()];rhs=lambda t,y:independent_rhs(n,pairs,weights,k,c,nonlinear,t,y)
    reference=discrete(rhs,y,T,N,method);fine=discrete(rhs,y,T,2*N,method);truth=solve_ivp(rhs,(0,T),y,method='DOP853',rtol=1e-12,atol=1e-13).y[:,-1]
    add('general_graph',{'spec':spec,'profile':'headless' if i%3==0 else 'browser','options':dict(duration=T,steps=N,method=method,sampleEvery=interval,weights=weights.tolist(),parameters={'k':k,'c':c}),'rhsTime':.123}, {'rhs':rhs(.123,y),'coarse':reference,'fine':fine,'truth':truth,'N':N,'T':T,'interval':interval,'n':n})
# Constant fluxes, exactly conserved incidence sums; adversarial order and cancellation.
for i in range(60):
    exponent=pr.randint(20,95);big=float(10**exponent);small=float(pr.choice([-7,-3,1,2,5]))
    w=[big,small,-big]
    if i%3==0:w += [big/2,-big/2,small/4]
    pr.shuffle(w)
    n=len(w)+1
    spec=make_sys(n,[{'from':j+1,'to':0,'weight':v,'state':[]} for j,v in enumerate(w)],[[0]]*n,{}, {},{'u':'w'}, {},['u'],[])
    expected=np.array([math.fsum(w),*[-v for v in w]])
    add('cancellation',{'spec':spec,'profile':'browser','options':dict(duration=1,steps=1,method='rk4' if i%2 else 'heun',sampleEvery=1),'rhsTime':0}, {'rhs':expected,'coarse':expected,'fine':expected,'truth':expected})
# Stable linear systems, PRNG campaign and replay.
def mulberry(seed):
    a=seed&0xffffffff
    while True:
        a=(a+0x6d2b79f5)&0xffffffff;t=((a^(a>>15))*(1|a))&0xffffffff
        t=(t ^ ((t+(((t^(t>>7))*(61|t))&0xffffffff))&0xffffffff))&0xffffffff
        u=(t^(t>>14))&0xffffffff
        yield (u+.5)/4294967296
def matrix(n,pairs,w):
    A=-.2*np.eye(n)
    for (a,b),q in zip(pairs,w):A[a,a]-=q;A[b,b]-=q;A[a,b]+=q;A[b,a]+=q
    return A
for i in range(22):
    n=int(rng.integers(2,5));m=int(rng.integers(1,5));pairs=[tuple(map(int,rng.choice(n,2,replace=False))) for _ in range(m)]
    w=rng.uniform(.1,1.8,m);y=rng.uniform(-1,1,n)
    spec=make_sys(n,[{'from':a,'to':b,'weight':float(v),'state':[]} for (a,b),v in zip(pairs,w)],[[float(x)] for x in y],{'u':'-0.2*u'},{},{'u':'w*(a_u-b_u)'},{},['u'],[])
    T=float(rng.uniform(.1,.3));N=int(rng.integers(8,18));s=int(rng.integers(0,2**32,dtype=np.uint64));trials=5;rad=.2 if i%3 else 0;irad=.03 if i%4 else 0;threshold=.03;method='rk4' if i%2 else 'heun';refine=i%3!=1
    opts={'duration':T,'steps':N,'method':method,'seed':s,'trials':trials,'weightRelative':rad,'initialAbsolute':irad,'threshold':threshold,'positiveWeights':True,'refine':refine,'refinementTolerance':1e-3}
    def solve(ww,yy):
        A=matrix(n,pairs,ww);F=lambda t,z:A@z
        coarse=discrete(F,yy,T,N,method);fine=discrete(F,yy,T,2*N,method) if refine else coarse
        return coarse,fine,np.linalg.norm(fine-coarse),expm(T*A)@yy
    base=solve(w,y);random0=mulberry(s);runs=[]
    for j in range(trials):
        wd=np.array([2*next(random0)-1 for _ in w]);yd=np.array([2*next(random0)-1 for _ in y]);ww=w*(1+rad*wd);yy=y+irad*yd;sol=solve(ww,yy);d=float(np.linalg.norm(sol[1]-base[1]));diag=base[2]+sol[2] if refine else 0
        status='withheld' if (base[2]>1e-3 or sol[2]>1e-3 or (any(ww!=w) or any(yy!=y)) and diag>0 and abs(d-threshold)<=diag) else ('within-threshold' if d<=threshold else 'exceeds-threshold')
        runs.append((wd,yd,ww,yy,sol,d,status))
    add('campaign',{'spec':spec,'options':opts},{'base':base,'runs':runs})
# Extreme subnormal slopes; independently rounded exact binary64 products.
for j,rate in enumerate([5e-324,1e-323,1.5e-323,2e-323,5e-323,1e-320,1e-310]):
    for method in ['heun','rk4']:
        T=10**pr.randint(3,6);expected=float(Fraction(rate)*Fraction(T))
        spec=make_sys(1,[],[[0]],{'u':str(rate)},{},{},{},['u'],[])
        add('subnormal',{'spec':spec,'profile':'browser','options':dict(duration=T,steps=1,method=method,sampleEvery=1),'rhsTime':0},{'rhs':np.array([rate]),'coarse':np.array([expected]),'fine':np.array([expected]),'truth':np.array([expected])})
# Worktree-independent local import version identity; no public writes.
driver=r"""
import fs from 'node:fs';
const base=process.argv[1]+'/mathematical-engine/models/';
const {prepareSystem,integrate,compareRefinement}=await import(base+'coupled-system.mjs?v=89');
const {runPerturbationCampaign}=await import(base+'system-perturbation.mjs?v=89');
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(c=>{try{
 const s=prepareSystem(c.spec,{profile:c.profile??'browser'});
 if(c.kind==='campaign'){
  const x=runPerturbationCampaign(s,c.options),y=runPerturbationCampaign(s,c.options);
  return {value:x,replay:JSON.stringify(x)===JSON.stringify(y)};
 }
 const ov={};if(c.options.weights!==undefined)ov.weights=c.options.weights;if(c.options.parameters!==undefined)ov.parameters=c.options.parameters;
 return {value:{rhs:s.rhs(c.rhsTime,s.initial,ov),refinement:compareRefinement(s,c.options)}};
}catch(e){return {error:e.message}}})));
"""
def maxrel(a,b):return float(np.max(np.abs(np.asarray(a)-np.asarray(b))/np.maximum(1,np.abs(b))))
def compare(mode,path):
    raw=subprocess.run(['node','--input-type=module','-e',driver,str(path)],input=json.dumps(cases),text=True,capture_output=True,check=True)
    results=json.loads(raw.stdout);stats=defaultdict(lambda:dict(pass_count=0,wrong=0,withheld=0,max_discrete_error=0.,max_continuum_error=0.));failures=[]
    for idx,(q,r,ref) in enumerate(zip(cases,results,refs)):
        kind=q['kind'];c=stats[kind]
        if 'error' in r:
            c['withheld']+=1;failures.append(dict(index=idx,kind=kind,status='withheld',error=r['error'],case=q));continue
        v=r['value'];error=0.;cont=0.;ok=True
        if kind=='campaign':
            ok=r['replay'] and len(v['runs'])==len(ref['runs'])
            error=maxrel(v['baseline']['final'],ref['base'][1]);cont=maxrel(v['baseline']['final'],ref['base'][3])
            for rec,(wd,yd,ww,yy,sol,d,status) in zip(v['runs'],ref['runs']):
                ok=ok and np.array_equal(rec['weightDraws'],wd) and np.array_equal(rec['initialDraws'],yd) and rec['status']==status and rec['final'] is not None
                if rec['final'] is not None:
                    error=max(error,maxrel(rec['weights'],ww),maxrel(rec['initial'],yy),maxrel(rec['final'],sol[1]),abs(rec['finalDistance']-d))
                    cont=max(cont,maxrel(rec['final'],sol[3]))
            ok=ok and error<1e-9
        else:
            coarse=v['refinement']['coarse'];fine=v['refinement']['fine']
            if kind=='subnormal':
                ok=v['rhs'][0]==ref['rhs'][0] and coarse['final'][0]==ref['coarse'][0] and abs(fine['final'][0]-ref['fine'][0])<=math.ulp(ref['fine'][0]);error=abs(coarse['final'][0]-ref['coarse'][0])/max(abs(ref['coarse'][0]),5e-324)
            else:
                error=max(maxrel(v['rhs'],ref['rhs']),maxrel(coarse['final'],ref['coarse']),maxrel(fine['final'],ref['fine']))
                cont=maxrel(fine['final'],ref['truth']);ok=error<1e-9
            ok=ok and coarse['times']==fine['times']
        c['max_discrete_error']=max(c['max_discrete_error'],error);c['max_continuum_error']=max(c['max_continuum_error'],cont)
        if ok:c['pass_count']+=1
        else:
            c['wrong']+=1;failures.append(dict(index=idx,kind=kind,status='wrong',error=error,case=q,result=v))
    report={'mode':mode,'seed':seed,'cases':len(cases),'summary':dict(stats),'failures':failures}
    Path('rerun-'+mode+'-crosscheck.json').write_text(json.dumps(report,indent=2))
    print(json.dumps({'mode':mode,'cases':len(cases),'summary':dict(stats),'failures':len(failures)},indent=2),flush=True)
for mode,path in [('baseline',root),('candidate',candidate)]:
    if len(sys.argv)<2 or sys.argv[1]==mode:compare(mode,path)
