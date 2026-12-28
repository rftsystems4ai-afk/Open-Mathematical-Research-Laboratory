import os
from fractions import Fraction as F
import random, subprocess,json,pathlib,math,collections
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[2];seed=903315;rng=random.Random(seed);inputs=[];references=[]

def r():return rng.randrange(-15,16)/10
for case in range(84):
 n=rng.randrange(2,5);m=rng.randrange(2,7);nodes=[[r(),r()] for i in range(n)]; edges=[]
 # Repeat parallel connection and reverse orientation with independently signed weights.
 for i in range(m):
  a,b=(0,1) if i<2 else (1,0) if i==2 else tuple(rng.sample(range(n),2))
  edges.append(dict(from_=a,to=b,weight=r(),state=[r(),r()]));edges[-1]['from']=edges[-1].pop('from_')
 params={'p':r(),'q':r()};time=r(); overrides={'weights':[r() for e in edges],'parameters':{'p':r(),'q':r()}} if case%2 else {};y=[r() for _ in range(2*(n+m))]
 spec=dict(nodeFields=['x','y'],edgeFields=['z','h'],nodes=nodes,edges=edges,parameters=params,nodeRates={'x':'p*x*x+q*y/(1+x*x)+t*x*y','y':'-q*x+p*y*y/(1+y*y)'},fluxes={'x':'w*(a_x-b_x)/(1+z*z)+p*z*a_y+t*h*b_x','y':'w*(a_y*b_x-b_y*a_x)+q*h/(1+z*z)'},edgeRates={'z':'p*(a_x+b_y)*z+w*h/(1+a_y*a_y)','h':'q*z*z+a_y*b_y+w*h*h'})
 inputs.append(dict(spec=spec,t=time,y=y,overrides=overrides));f=lambda u:F(str(u));Y=list(map(f,y));p,q=map(f,(overrides.get('parameters',params).values()));t=f(time);weights=list(map(f,overrides.get('weights',[e['weight'] for e in edges])));D=len(Y);J=[[F(0) for _ in Y] for _ in Y]
 # Analytic local Jacobian, derived independently in closed form.
 for i in range(n):
  x,v=Y[2*i:2*i+2];J[2*i][2*i]=2*p*x-2*q*v*x/(1+x*x)**2+t*v;J[2*i][2*i+1]=q/(1+x*x)+t*x;J[2*i+1][2*i]=-q;J[2*i+1][2*i+1]=2*p*v/(1+v*v)**2
 for e,edge in enumerate(edges):
  a,b=edge['from'],edge['to'];ax,ay=Y[2*a:2*a+2];bx,by=Y[2*b:2*b+2];z,h=Y[2*n+2*e:2*n+2*e+2];w=weights[e];cols=[2*a,2*a+1,2*b,2*b+1,2*n+2*e,2*n+2*e+1]
  dfx=[w/(1+z*z),p*z,-w/(1+z*z)+t*h,F(0),-2*w*(ax-bx)*z/(1+z*z)**2+p*ay,t*bx]
  dfy=[-w*by,w*bx,w*ay,-w*ax,-2*q*h*z/(1+z*z)**2,q/(1+z*z)]
  dez=[p*z,-2*w*h*ay/(1+ay*ay)**2,F(0),p*z,p*(ax+by),w/(1+ay*ay)]
  deh=[F(0),by,F(0),ay,2*q*z,2*w*h]
  for j,k in enumerate(cols):
   J[2*a][k]-=dfx[j];J[2*b][k]+=dfx[j];J[2*a+1][k]-=dfy[j];J[2*b+1][k]+=dfy[j];J[2*n+2*e][k]+=dez[j];J[2*n+2*e+1][k]+=deh[j]
 references.append(J)
adapter='''import fs from 'node:fs';import {prepareSystem} from './mathematical-engine/models/coupled-system.mjs';import {compile} from './mathematical-engine/parser/expression.mjs';const inputs=JSON.parse(fs.readFileSync(0,'utf8'));const cases=inputs.map(r=>prepareSystem(r.spec).exactJacobian(r.t,r.y,r.overrides));const e=compile('1/x');const checks=[e.exactPartials({x:0},[]),e.exactPartials({x:1},new Array(2)),e.exactPartials({x:1},['x','x'])];const narrow=prepareSystem({nodeFields:['x'],edgeFields:[],nodes:[[0]],edges:[],parameters:{},nodeRates:{x:'x*(1-1e20*x^2)'},fluxes:{},edgeRates:{}}).exactJacobian(0,[0]);console.log(JSON.stringify({cases,checks,narrow}));'''
result=json.loads(subprocess.check_output(['node','--input-type=module','-e',adapter],input=json.dumps(inputs),cwd=ROOT,text=True));counts=collections.Counter();failures=[]
for i,(got,ref) in enumerate(zip(result['cases'],references)):
 counts['graphs']+=1
 if not got['ok']:failures.append({'case':i,'reason':'withheld','got':got});continue
 for j,row in enumerate(ref):
  for k,v in enumerate(row):
   counts['jacobian_entries']+=1;mid=got['matrix'][j][k];lo=got['lower'][j][k];hi=got['upper'][j][k];cond=mid==float(v) and F.from_float(lo)<=v<=F.from_float(hi) and F.from_float(math.nextafter(lo,math.inf))>v and F.from_float(math.nextafter(hi,-math.inf))<v
   if not cond:failures.append({'case':i,'row':j,'col':k,'reference':str(v),'matrix':mid,'lower':lo,'upper':hi})
for i,v in enumerate(result['checks']):
 counts['invalid_key_checks']+=1
 if v['ok']:failures.append({'reason':'invalid key set accepted','index':i,'got':v})
if result['narrow']['ok'] and result['narrow']['matrix']==[[1]] and result['narrow']['lower']==[[1]] and result['narrow']['upper']==[[1]]:counts['narrow_feature_exact_positive_derivative']+=1
else:failures.append({'reason':'narrow derivative not exact +1','got':result['narrow']})
report=dict(seed=seed,counts=counts,failures=failures,invalid_key_results=result['checks'],narrow=result['narrow'],notes='Independent closed-form Fraction Jacobian; exact nearest and directed rounding for each entry, signed and parallel edges, local and dynamic edge cross-coupling, overrides, two node and two edge fields. No tolerance.')
(HERE/'rerun-graph-jacobian-audit-results.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2));raise SystemExit(bool(failures))
