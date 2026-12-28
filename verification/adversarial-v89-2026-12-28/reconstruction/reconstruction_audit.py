import os
"""Independent SVD/QR, partition leakage and candidate enumeration audit of public v89."""
import json, subprocess, pathlib, itertools, math
import numpy as np
from scipy.linalg import qr
D=pathlib.Path(__file__).resolve().parent
R=pathlib.Path(os.environ.get('OMRL_BASELINE',D.parents[2])).resolve()
seed=202612281808
rng=np.random.default_rng(seed)
cases=[]
references=[]
def add(name,x,terms,A,target,roles,maxterms):
 s={'variables':['x','y','z'][:x.shape[1]],'terms':terms,'rows':np.column_stack((x,target)).tolist(),'roles':roles,'maxTerms':maxterms}
 cases.append(s);references.append((name,A,target,np.array(roles)=='training'))
for i in range(100):
 n=int(rng.integers(12,28));p=int(rng.integers(3,8));x=rng.uniform(.2,2,(n,3))*rng.choice([-1,1],(n,3))
 terms=['1','x','y','z','x*y','y*z','x^2','z^2'][:p]
 a,b,c=x.T;B=np.column_stack((np.ones(n),a,b,c,a*b,b*c,a*a,c*c))[:,:p]
 exponents=rng.choice([-90,-45,0,45,90],p);A=B*10.**exponents
 terms=[t if e==0 else f'1e{e}*({t})' for t,e in zip(terms,exponents)]
 normal=A/np.max(np.abs(A),axis=0);mag=[1e-90,1e-20,1,1e20,1e90][i%5]
 target=mag*(normal@rng.normal(size=p)+rng.normal(0,.03,n))
 roles=np.where(rng.random(n)<.7,'training','holdout').tolist();roles[:3]=['training','training','holdout']
 add('mixed_scales',x,terms,A,target,roles,min(p,4))
for i in range(72):
 n=18;x=rng.uniform(.5,2,(n,3))*rng.choice([-1,1],(n,3));a,b,c=x.T
 e=[0,1e-14,1e-12,1e-10,1e-8,1e-6,1e-4,1e-2][i%8]
 A=np.column_stack((a,a+e*b,c,np.ones(n)));terms=['x',f'x+{e}*y','z','1'];target=2*a-.4*b+1.2*c
 roles=['holdout' if j%4==0 else 'training' for j in range(n)]
 add('near_dependence',x,terms,A,target,roles,4)
for i in range(30):
 n=12;x=rng.uniform(.5,2,(n,3))*rng.choice([-1,1],(n,3));a,b,c=x.T
 A=np.column_stack((a*1e-90,b*1e90,c));terms=['1e-90*x','1e90*y','z']
 target=np.zeros(n) if i<15 else 1e-99*(2*a-3*b+.5*c)
 roles=['holdout' if j%4==0 else 'training' for j in range(n)]
 add('zero_tiny_targets',x,terms,A,target,roles,3)
# Undefined on holdout and/or training terms checked independently.
for i in range(24):
 x=np.array([[1.],[2.],[3.],[-2.],[0.],[-1.]])
 roles=['training','training','training','holdout','holdout','holdout'] if i%2==0 else ['training','training','holdout','holdout','training','holdout']
 a=x[:,0];inv=np.divide(1,a,out=np.full_like(a,np.nan),where=a!=0)
 log=np.log(a,where=a>0,out=np.full_like(a,np.nan))
 A=np.column_stack((np.ones(len(a)),a,inv,log))
 add('undefined_domain',x,['1','x','1/x','log(x)'],A,a*2+1,roles,3)
