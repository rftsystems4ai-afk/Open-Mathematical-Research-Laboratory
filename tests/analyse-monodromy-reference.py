"""Generic offline full spectrum and explicitly supplied projection checks."""
import importlib.util, pathlib, numpy as np
from scipy.linalg import eigvals
p=pathlib.Path('tools/analyse-monodromy.py')
spec=importlib.util.spec_from_file_location('analyse_monodromy',p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
A=np.diag([1,1,.6,.8,1.2])
# Constraint normal removes first direction; supplied neutral removes second.
r=m.analyse({'matrix':A.tolist(),'constraintNormals':[[1,0,0,0,0]],'neutralVectors':[[0,1,0,0,0]]},False)
assert r['fullSpectrum']['dimension']==5
assert r['tangent']['dimension']==4
assert r['quotient']['dimension']==3
assert np.allclose(np.sort([z[0] for z in r['quotient']['spectrum']['eigenvalues']]),[.6,.8,1.2])
assert r['quotient']['spectrum']['classification']=='outside'
# Supplying no neutral vectors does not remove a near-unit mode.
r=m.analyse({'matrix':A.tolist()},False);assert r['quotient'] is None
# Constraint-inconsistent map and non-neutral supplied vector must withhold.
B=A.copy();B[0,2]=.1
r=m.analyse({'matrix':B.tolist(),'constraintNormals':[[1,0,0,0,0]]},False);assert r['tangent']['status']=='withheld'
r=m.analyse({'matrix':A.tolist(),'neutralVectors':[[0,0,1,0,0]]},False);assert r['neutral']['status']=='withheld' and r['quotient'] is None
r=m.analyse({'matrix':A.tolist(),'constraintNormals':[[1,0,0,0,0],[1,0,0,0,0]]},False);assert r['tangent']['status']=='withheld'
r=m.analyse({'result':{'status':'computed','returnMap':{'fine':A.tolist(),'estimatedEntrySensitivity':np.zeros_like(A).tolist()}}},False);assert r['fullSpectrum']['dimension']==5
try:m.analyse({'result':{'status':'withheld','returnMap':{'fine':A.tolist()}}},False);raise AssertionError('withheld envelope accepted')
except ValueError:pass
# Full 64-dimensional spectral reference, independent known diagonal.
rng=np.random.default_rng(291231);D=rng.uniform(.1,1.4,64);Q,_=np.linalg.qr(rng.normal(size=(64,64)));B=Q@np.diag(D)@Q.T
r=m.analyse(B.tolist(),False);v=sorted(x[0] for x in r['fullSpectrum']['eigenvalues'])
assert np.max(abs(np.array(v)-np.sort(D)))<1e-10
for raw in ['{"matrix":[[1e-999]]}','{"matrix":[[9007199254740993]]}','{"matrix":[[1]],"matrix":[[2]]}']:
    try:m.parse_input(raw);raise AssertionError('Unsafe JSON accepted')
    except ValueError:pass
assert m.parse_input('{"matrix":[[1.0]]}')['matrix']==[[1.0]]
assert m.analyse({'result':{'result':{'status':'computed','spectralEligibility':'numerical-autonomous-diagnostic','returnMap':{'fine':A.tolist()}}}},False)['fullSpectrum']['dimension']==5
try:m.analyse({'result':{'status':'computed','spectralEligibility':'withheld-nonautonomous','returnMap':{'fine':A.tolist()}}},False);raise AssertionError('Unsafe nonautonomous envelope accepted')
except ValueError:pass
print('8 generic offline spectrum, envelope, constraint and quotient reference gates passed')
