import os
import math,random,json,subprocess
from pathlib import Path
rng=random.Random(291228)
fixtures=[[1.,2.**-53,2.**-1074],[1.,2.**-53,-2.**-1074],[1.,-2.**-54,-2.**-1074],[-1.,-2.**-53,-2.**-1074],[1e100,1e100,-1e100,-1e100,1.]]
for _ in range(300):
    values=[]
    for i in range(rng.randint(2,12)):
        exponent=rng.randint(-1074,330)
        x=math.ldexp(rng.choice([-1.,1.])*rng.uniform(.5,1.),exponent)
        values+=[x,-x]
    values += [math.ldexp(rng.uniform(-1,1),rng.randint(-1074,20)) for _ in range(rng.randint(1,5))]
    rng.shuffle(values);fixtures.append(values)
expected=[math.fsum(v) for v in fixtures]
driver=r"""
import fs from 'node:fs'; const {prepareSystem}=await import(process.argv[1]+'/mathematical-engine/models/coupled-system.mjs?v=89');
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(w=>{
try {const s=prepareSystem({nodeFields:['u'],edgeFields:[],nodes:Array.from({length:w.length+1},()=>[0]),edges:w.map((v,j)=>({from:j+1,to:0,weight:v,state:[]})),parameters:{},nodeRates:{},edgeRates:{},fluxes:{u:'w'}});return s.rhs(0,s.initial)[0]}catch(e){return {error:e.message}}})));
"""
for mode,p in [('baseline',Path(os.environ['OMRL_BASELINE']).resolve()),('candidate',Path(__file__).resolve().parents[3])]:
    results=json.loads(subprocess.run(['node','--input-type=module','-e',driver,str(p)],input=json.dumps(fixtures),text=True,capture_output=True,check=True).stdout)
    wrong=[];withheld=[]
    for i,(x,y) in enumerate(zip(results,expected)):
        if isinstance(x,dict):withheld.append({'case':i,'expected':y,'input':fixtures[i],'result':x})
        elif x!=y:wrong.append({'case':i,'expected':y,'input':fixtures[i],'result':x})
    report={'mode':mode,'seed':291228,'cases':len(fixtures),'pass':len(fixtures)-len(wrong)-len(withheld),'wrong':len(wrong),'withheld':len(withheld),'failures':wrong+withheld}
    Path('rerun-'+mode+'-sumcheck.json').write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if k!='failures'})
