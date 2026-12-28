import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
import {eliminate} from '../mathematical-engine/linear/elimination.mjs';
import {inverse3,solve3} from '../mathematical-engine/linear/matrix3.mjs';
import {analyse,investigate} from '../mathematical-engine/linear/matrix2.mjs';
import {svd,pca,matrixExponential,qr,lu} from '../mathematical-engine/linear/decomposition.mjs';
import {compile} from '../mathematical-engine/parser/expression.mjs';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {slope,trapezoid} from '../mathematical-engine/parser/sampling.mjs';
for (const s of ['1e-999','9007199254740993','.100000000000000001','', '0x10'])assert.ok(!representable(s));
for (const s of ['-0','1.0','1e-30','5e-324','-.10'])assert.ok(representable(s));
for(const [s,n] of [['sin(pi)',0],['cos(pi/2)',0],['sin(-3*pi/2)',1],['cos(10000000000000001*pi)',-1]])assert.equal(compile(s).evaluate(),n);
for(const s of ['1/(x-.1234567)','tan(x)','sqrt(x)','log(x)','1/(x^2+y^2)','(x+1)^-2','1/sin(x)'])
  assert.equal(compile(s).screen({x:[-2,2],y:[-1,1]}),false,s);
for(const s of ['sin(x)','1/(x^2+1)','x^2+y^2','exp(-x^2)','sqrt(x^2)'])
  assert.ok(compile(s).screen({x:[-2,2],y:[-1,1]}),s);
assert.equal(slope(Math.abs,0,1e-4),null);
assert.equal(slope(x=>x**2,0,1e-4),0);
assert.equal(slope(x=>x,1e30,1e-4),null);
assert.ok(Math.abs(slope(Math.sin,1,1e-4)-Math.cos(1))<1e-8);
assert.ok(Math.abs(trapezoid(x=>x*x,1,-1,4000)+2/3)<1e-7);
assert.equal(eliminate([[0]],[1e-12]).consistent,false);
assert.equal(eliminate([[1,0],[0,1e-15]],[1,1]).rank,2);
assert.equal(investigate([1,0,0,0],1,1e-12).solution,null);
assert.equal(analyse(.1,.3,.3,.9).inverse,null);
const M=[.1,.3,0,.3,.9,0,0,0,1];
assert.equal(inverse3(M),null);
assert.equal(solve3(M,[0,1e-12,0]).consistent,false);
assert.equal(svd([[1e-200,1e-200]],[0]).rank,1);
assert.equal(svd([[1e200,1e200]],[0]).rank,1);
assert.throws(()=>matrixExponential([[-1000]],1));
const constant=pca([[.1],[.1],[.1]],1);
assert.equal(constant.retained,0);assert.equal(constant.explainedTotal,null);
for(const a of [[],[[1],[1,2]],[[NaN]],[[Infinity]],[[1,,2]]]){
  for(const f of [eliminate,svd,qr,lu])assert.throws(()=>f(a,[1]));
}
const record={id:'one',created:'2026-01-01',title:'a',notes:'b'};
const notebook={version:1,records:[record]};
const sealed=await seal(notebook);
assert.equal((await unseal(sealed)).integrity,'checksum-matched');
assert.equal((await unseal(JSON.stringify(notebook))).integrity,'unverified-legacy');
await assert.rejects(unseal(sealed.replace('one','two')));
await assert.rejects(seal({...notebook,records:[record,record]}));
await assert.rejects(seal({...notebook,draft:{...record,experiment:{format:'omrl-experiment',state:[]}}}));
await assert.rejects(unseal(' '.repeat(5000001)));
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const core=[...read('sw.js').split("self.addEventListener('install'")[0].matchAll(/['"]\.\/([^'"]+)['"]/g)].map(m=>m[1]);
for(const file of core){
  const url=new URL('../'+file,import.meta.url);
  assert.ok(existsSync(url),file);
  for(const [,link] of read(file).matchAll(/(?:from\s*|href=)['"](\.\.?\/[^'"]+)['"]/g)){
    const relative=new URL(link,url).pathname.replace(new URL('../',import.meta.url).pathname,'');
    assert.ok(core.includes(relative),file+' missing offline dependency '+relative);
  }
}
console.log(core.length,'offline paths and local dependencies checked');
import {matrixPower} from '../mathematical-engine/linear/decomposition.mjs';
assert.deepEqual(matrixPower([[.3,.1],[-.9,-.3]],2).power,[[0,0],[0,0]]);
assert.throws(()=>matrixPower([[1e-200]],2));