# Large library at maximum row count (supported bounded case)
x=rng.uniform(.5,2,(500,3))*rng.choice([-1,1],(500,3));a,b,c=x.T
A=np.column_stack((np.ones(500),a,b,c,a*b,b*c,a*a,c*c))
add('row_limit',x,['1','x','y','z','x*y','y*z','x^2','z^2'],A,1-2*a+.3*b*c,['holdout' if i%5==0 else 'training' for i in range(500)],4)
src="""
import {reconstructEquations} from './mathematical-engine/models/equation-reconstruction.mjs';
import {readFileSync} from 'node:fs';
for(const s of JSON.parse(readFileSync(0,'utf8'))){
  try{const q=reconstructEquations(s);console.log(JSON.stringify(q.candidates.map(c=>({
     ids:c.termIndices,status:c.status,terms:c.terms,rank:c.rank,condition:c.condition,reason:c.reason,
     coef:c.coefficients,train:c.training,hold:c.holdout,unresolved:c.holdoutUnresolved,pred:c.rows.map(r=>r.predicted)
  }))))}catch(e){console.log(JSON.stringify({error:e.message}))}
}
"""
def run(ss):
 proc=subprocess.run(['node','--input-type=module','-e',src],cwd=R,input=json.dumps(ss),capture_output=True,text=True)
 assert proc.returncode==0,proc.stderr
 return [json.loads(l) for l in proc.stdout.splitlines()]
counts={};worst={'coefficient_scaled':0.,'prediction':0.,'metrics':0.,'condition_relative':0.}
failures=[]
def fail(name,case,c,reason,**details):
 failures.append({'category':name,'index':case,'terms':c.get('terms'),'reason':reason,**details})
for k in range(0,len(cases),16):
 group=cases[k:k+16];outputs=run(group)
 for j,(s,raw) in enumerate(zip(group,outputs,strict=True)):
  idx=k+j;name,A,target,train=references[idx]
  n=len(s['rows']);p=len(s['terms'])
  tally=counts.setdefault(name,{'plans':0,'candidates':0,'fitted':0,'rankWithheld':0,'conditionWithheld':0,'domainWithheld':0,'scalars':0,'unresolvedHoldout':0,'documentedInputRejected':0})
  tally['plans']+=1
  if isinstance(raw,dict):
   # Four randomly generated tiny targets crossed the documented lower bound.
   # Preserve and count these explicitly as successful boundary rejections.
   if np.any((np.abs(target)>0)&(np.abs(target)<1e-100)) and '10^-100' in raw.get('error',''):
    tally['documentedInputRejected']+=1
   else:fail(name,idx,{},'Unexpected engine exception',result=raw)
   continue
  exp=[list(c) for q in range(1,s['maxTerms']+1) for c in itertools.combinations(range(p),q)]
  if [c['ids'] for c in raw]!=exp:fail(name,idx,{},'Candidate enumeration mismatch')
  for cand in raw:
   tally['candidates']+=1;ids=cand['ids'];B=A[:,ids];W=B[train]
   if not np.isfinite(W).all():
    if cand['status']!='unresolved':fail(name,idx,cand,'Accepted undefined training design')
    else:tally['domainWithheld']+=1
    continue
   scale=np.max(np.abs(W),axis=0);V=np.divide(B,scale,out=np.zeros_like(B),where=scale!=0);X=V[train]
   sv=np.linalg.svd(X,compute_uv=False);tol=1e-12*max(1,np.linalg.norm(X,axis=0).max())
   rank=int((sv>tol).sum())
   if cand['status']=='unresolved':
    if rank<len(ids):
     tally['rankWithheld']+=1
    else:
     tally['conditionWithheld']+=1
     if sv[0]/sv[-1]<1e6:fail(name,idx,cand,'Withheld well-conditioned design',spectrum=sv.tolist(),engine=cand.get('reason'))
    if cand['coef'] is not None or cand['train'] is not None or cand['hold'] is not None:fail(name,idx,cand,'Withheld candidate leaked coefficients/metrics')
    continue
   tally['fitted']+=1
   if rank<len(ids):fail(name,idx,cand,'Accepted SVD rank-deficient design',spectrum=sv.tolist());continue
   _,rr,_=qr(X,mode='economic',pivoting=True);cond=np.linalg.cond(rr,np.inf)
   if cond>1.01e7:fail(name,idx,cand,'Accepted beyond condition bound',reference=cond,engine=cand['condition'])
   worst['condition_relative']=max(worst['condition_relative'],float(abs(cand['condition']-cond)/max(1,cond)))
   ys=max(np.max(np.abs(target[train])),1e-100)
   theta=np.linalg.lstsq(X,target[train]/ys,rcond=None)[0]
   coef=np.array(cand["coef"],dtype=float)*scale/ys
   ec=float(np.max(np.abs(coef-theta))/max(1,np.max(np.abs(theta))));worst['coefficient_scaled']=max(worst['coefficient_scaled'],ec)
   tally['scalars']+=len(ids)
   if ec>2e-8:fail(name,idx,cand,'Scaled SVD coefficient disagreement',relative=ec)
   finite=np.isfinite(B).all(axis=1)
   actual=np.array([np.nan if q is None else q for q in cand["pred"]],dtype=float);expected=V@theta*ys
   # Domain masks must agree; the engine may also withhold output outside documented bound.
   expected_finite=finite & np.isfinite(expected) & (abs(expected)<=1e100)
   if not np.array_equal(np.isfinite(actual),expected_finite):fail(name,idx,cand,'Prediction availability mismatch',expected=expected_finite.tolist(),actual=np.isfinite(actual).tolist())
   comparison=expected_finite & np.isfinite(actual)
   es=max(ys,np.max(np.abs(expected[comparison])) if comparison.any() else 0)
   err=float(np.max(abs(actual[comparison]-expected[comparison]))/es) if comparison.any() else 0
   worst['prediction']=max(worst['prediction'],err);tally['scalars']+=int(comparison.sum())
   if err>2e-8:fail(name,idx,cand,'SVD prediction disagreement',relative=err)
   for mask,metric in [(train,'train'),(~train,'hold')]:
    if not expected_finite[mask].all():
     tally['unresolvedHoldout']+=1
     if cand[metric] is not None:fail(name,idx,cand,'Partial data scored as full holdout')
     continue
    res=(target[mask]-expected[mask])/es
    stats=[np.linalg.norm(res)/np.sqrt(len(res)),np.mean(abs(res)),np.max(abs(res))]
    for key,val in zip(('rmse','mae','maxAbs'),stats):
     em=abs(cand[metric][key]/es-val);worst['metrics']=max(worst['metrics'],float(em));tally['scalars']+=1
     if em>2e-8:fail(name,idx,cand,'Reference metric disagreement',metric=metric,key=key,relative=float(em))
   if cand['unresolved']!=int((~expected_finite[~train]).sum()):fail(name,idx,cand,'Unresolved holdout count mismatch')
 print(min(k+16,len(cases)),'/',len(cases),flush=True)
