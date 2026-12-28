// Public NIST Statistical Reference Datasets: values below are numeric
// observations transcribed in x,y order from the linked government datasets.
import assert from 'node:assert/strict';
import {calculateFit,parseData} from '../mathematical-engine/models/model-fit.mjs';
const cases=[
 {name:'Norris',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Norris.dat',bases:['1','x'],coefficients:[-.262323073774029,1.00211681802045],sse:26.6173985294224,r2:.999993745883712,
 data:`0.2,0.1
337.4,338.8
118.2,118.1
884.6,888.0
10.1,9.2
226.5,228.1
666.3,668.5
996.3,998.5
448.6,449.1
777.0,778.9
558.2,559.2
0.4,0.3
0.6,0.1
775.5,778.1
666.9,668.8
338.0,339.3
447.5,448.9
11.6,10.8
556.0,557.7
228.1,228.3
995.8,998.0
887.6,888.8
120.2,119.6
0.3,0.3
0.3,0.6
556.8,557.6
339.1,339.3
887.2,888.0
999.0,998.5
779.0,778.9
11.1,10.2
118.3,117.6
229.2,228.9
669.1,668.4
448.9,449.2
0.5,0.2`},
 {name:'Pontius',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Pontius.dat',bases:['1','x','x^2'],coefficients:[.673565789473684e-3,.732059160401003e-6,-.316081871345029e-14],sse:.155761768796992e-5,r2:.999999900178537,
 data:`150000,.11019
300000,.21956
450000,.32949
600000,.43899
750000,.54803
900000,.65694
1050000,.76562
1200000,.87487
1350000,.98292
1500000,1.09146
1650000,1.20001
1800000,1.30822
1950000,1.41599
2100000,1.52399
2250000,1.63194
2400000,1.73947
2550000,1.84646
2700000,1.95392
2850000,2.06128
3000000,2.16844
150000,.11052
300000,.22018
450000,.32939
600000,.43886
750000,.54798
900000,.65739
1050000,.76596
1200000,.87474
1350000,.98300
1500000,1.09150
1650000,1.20004
1800000,1.30818
1950000,1.41613
2100000,1.52408
2250000,1.63159
2400000,1.73965
2550000,1.84696
2700000,1.95445
2850000,2.06177
3000000,2.16829`},
 {name:'NoInt1',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/NoInt1.dat',bases:['x'],coefficients:[2.07438016528926],sse:127.272727272727,r2:null,
 data:Array.from({length:11},(_,i)=>[60+i,130+i].join(',')).join('\n')}
];
const report=cases.map(c=>{
 const r=calculateFit({data:parseData(c.data),model:'custom',bases:c.bases,holdout:0});
 const sse=r.training.n*r.training.rmse**2;
 const relativeErrors=r.coefficients.map((v,i)=>Math.abs(v-c.coefficients[i])/Math.abs(c.coefficients[i]));
 const sseRelativeError=Math.abs(sse-c.sse)/c.sse;
 const r2AbsoluteError=c.r2===null?null:Math.abs(r.training.r2-c.r2);
 assert.ok(relativeErrors.every(e=>e<1e-8),c.name+' coefficients');assert.ok(sseRelativeError<1e-8,c.name+' SSE');if(c.r2!==null)assert.ok(r2AbsoluteError<1e-12,c.name+' R²');
 return {dataset:c.name,source:c.source,n:r.training.n,bases:c.bases,coefficients:r.coefficients,certifiedCoefficients:c.coefficients,relativeErrors,sse,certifiedSse:c.sse,sseRelativeError,centeredR2:r.training.r2,certifiedCenteredR2:c.r2,r2AbsoluteError,notes:c.r2===null?'NIST no-intercept R² is uncentered; OMRL consistently reports centered R², so it is not compared.':undefined,passed:true};
});
console.log(JSON.stringify({method:'NIST Statistical Reference Datasets certified coefficient and residual sum of squares comparisons, not runtime dependencies.',node:process.version,tolerances:{coefficientRelative:1e-8,sseRelative:1e-8,centeredR2Absolute:1e-12},datasets:report},null,2));
