"""Independent SciPy/analytic numerical reference and adverse symmetry cases."""
import pathlib,json,subprocess,numpy as np,scipy,collections,math
from scipy.linalg import expm
from scipy.optimize import linear_sum_assignment
ROOT=pathlib.Path(__file__).resolve().parents[1];seed=913277;rng=np.random.default_rng(seed);cases=[];refs=[]
def spec(A,initial=None):
 names=['x','y','z','h'][:len(A)];return dict(nodeFields=names,edgeFields=[],nodes=[list(initial if initial is not None else np.zeros(len(A)))],edges=[],parameters={},nodeRates={k:'+'.join(f'({float(c)})*{v}' for c,v in zip(row,names) if c!=0) or '0' for k,row in zip(names,A)},fluxes={},edgeRates={})
def add(sys,options,reference=None,tag='linear',expect='computed'):
 cases.append(dict(spec=sys,options=options));refs.append((tag,reference,expect))
# Reciprocal symplectic flows, nonnormal mixed matrices, explicit reference exp(A T).
J=np.array([[0,1,0,0],[-1,0,0,0],[0,0,0,1],[0,0,-1,0]])
for i in range(22):
 B=rng.integers(-5,6,(4,4))/10;H=(B+B.T)/2;A=J@H;T=float(rng.uniform(.4,2.2));add(spec(A),dict(period=T,steps=160),expm(T*A),'reciprocal-nonnormal')
for i in range(10):
 n=3;A=rng.integers(-8,9,(n,n))/10;A+=np.eye(n)*(-1 if i%2 else .6);T=float(rng.uniform(.4,1.7));add(spec(A),dict(period=T,steps=160),expm(T*A),'ordinary-nonnormal')
