// NIST Statistical Reference Database 140: use original data obtained directly
// from NIST. No dataset copy is distributed with OMRL; NIST's terms apply.
// https://doi.org/10.18434/T43G6C and https://www.nist.gov/open/license
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {calculateFit,parseData} from '../mathematical-engine/models/model-fit.mjs';
const folder=process.argv[2];if(!folder)throw Error('Pass a directory containing the original Norris.dat, Pontius.dat and NoInt1.dat files obtained from NIST; see MODEL-FIT.md.');
const cases=[
 {name:'Norris',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Norris.dat',bases:['1','x'],coefficients:[-.262323073774029,1.00211681802045],sse:26.6173985294224,r2:.999993745883712,n:36},
 {name:'Pontius',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Pontius.dat',bases:['1','x','x^2'],coefficients:[.673565789473684e-3,.732059160401003e-6,-.316081871345029e-14],sse:.155761768796992e-5,r2:.999999900178537,n:40},
 {name:'NoInt1',source:'https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/NoInt1.dat',bases:['x'],coefficients:[2.07438016528926],sse:127.272727272727,r2:null,n:11}
];
function observations(c){
 const text=fs.readFileSync(path.join(folder,c.name+'.dat'),'utf8'),marker=/^\s*Data:\s+y\s+x\s*$/im,match=marker.exec(text);
 if(!match)throw Error(c.name+': expected original y x data header.');
 const lines=text.slice(match.index+match[0].length).trim().split(/\r?\n/).filter(x=>x.trim());
 assert.equal(lines.length,c.n,c.name+' row count');
 return parseData(lines.map(line=>{const cols=line.trim().split(/\s+/);assert.equal(cols.length,2,c.name+' data columns');return cols.reverse().join(',')}).join('\n'));
}
const report=cases.map(c=>{
 const r=calculateFit({data:observations(c),model:'custom',bases:c.bases,holdout:0});
 const sse=r.training.n*r.training.rmse**2;
 const relativeErrors=r.coefficients.map((v,i)=>Math.abs(v-c.coefficients[i])/Math.abs(c.coefficients[i]));
 const sseRelativeError=Math.abs(sse-c.sse)/c.sse;
 const r2AbsoluteError=c.r2===null?null:Math.abs(r.training.r2-c.r2);
 assert.ok(relativeErrors.every(e=>e<1e-8),c.name+' coefficients');assert.ok(sseRelativeError<1e-8,c.name+' SSE');if(c.r2!==null)assert.ok(r2AbsoluteError<1e-12,c.name+' R²');
 return {dataset:c.name,source:c.source,n:r.training.n,bases:c.bases,coefficients:r.coefficients,certifiedCoefficients:c.coefficients,relativeErrors,sse,certifiedSse:c.sse,sseRelativeError,centeredR2:r.training.r2,certifiedCenteredR2:c.r2,r2AbsoluteError,notes:c.r2===null?'NIST no-intercept R² is uncentered; OMRL consistently reports centered R², so it is not compared.':undefined,passed:true};
});
console.log(JSON.stringify({method:'NIST Statistical Reference Datasets certified coefficient and residual sum of squares comparisons using separately supplied original files; not runtime dependencies.',node:process.version,tolerances:{coefficientRelative:1e-8,sseRelative:1e-8,centeredR2Absolute:1e-12},datasets:report},null,2));
