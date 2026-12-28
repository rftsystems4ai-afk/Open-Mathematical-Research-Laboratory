"""Selected independent mathematical cross-checks, not a proof or full UI audit.
Run from any directory: python tests/reference-check.py
Requires Python, Node.js, NumPy, SciPy, SymPy. No browser runtime dependencies.
"""
import collections, fractions, itertools, json, math, pathlib, platform, random, subprocess, sys
import numpy as np
import scipy
from scipy import integrate, linalg, optimize, sparse, stats
import sympy as sp

if not __debug__: raise SystemExit('Run without Python -O; assertions are essential.')
HERE=pathlib.Path(__file__).resolve().parent
p=subprocess.Popen(['node',str(HERE/'reference-probe.mjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
results=collections.defaultdict(lambda:{'passed':0,'failed':0})
failures=[]
rng=random.Random(20261228)
F=fractions.Fraction
def run(module,file,fn,args,check,description):
    try:
        p.stdin.write(json.dumps(dict(file=file,fn=fn,args=args))+'\n');p.stdin.flush()
        response=json.loads(p.stdout.readline())
        check(response)
    except Exception as ex:
        results[module]['failed']+=1
        failures.append(dict(module=module,case=description,args=args,error=repr(ex),response=response if 'response' in locals() else None))
    else: results[module]['passed']+=1

def value(module,file,fn,args,check,description='reference comparison'):
    def checked(r):
        assert 'result' in r,r
        check(r['result'])
    run(module,file,fn,args,checked,description)
def reject(module,file,fn,args):
    def checked(r): assert 'error' in r,r
    run(module,file,fn,args,checked,'expected input rejection')
def eq(a,b): assert a==b,(a,b)
def close(a,b,atol=1e-12,rtol=1e-10):
    np.testing.assert_allclose(np.asarray(a,dtype=float),np.asarray(b,dtype=float),atol=atol,rtol=rtol)
def frac(x): return F(x['num']+'/'+x['den'])
def same(a,b): eq(frac(a),b)
def model(module,file,fn,s,check): value(module,'models/'+file+'.mjs',fn,[s],check)
def discrete(module,file,fn,s,check): value(module,'discrete/'+file+'.mjs',fn,[s],check)
x,y=sp.symbols('x y')

# Polynomial roots: SymPy exact discriminant and symbolic roots.
for a,b,c in itertools.product([-5,-1,0,1,5],repeat=3):
    poly=sp.Poly(a*x*x+b*x+c,x)
    expected=[] if poly.is_zero else sorted(float(v) for v in sp.solve(poly.as_expr(),x) if v.is_real)
    def chk(r):
        close(r['roots'],expected);eq(r['kind']=='all',poly.is_zero)
    value('explorer','polynomial/quadratic.mjs','solve',[a,b,c],chk)
# Exact rational bisection bracket against an independent SciPy root, plus a repeated and endpoint root.
for a in [2,3,5,7,11,13,17,19,23,29]:
    q=optimize.brentq(lambda v:v*v-a,0,6,xtol=1e-14)
    for steps in [0,2,10,20,40,60]:
        def chk(r):
            t=r['last'];lo,hi=F(t['lo']),F(t['hi'])
            assert lo*lo<=a<=hi*hi
            assert abs(float(t['estimate'])-q)<=float(t['error'])+1e-14
        value('roots','polynomial/bisection.mjs','bisect',[dict(coefficients=f'1,0,-{a}',lo='0',hi='6',steps=steps)],chk)
for coeff,kind in [('1,-2,1','unresolved'),('1,-3,0','exact')]:
    value('roots','polynomial/bisection.mjs','bisect',[dict(coefficients=coeff,lo='0',hi='3',steps=10)],lambda r:eq(r['last']['kind'],kind))

# Expression evaluator, finite differences, quadrature and surface partials.
for a,b,c in itertools.product([-3,0,2],repeat=3):
    expr=f'({a})*x^2+({b})*x+({c})'
    poly=a*x*x+b*x+c
    for t in [-2,.5,3]:
        value('universal','expression','',[expr,{'x':t}],lambda r:close(r['value'],float(poly.subs(x,t))))
    if a or b:
        def chk(r):
            close(r['slope'],float(sp.diff(poly,x).subs(x,1)),atol=1e-8)
            # Composite trapezoid error for a quadratic is a*(b-a)^3/(6*n^2).
            close(r['integral'],float(sp.integrate(poly,(x,-1,2)))+a*27/(6*100**2))
        value('calculus','sampling','',[expr,1,.001,-1,2,100],chk)
for a,b,c in itertools.product([-2,1,3],repeat=3):
    expr=f'({a})*x^2+({b})*y^2+({c})*x*y'
    poly=a*x*x+b*y*y+c*x*y
    def chk(r):
        close([r['value'],r['dx'],r['dy']],[float(v.subs({x:1,y:-2})) for v in (poly,sp.diff(poly,x),sp.diff(poly,y))],atol=1e-8)
    value('surface','partials','',[expr,1,-2,.001],chk)
for expr,expected in [('1/3+1/6','1/2'),('2^10','1024'),('1/7-2/7','-1/7')]:
    value('universal','expression','',[expr],lambda r:eq(r['exact'],expected))
reject('universal','expression','',['1/0',{}])

# Linear algebra: exact rank and consistency; reference numerical decompositions.
for A,b in [([[1,0],[0,1]],[3,4]),([[1,2],[2,4]],[1,2]),([[1,2],[2,4]],[1,3]),([[1,2,3],[0,2,4]],[3,4])]+[([[rng.randint(-5,5) for _ in range(3)] for _ in range(3)],[2,-1,3]) for _ in range(30)]:
    M=sp.Matrix(A);rank=M.rank();consistent=rank==M.row_join(sp.Matrix(b)).rank()
    def chk(r):
        eq(r['rank'],rank);eq(r['consistent'],consistent);eq(r['nullity'],M.cols-rank)
        if consistent:close(np.array(A)@np.array(r['solution']),b,atol=1e-9)
        else:eq(r['solution'],None)
    value('linear','linear/elimination.mjs','eliminate',[A,b],chk)
    value('linear','linear/decomposition.mjs','svd',[A,b],lambda r:close(r['singular'][:min(M.shape)],np.linalg.svd(A,compute_uv=False),atol=1e-9))
    if M.rows==M.cols and rank==M.rows:
        value('linear','linear/decomposition.mjs','lu',[A],lambda r:close(np.array(r['P'])@A,np.array(r['L'])@r['U'],atol=1e-9))
        value('linear','linear/decomposition.mjs','matrixExponential',[A,.3],lambda r:close(r['exponential'],linalg.expm(.3*np.array(A)),atol=1e-9))
        value('linear','linear/decomposition.mjs','matrixPower',[A,3],lambda r:close(r['power'],np.linalg.matrix_power(A,3),atol=1e-9))
    if M.rows>=M.cols and rank==M.cols:
        value('linear','linear/decomposition.mjs','qr',[A,b],lambda r:close(r['solution'],np.linalg.lstsq(A,b,rcond=None)[0],atol=1e-9))
    G=(np.array(A).T@A).tolist()
    value('linear','linear/decomposition.mjs','symmetricEigen',[G],lambda r:close(r['eigenvalues'],np.linalg.eigvalsh(G)[::-1],atol=1e-9))
    if M.rows>=2:
        value('linear','linear/decomposition.mjs','pca',[A,1],lambda r:close(r['variance'][:min(M.shape)],np.linalg.svd(np.array(A)-np.mean(A,axis=0),compute_uv=False)**2/(M.rows-1),atol=1e-9))

# Exact discrete counts, probability and graph properties.
for n in range(61):
    for k in [0,n//2,n]:
        value('counting','discrete/finite.mjs','counts',[n,k],lambda r:(eq(int(r['ordered']),math.perm(n,k)),eq(int(r['unordered']),math.comb(n,k))))
for n,k in [(4,2),(5,3)]:
    for mode,iterator in [('ordered',itertools.permutations),('unordered',itertools.combinations)]:
        for i,a in enumerate(iterator(range(1,n+1),k),1):
            discrete('counting','finite','selection',dict(n=n,k=k,mode=mode,position=str(i)),lambda r:eq(r['items'],list(a)))
for n,k,pct,event in itertools.product([0,1,10,60],[0,1,5,60],[0,1,50,99,100],['eq','le','ge']):
    if k>n:continue
    distribution=stats.binom(n,pct/100)
    expected={'eq':distribution.pmf(k),'le':distribution.cdf(k),'ge':distribution.sf(k-1)}[event]
    discrete('binomial','finite','binomial',dict(n=n,k=k,p=pct,event=event),lambda r:close(r['probability']['value'],expected,atol=1e-14))
for a,b,c,d in itertools.product([0,1,7],repeat=4):
    if not a+b+c+d:continue
    def chk(r):
        eq(r['independent'],a*d==b*c)
        eq(None if r['probability'] is None else frac(r['probability']),F(a,a+c) if a+c else None)
    discrete('conditional','finite','conditional',dict(a=a,b=b,c=c,d=d,given='B'),chk)
for p1,p2,s in itertools.product([0,1,25,100],[0,50,100],[0,40,100]):
    for n in [0,1,10,60]:
        T=np.array([[1-p1/100,p1/100],[p2/100,1-p2/100]])
        expected=np.array([s/100,1-s/100])@np.linalg.matrix_power(T,n)
        discrete('markov','process','processLaw',dict(mode='chain',steps=n,ab=p1,ba=p2,start=s),lambda r:close(r['rows'][-1]['mass']['value'],expected[0]))
for n,pct in itertools.product([0,1,10,60],[0,50,100]):
    discrete('markov','process','processLaw',dict(mode='walk',steps=n,ab=pct,ba=0,start=0),lambda r:close([z['mass']['value'] for z in r['rows']],stats.binom(n,pct/100).pmf(np.arange(n+1))))
for mask in range(64):
    edges=[(a,b) for i,(a,b) in enumerate(itertools.combinations(range(1,5),2)) if mask&(1<<i)]
    A=np.zeros((4,4))
    for a,b in edges:A[a-1,b-1]=A[b-1,a-1]=1
    graph=sparse.csr_matrix(A)
    dist=sparse.csgraph.shortest_path(graph,directed=False,unweighted=True,indices=0)
    comps=sparse.csgraph.connected_components(graph,directed=False)[0]
    bip=any(all(bits[a-1]!=bits[b-1] for a,b in edges) for bits in itertools.product([0,1],repeat=4))
    def chk(r):
        eq(r['distance'][1:],[int(t) if np.isfinite(t) else None for t in dist])
        eq(len(r['components']),comps);eq(r['bipartite'],bip);eq(r['cycle'],len(edges)>4-comps)
    discrete('graph','networks','network',dict(order='4',edges=','.join(f'{a}-{b}' for a,b in edges),source='1',target='4'),chk)
for a,b in itertools.product(range(4),repeat=2):
    A={str(i+1) for i in range(2) if a&(1<<i)};B={str(i+1) for i in range(2) if b&(1<<i)}
    for op,expected in [('union',A|B),('intersection',A&B),('exclusive',A^B),('onlyA',A-B)]:
        discrete('sets','sets','sets',dict(universe='1,2',a=','.join(sorted(A)),b=','.join(sorted(B)),operation=op),lambda r:eq(set(r['result']),expected))
for left,right,expected in [('A -> B','!A | B',-1),('!(A & B)','!A | !B',-1),('A & B','A | B',1),('A | !A','1',-1)]:
    discrete('logic','logic','truth',dict(left=left,right=right),lambda r:eq(r['first'],expected))

# Reference integration, ODE, PDE, spectra, probability, geometry.
for family,m,d,t in itertools.product(['normal','uniform','exponential','poisson'],[-3,0,3],[1,4],[-6,0,3,12]):
    rv={'normal':stats.norm(loc=m,scale=d),'uniform':stats.uniform(loc=m,scale=d),'exponential':stats.expon(loc=m,scale=d),'poisson':stats.poisson(mu=d,loc=m)}[family]
    model('distributions','statistics','distribution',dict(family=family,offset=m,scale=d,threshold=t),lambda r:close([r['lower'],r['upper'],r['mean'],r['variance']],[rv.cdf(t),rv.sf(t),rv.mean(),rv.var()],atol=1e-13))
for n,k,pct,alpha in [(n,k,p,a) for n in [1,5,20,60] for k in [0,n//2,n] for p in [0,1,50,99,100] for a in [1,5,20]]:
    rv=stats.binom(n,pct/100)
    lo=0 if k==0 else stats.beta.ppf(alpha/200,k,n-k+1)
    hi=1 if k==n else stats.beta.ppf(1-alpha/200,k+1,n-k)
    def chk(r):
        close(r['pvalue']['value'],min(1,2*min(rv.cdf(k),rv.sf(k-1))),atol=1e-14)
        l,h=r['interval'];assert l<=lo+1e-14 and h>=hi-1e-14 and lo-l<=1.000001e-8 and h-hi<=1.000001e-8
    model('testing','statistics','inference',dict(n=n,k=k,p=pct,alpha=alpha),chk)
for name,poly in [('linear',2*x-1),('cubic',x**3-x),('quartic',x**4),('absolute',sp.Abs(x))]:
    for l,r,n in itertools.product([-3,0,3],[-3,0,3],[1,5,20]):
        exact=F(str(sp.integrate(poly,(x,l,r))))
        def chk(z):
            eq(F(z['exact']['exact']),exact)
            h=F(r-l,2*n); a=F(l); f=lambda t:F(str(poly.subs(x,sp.Rational(t.numerator,t.denominator))))
            mid=h*sum(f(a+(j+F(1,2))*h) for j in range(2*n))
            trap=h*(F(1,2)*(f(a)+f(F(r)))+sum(f(a+j*h) for j in range(1,2*n)))
            simp=h/3*(f(a)+f(F(r))+sum((4 if j%2 else 2)*f(a+j*h) for j in range(1,2*n)))
            for row,expected in zip(z['results'],[mid,trap,simp]):
                eq(F(row['value']['exact']),expected);eq(F(row['error']),abs(expected-exact))
        model('quadrature','analysis','quadrature',dict(curve=name,left=l,right=r,pairs=n,method='simpson'),chk)
for name,y0,r,T,n in itertools.product(['growth','decay','logistic','relax'],[1,5,10],[0,.5,1],[1,6],[120]):
    fun={'growth':lambda t,y:r*y,'decay':lambda t,y:-r*y,'logistic':lambda t,y:r*y*(1-y/10),'relax':lambda t,y:r*(5-y)}[name]
    ts=np.linspace(0,T,n+1)
    ref=integrate.solve_ivp(fun,[0,T],[y0],t_eval=ts,method='DOP853',rtol=1e-12,atol=1e-13).y[0]
    def chk(z):
        close([v['reference'] for v in z['rows']],ref,atol=2e-9,rtol=2e-10)
        close([v['rk'] for v in z['rows']],ref,atol=2e-5,rtol=1e-5)
    model('ode','dynamics','ode',dict(model=name,initial=y0,rate=r,duration=T,steps=n),chk)
for k,c,x0,v0 in itertools.product([1,4],[0,2,4,6],[-3,1],[-1,2]):
    A=np.array([[0,1],[-k,-c]])
    ref=np.array([linalg.expm(A*t)@[x0,v0] for t in [0,1,5,10]])
    model('phase','dynamics','phase',dict(k=k,c=c,x=x0,v=v0,time=5),lambda r:close([[r['rows'][i]['x'],r['rows'][i]['v']] for i in [0,50,250,500]],ref,atol=1e-10))
for k,r,n,m in itertools.product([1,3,7],[.1,.5],[8,16,32,64],[0,1,100]):
    L=np.diag(np.full(n-1,1-2*r))+np.diag(np.full(n-2,r),1)+np.diag(np.full(n-2,r),-1)
    initial=np.sin(np.pi*k*np.arange(1,n)/n)
    expected=np.linalg.matrix_power(L,m)@initial
    model('heat','evolution','heat',dict(mode=k,ratio=r,steps=m,mesh=str(n)),lambda z:close([t['v'] for t in z['rows']],[0,*expected,0],atol=1e-12))
for f,g,a in itertools.product([0,1,5,16,31,32],[0,1,5,16,31,32],[-2,0,2]):
    signal=np.cos(2*np.pi*f*np.arange(32)/32)+a*np.cos(2*np.pi*g*np.arange(32)/32)
    spec=np.fft.fft(signal)/32
    model('spectrum','transforms','transform',dict(frequency=f,other=g,amplitude=a,bin=0),lambda r:(close([b['re'] for b in r['bins']],spec.real),close([b['im'] for b in r['bins']],spec.imag)))
for power,linear,constant,degree in itertools.product([0,2,6],[-2,2],[-2,2],[0,3,6]):
    # Independent symbolic polynomial projection on [-1,1].
    f=x**power+linear*x+constant
    approximation=sum(sp.integrate(f*sp.legendre(j,x),(x,-1,1))*(2*j+1)*sp.legendre(j,x)/2 for j in range(degree+1))
    e=sp.integrate((f-approximation)**2,(x,-1,1))
    model('projection','transforms','projection',dict(power=power,linear=linear,constant=constant,degree=degree),lambda r:eq(F('/'.join(r['error'])),F(str(e))))
for a,b,angle in itertools.product([1,4],[1,4],[0,45,90,180,360]):
    t=np.deg2rad(angle);speed=np.hypot(a*np.sin(t),b*np.cos(t))
    model('curvature','planes','curvature',dict(a=a,b=b,angle=angle),lambda r:close([r['p']['x'],r['p']['y'],r['p']['kappa']],[a*np.cos(t),b*np.sin(t),a*b/speed**3]))
for m,xx,yy in itertools.product(['square','inverse','rotate','conjugate'],[-3,0,1],[-2,0,3]):
    if m=='inverse' and xx==yy==0:continue
    z=complex(xx,yy);w={'square':lambda:z*z,'inverse':lambda:1/z,'rotate':lambda:1j*z,'conjugate':z.conjugate}[m]()
    model('complex','planes','complex',dict(map=m,x=xx,y=yy),lambda r:close(r['image'],[w.real,w.imag]))
reject('complex','models/planes.mjs','complex',[dict(map='inverse',x=0,y=0)])
for a,b,c,d in itertools.product([-3,0,3],repeat=4):
    M=np.array([[a,b],[c,d]])
    model('vector','planes','field',dict(a=a,b=b,c=c,d=d,x=1,y=-2,radius=3),lambda r:(close(r['selected'],M@[1,-2]),eq(r['div'],a+d),eq(r['curl'],c-b),eq(r['flux'],9*(a+d)),eq(r['circulation'],9*(c-b))))
for pts in [[(0,0),(3,0),(0,4)],[(0,0),(3,3),(6,6)],[(4,4),(4,4),(5,5)],[(1,2),(4,6),(9,3)]]:
    expected=abs(np.linalg.det(np.array(pts[1:])-pts[0]))/2
    s=dict(zip(['ax','ay','bx','by','cx','cy'],sum((list(v) for v in pts),[])),construction='sides')
    model('geometry','geometry','triangle',s,lambda r:close(r['area'],expected))
for n in range(1,121):
    model('integers','structures','integers',dict(n=n,divisor=7),lambda r:(eq(r['divisors'],sp.divisors(n)),eq(r['primes'],int(sp.primepi(n)))))
for n in range(2,13):
    model('residues','algebra','residues',dict(modulus=n,left=3,right=5,operation='multiply'),lambda r:(eq(r['units'],[j for j in range(n) if math.gcd(j,n)==1]),eq(r['field'],bool(sp.isprime(n)))))
# Remaining finite structure and evolution calculations: independent enumerations/invariants.
for f in range(64):
    U=frozenset(range(3)); subsets=[frozenset(i for i in range(3) if mask&(1<<i)) for mask in range(8)]
    op={subsets[0],subsets[7]}|{subsets[i] for i in range(1,7) if f&(1<<(i-1))}
    while True:
        new=op|{a|b for a in op for b in op}|{a&b for a in op for b in op}
        if new==op:break
        op=new
    model('topology','structures','topology',dict(family=f,subset=3),lambda r:eq([v['open'] for v in r['rows']],[a in op for a in subsets]))
for a,b in itertools.product(range(8),repeat=2):
    # Independent square vertices and coordinate transformations (reflection across horizontal axis).
    v=np.array([[1,1],[-1,1],[-1,-1],[1,-1]])
    R=np.array([[0,-1],[1,0]]);S=np.diag([1,-1])
    transforms=[np.linalg.matrix_power(R,i%4)@(S if i>=4 else np.eye(2,dtype=int)) for i in range(8)]
    C=transforms[b]@transforms[a]
    expected=next(i for i,M in enumerate(transforms) if np.array_equal(C,M))
    model('symmetry','algebra','symmetry',dict(firstOp=a,secondOp=b),lambda r:eq(r['result'],expected))
for a,b,c,goal in itertools.product([-4,0,4],[-8,0,8],[-5,5],['min','max']):
    cand=[-4,4]+([-b/(2*a)] if a and abs(b/(2*a))<4 else [])
    expected=(min if goal=='min' else max)(a*t*t+b*t+c for t in cand)
    model('optimisation','analysis','optimum',dict(a=a,b=b,c=c,probe=1,goal=goal),lambda r:close([t['y']['value'] for t in r['winners']],[expected]*len(r['winners'])))
for a,b,rate in itertools.product([1,3],[1,3],[.1,.5,1]):
    H=np.array([[(a+b)/2,(a-b)/2],[(a-b)/2,(a+b)/2]])
    expected=np.linalg.matrix_power(np.eye(2)-rate*H,12)@[2,-1]
    model('descent','evolution','descent',dict(a=a,b=b,x=2,y=-1,rate=rate,steps=12),lambda r:close([r['rows'][-1]['x'],r['rows'][-1]['y']],expected))
for rate,seed in itertools.product([0,1,2,3,4],[0,.25,.5,1]):
    # Only short orbits: long chaotic trajectories are sensitive to rounding.
    t=F(str(seed)); values=[float(t)]
    for i in range(8):t=rate*t*(1-t);values.append(float(t))
    model('chaos','dynamics','orbit',dict(rate=rate,seed=seed,steps=8),lambda r:close([z['x'] for z in r],values,atol=1e-10))
for wave,terms in itertools.product(['square','saw','triangle'],[1,5,20]):
    def target(t):
        return {'square':1 if t>0 else -1,'saw':t/np.pi,'triangle':2*np.arcsin(np.sin(t))/np.pi}[wave]
    ns=list(range(1,terms+1)) if wave=='saw' else list(range(1,2*terms,2))
    expected=[integrate.quad(lambda t:target(t)*np.sin(n*t)/np.pi,-np.pi,np.pi,points=[-np.pi/2,0,np.pi/2],epsabs=1e-12)[0] for n in ns]
    model('fourier','fourier','fourier',dict(wave=wave,terms=terms,cycles=1,amplitude=1,phase=0),lambda r:close([v[1] for v in r['harmonics']],expected,atol=1e-11))
for seed in [1,2,17,100]:
    def chk(r):
        state=seed; hits=0;m=2147483647
        for row in r['rows']:
            state=pow(16807,row['i']*2-1,m)*seed%m;v=pow(16807,row['i']*2,m)*seed%m
            inside=state*state+v*v<=m*m
            hits+=inside;eq(int(row['u']),state);eq(int(row['v']),v);eq(row['inside'],inside)
        eq(r['hits'],hits);close(r['estimate'],4*hits/len(r['rows']))
    model('monte','evolution','monte',dict(seed=seed,batches=10),chk)

# Tail tests use relative error, so tiny nonzero probabilities cannot pass as zero.
for z in [0,.01,.5,1,1.99,2,2.01,4,8,12,20,30]:
    value('distributions','models/statistics.mjs','normalTail',[z],lambda r:close(r,stats.norm.sf(z),atol=1e-300,rtol=5e-12))
# Explicit edge conditions across the finite API.
for module,file,fn,args in [
    ('roots','polynomial/bisection.mjs','bisect',[dict(coefficients='0,0',lo='0',hi='1',steps=2)]),
    ('roots','polynomial/bisection.mjs','bisect',[dict(coefficients='1,-2',lo='2',hi='1',steps=2)]),
    ('roots','polynomial/bisection.mjs','bisect',[dict(coefficients='1,-2',lo='0',hi='1',steps=61)]),
    ('graph','discrete/networks.mjs','network',[dict(order='2',edges='1-1',source='1',target='2')]),
    ('graph','discrete/networks.mjs','network',[dict(order='2',edges='1-2,2-1',source='1',target='2')]),
    ('logic','discrete/logic.mjs','truth',[dict(left='A &',right='B')]),
    ('sets','discrete/sets.mjs','sets',[dict(universe='1',a='2',b='',operation='union')]),
    ('binomial','discrete/finite.mjs','binomial',[dict(n=5,k=6,p=50,event='eq')]),
    ('conditional','discrete/finite.mjs','conditional',[dict(a=0,b=0,c=0,d=0,given='B')]),
    ('heat','models/evolution.mjs','heat',[dict(mode=1,ratio=.6,steps=10,mesh='8')]),
    ('linear','linear/elimination.mjs','eliminate',[[[1,2],[3]],[1,2]]),
    ('universal','expression','',['sqrt(-1)',{}]),
]:
    reject(module,file,fn,args)
# Python exact rational count-derived tails, including exceedingly small probabilities.
for n,k,pct,event in itertools.product([1,20,60],[0,1,20,60],[0,1,50,99,100],['eq','le','ge']):
    if k>n:continue
    wanted=range(k+1) if event=='le' else range(k,n+1) if event=='ge' else [k]
    expected=sum(F(math.comb(n,i)*pct**i*(100-pct)**(n-i),100**n) for i in wanted)
    discrete('binomial','finite','binomial',dict(n=n,k=k,p=pct,event=event),lambda r:same(r['probability'],expected))
p.stdin.close();p.wait()
report=dict(versions=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,sympy=sp.__version__,node=subprocess.check_output(['node','--version'],text=True).strip()),results=dict(sorted(results.items())),failures=failures)
print(json.dumps(report,indent=2,default=str))
sys.exit(bool(failures))