# Permute train/holdout rows and candidate order, compare semantic coefficients.
leak={'plans':0,'candidates':0,'holdoutEdits':0,'rowPermutation':0,'termPermutation':0,'maxRelative':0.}
for i in range(12):
 s=cases[i];name,A,target,train=references[i];n=len(s['rows']);p=len(s['terms'])
 edit={**s,'rows':[r if s['roles'][j]=='training' else [*r[:-1],r[-1]*2+target[train].max()] for j,r in enumerate(s['rows'])]}
 perm=rng.permutation(n);rp={**s,'rows':[s['rows'][j] for j in perm],'roles':[s['roles'][j] for j in perm]}
 tp=rng.permutation(p);terms={**s,'terms':[s['terms'][j] for j in tp]}
 b,e,r,t=run([s,edit,rp,terms]);lookup={frozenset(c['terms']):c for c in t}
 leak['plans']+=1
 for x,y,z in zip(b,e,r):
  leak['candidates']+=1
  assert x['coef']==y['coef'] and x['train']==y['train'] and x['status']==y['status'];leak['holdoutEdits']+=1
  for candidate,key in [(z,'rowPermutation'),(lookup[frozenset(x['terms'])],'termPermutation')]:
   if x['status']!=candidate['status']:fail('permutation',i,x,'Status changed after permutation',key=key)
   elif x['status']=='fitted':
    v=np.array(x["pred"],dtype=float);w=np.array(candidate["pred"],dtype=float)
    if key=='rowPermutation':w=w[np.argsort(perm)]
    scale=max(np.max(np.abs(v)),np.max(np.abs(w)),np.max(np.abs(target)))
    dev=float(np.max(np.abs(v-w))/scale);leak['maxRelative']=max(leak['maxRelative'],dev)
    if dev>2e-8:fail('permutation',i,x,'Prediction changed after permutation',key=key,relative=dev)
   leak[key]+=1
report={'seed':seed,'threshold':2e-8,'counts':counts,'worst':worst,'leakageAndPermutation':leak,'failures':failures,'limitations':'Independent floating-point SVD and pivoted QR on bounded synthetic examples; threshold is problem-relative, not a universal error certificate.'}
(D/'rerun-reconstruction_audit.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2));assert not failures
