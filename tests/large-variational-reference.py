"""Generic synthetic 136-coordinate projected graph and tangent spectrum reference."""
from pathlib import Path
import tempfile,subprocess,json,numpy as np,sys
from scipy.linalg import expm
root=Path(__file__).resolve().parents[1];N=34;n=4*N
fields=['u','v','a','b']
spec={'nodeFields':fields,'edgeFields':[],'nodes':[[0,0,0,0] for _ in range(N)],
      'edges':[{'from':i,'to':(i+1)%N,'weight':1,'state':[]} for i in range(N)],'parameters':{'k':.1},
      'nodeRates':{'u':'-u','v':'-2*v','a':'-.5*a','b':'-3*b'},'edgeRates':{},'fluxes':{'u':'k*w*(a_u-b_u)'},'projectedFields':['u','v']}
opts={'period':1,'steps':40,'closureTolerance':1e-9,'mapTolerance':1e-5}
req={'type':'coupled','profile':'headless','spec':spec,'action':'variational','options':opts}
run=subprocess.run(['node','tools/run-research.mjs'],input=json.dumps(req),text=True,capture_output=True,cwd=root,check=True)
env=json.loads(run.stdout);result=env['result']['result'];assert result['status']=='computed',result.get('reason')
A=np.zeros((n,n));P=np.eye(N)-np.ones((N,N))/N;L=2*np.eye(N)-np.roll(np.eye(N),1,axis=1)-np.roll(np.eye(N),-1,axis=1)
for j,M in enumerate([-P-.1*L,-2*P,-.5*np.eye(N),-3*np.eye(N)]):A[np.ix_(np.arange(j,n,4),np.arange(j,n,4))]=M
F=np.array(result['returnMap']['fine']);reference=expm(A)
error=float(np.max(np.abs(F-reference)));assert error<2e-7,error
normals=np.zeros((2,n));normals[0,0::4]=1;normals[1,1::4]=1
# Matrix belongs to private generic fixture; explicitly supply both tangent normals.
env['constraintNormals']=normals.tolist();env['projectionTolerance']=1e-4
with tempfile.TemporaryDirectory() as td:
 p=Path(td)/'return.json';p.write_text(json.dumps(env))
 pr=subprocess.run([sys.executable,'tools/analyse-monodromy.py',str(p),'--no-vectors'],cwd=root,capture_output=True,text=True)
 assert pr.returncode==0,pr.stderr+pr.stdout
 spec_out=json.loads(pr.stdout)
print(json.dumps({'dimension':n,'steps':result['fineSteps'],'work':result['workUsed'],'closure':result['closure'],'max_matrix_error':error,
 'map_difference':result['returnMap']['maxDifference'],'offline_full':{k:v for k,v in spec_out['fullSpectrum'].items() if k in ['classification','spectralRadius','dimension','status']},
 'offline_tangent':{k:v for k,v in spec_out['tangent'].items() if k in ['status','dimension','invarianceResidual']},
 'tangent_spectrum':{k:v for k,v in spec_out['tangent'].get('spectrum',{}).items() if k in ['classification','spectralRadius','dimension','status']},
 'scope':'Synthetic projected linear ring, ordinary return only; numerical reference, not external certification.'},indent=2))
assert spec_out['tangent']['status']=='checked'
assert spec_out['tangent']['dimension']==n-2