for a in [-.4,.3,0]:add(spec(np.array([[a]])),dict(period=1.3,steps=100),np.array([[math.exp(a*1.3)]]),'scalar')
# Exact narrow rational derivative at zero, expected positive e despite far-side sampled slopes.
sys=spec(np.array([[1.]]));sys['nodeRates']['x']='-x*(x^2-1e-40)/(x^2+1e-40)';add(sys,dict(period=1,steps=100),np.array([[math.e]]),'narrow')
# Two radial Hopf planes; independent rotating frame analytic radial/tangential map.
S=dict(nodeFields=['x','y','z','h'],edgeFields=[],nodes=[[1,0,0,1]],edges=[],parameters={'a':.08,'b':.15,'p':.75,'q':1.3},nodeRates={'x':'a*(1-x^2-y^2)*x-p*y','y':'a*(1-x^2-y^2)*y+p*x','z':'b*(1-z^2-h^2)*z-q*h','h':'b*(1-z^2-h^2)*h+q*z'},edgeRates={},fluxes={});T=2.4;rot=[[0,1,-.75*T],[2,3,-1.3*T]];A=np.diag([math.exp(-2*.08*T),1,1,math.exp(-2*.15*T)]);opts=dict(period=T,steps=220,rotations=rot,neutralVectors=[[0,1,0,0],[0,0,1,0],[1,0,0,0],[0,0,0,0]])
add(S,opts,A,'relative-two-plane');add(S,dict(period=T,steps=220,rotations=[[0,1,-.75*T+.1],[2,3,-1.3*T]]),None,'incorrect-rotation','withheld')
# Nominal origin orbit with non-equivariant rotation: adverse pre-fix reproducer.
S2=spec(np.diag([1.,-2.]));add(S2,dict(period=1,steps=100),expm(np.diag([1.,-2.])),'non-equivariant-unrotated');add(S2,dict(period=1,steps=100,rotations=[[0,1,math.pi/2]]),None,'non-equivariant-origin','withheld')
# Long-period dimensionless scaling must not hide the same bad transformation.
Sslow=spec(np.diag([1e-6,-2e-6]));add(Sslow,dict(period=1e6,steps=100,rotations=[[0,1,math.pi/2]]),None,'non-equivariant-slow-origin','withheld')
# Nominal nonautonomous origin orbit where no forcing period exists. A genuine
# periodic coefficient cos(t) should succeed, t*x should not.
S3=spec(np.array([[1.]]));S3['nodeRates']['x']='t*x';add(S3,dict(period=1,steps=100),None,'nonperiodic-origin','withheld')
S4=spec(np.array([[1.]]));S4['nodeRates']['x']='cos(t)*x';add(S4,dict(period=2*math.pi,steps=220),None,'guarded-trig-sample','withheld');S4b=spec(np.array([[1.]]));S4b['nodeRates']['x']='cos(t+0.137)*x';add(S4b,dict(period=2*math.pi,steps=220),np.eye(1),'time-periodic-origin')
S5=spec(np.array([[1.]]));S5['nodeRates']['x']='abs(x)';add(S5,dict(period=1,steps=32),None,'nonsmooth','withheld')
adapter='''import fs from 'node:fs';import {prepareSystem} from './mathematical-engine/models/coupled-system.mjs';import {analyseVariationalReturn} from './mathematical-engine/models/variational-return.mjs';console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(c=>{try{return analyseVariationalReturn(prepareSystem(c.spec),c.options)}catch(e){return {status:'withheld',reason:e.message}}})));'''
counts=collections.Counter();groups=collections.defaultdict(collections.Counter);failures=[];worst=0.;worst_eigen=0.;adverse=[];neutral=None
for start in range(0,len(cases),6):
 results=json.loads(subprocess.check_output(['node','--input-type=module','-e',adapter],cwd=ROOT,input=json.dumps(cases[start:start+6]),text=True))
 for i,r in enumerate(results,start):
  tag,expected,status=refs[i];counts['cases']+=1;groups[tag]['cases']+=1
  if r['status']!=status:
   f=dict(tag=tag,case=cases[i],actual=r,expected_status=status);failures.append(f)
   if tag in ['non-equivariant-origin','non-equivariant-slow-origin','nonperiodic-origin']:adverse.append(f)
   continue
  if status=='withheld':counts['correct_withholds']+=1;groups[tag]['correct_withholds']+=1;continue
  counts['computed']+=1;groups[tag]['computed']+=1
  calc=np.asarray(r['returnMap']['fine']);sens=np.asarray(r['returnMap']['estimatedEntrySensitivity']);err=abs(calc-expected);counts['matrix_entries']+=expected.size;worst=max(worst,float(err.max()/max(1,abs(expected).max())))
  if not np.all(err<=sens+2e-12*np.maximum(1,abs(expected))):failures.append(dict(tag=tag,check='map sensitivity',max_error=float(err.max()),case=cases[i],actual=r))
  if r.get('spectrum',{}).get('eigenvalues') is not None:
   actual=np.array([complex(*x) for x in r['spectrum']['eigenvalues']]);reference=np.linalg.eigvals(expected);dist=abs(actual[:,None]-reference[None,:]);ii,jj=linear_sum_assignment(dist);e=max(dist[ii,jj])/max(1,max(abs(reference)));counts['eigenvalue_checks']+=len(reference);worst_eigen=max(worst_eigen,float(e))
   if e>3e-5:failures.append(dict(tag=tag,check='eigenvalue disagreement',max_error=float(e),case=cases[i],actual=r))
  if tag=='time-periodic-origin' and r.get('spectrum',{}).get('status')!='withheld':failures.append(dict(tag=tag,check='nonautonomous graph spectrum must be withheld',actual=r))
  if tag=='relative-two-plane':
   neutral=r['neutralDiagnostics'];counts['neutral_probes']+=len(neutral)
   if not (neutral[0]['relativeUnitResidual']<1e-6 and neutral[1]['relativeUnitResidual']<1e-6 and neutral[2]['relativeUnitResidual']>.1 and neutral[3]['status']=='withheld' and r['dimension']==4 and len(r['returnMap']['fine'])==4):failures.append(dict(tag=tag,check='neutral directions diagnostic',actual=r))
report=dict(seed=seed,scipy=scipy.__version__,counts=counts,groups=groups,worst_relative_entry_error=worst,worst_relative_eigenvalue_error=worst_eigen,neutral_diagnostics=neutral,adverse_symmetry_cases=adverse,failures=failures,notes='Independent expm and closed-form rotating Hopf radial map. Estimated sensitivities not certified. Known non-equivariant or non-periodic transformations must be withheld; neutral supplied vectors must not remove dimensions.')
(ROOT/'verification'/'variational-return-reference.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({**report,'failures':[{'tag':f['tag'],'check':f.get('check','status')} for f in failures],'adverse_symmetry_cases':[f['tag'] for f in adverse]},indent=2));raise SystemExit(bool(failures))
