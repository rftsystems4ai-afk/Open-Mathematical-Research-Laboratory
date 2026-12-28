import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {seal} from '../mathematical-engine/storage/integrity.mjs?v=92';
const E=(expression,bindings={})=>({expression,bindings});
function select(file){get('portableLoad').files=[file];return get('portableLoad').onchange()}
function file(text){return new File([text],'synthetic.json')}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
function work(spec,result={ok:true,exactLower:'999',exactUpper:'999',sign:'strictly-positive'}){
 return seal({format:'omrl-experiment',version:1,module:'rational-enclosure.html',state:{schema:1,spec,result}});
}
function bounded(a,b,sign){
 assert.equal(get('success').hidden,false);assert.equal(get('withheld').hidden,true);
 assert.equal(get('exactLower').textContent,a);assert.equal(get('exactUpper').textContent,b);assert.match(get('sign').textContent,sign);
}
function withheld(reason){
 assert.equal(get('success').hidden,true);assert.equal(get('withheld').hidden,false);
 assert.match(get('reason').textContent,reason);assert.equal(get('exactLower').textContent,'');assert.equal(get('plot').children.length,0);
}
function example(name){get('example').value=name;get('loadExample').click();assert.equal(get('results').hidden,true);get('run').click()}
test('Exact enclosure page: home restore, exact strings, examples, unavailable results, checksum and asynchronous restore safety',async()=>{
 let pending=await work(E('x^2',{x:['-1','1']}));
 globalThis.sessionStorage={getItem:()=>pending,removeItem:()=>{pending=null}};globalThis.history={replaceState(){}};location.search='?restore=1';location.pathname='/rational-enclosure.html';location.hash='';
 await load('rational-enclosure');assert.equal(get('results').hidden,true);assert.equal(get('pending').hidden,false);
 await get('restorePending').click();assert.equal(pending,null);assert.equal(get('pending').hidden,true);bounded('0','1',/Nonnegative/);
 assert.match(get('portableStatus').textContent,/recalculated/);
 example('cancellation');
 bounded('10000000000000001/100000000000000000','5000000000000001/50000000000000000',/Strictly positive/);
 assert.equal(get('numericLower').textContent,'0.1');assert.equal(get('numericUpper').textContent,'0.10000000000000003');
 const raw=await download('portableSave');const envelope=JSON.parse(raw),payload=JSON.parse(envelope.body).payload;
 assert.equal(payload.state.spec.bindings.x[0],'0.10000000000000001');assert.equal(payload.state.spec.bindings.x[1],'0.10000000000000002');assert.equal(payload.state.result.exactLower,'10000000000000001/100000000000000000');
 example('dependency');bounded('-1','1',/Neither a sign change nor the existence of a zero/);
 example('pole');withheld(/zero denominator/);
 const noRaw=await download('portableSave');assert.equal(JSON.parse(JSON.parse(noRaw).body).payload.state.result.ok,false);
 example('positive');bounded('1/2','1',/Strictly positive/);
 example('negative');bounded('-4','-1',/Strictly negative/);
 example('zero');bounded('0','0',/Exactly zero/);
 example('fraction');bounded('3/10','3/10',/Strictly positive/);
 assert.equal(get('numericLower').textContent,'0.3');assert.equal(get('numericUpper').textContent,'0.30000000000000004');
 example('unsupported');withheld(/Only rational expressions/);
 // Multivariable input, exact rational endpoints and data table.
 get('expression').value='x^2+a';get('bindings').value='x,-1,2\na,0.1,0.2';get('bindings').oninput();get('run').click();
 bounded('1/10','21/5',/Strictly positive/);
 assert.equal(get('box').children.length,2);assert.deepEqual(get('box').children.find(r=>r.children[0].textContent==='a').children.map(e=>e.textContent),['a','1/10','1/5']);
 get('expression').value='-abs(x)';get('bindings').value='x,-2,3';get('expression').oninput();get('run').click();
 bounded('-3','0',/Nonpositive/);
 // Withheld due to dependency, not necessarily a genuine pole.
 get('expression').value='1/(x-x+1)';get('bindings').value='x,-1,1';get('expression').oninput();get('run').click();withheld(/dependency can overestimate/);
 // Restore real result from supplied specification, regardless of claimed output.
 await select(file(await work(E('x',{x:['-3','-2']}),{ok:true,exactLower:'999',exactUpper:'999'})));
 bounded('-3','-2',/Strictly negative/);
 await select(file(noRaw));withheld(/zero denominator/);
 await select(file(raw));bounded('10000000000000001/100000000000000000','5000000000000001/50000000000000000',/Strictly positive/);
 const tampered=JSON.parse(raw);tampered.body=tampered.body.replace('x+1e16','x+2e16');
 await select(file(JSON.stringify(tampered)));assert.match(get('portableStatus').textContent,/Checksum mismatch/i);bounded('10000000000000001/100000000000000000','5000000000000001/50000000000000000',/Strictly positive/);
 // Latest selection wins, even if older read returns first.
 const first=deferred(),last=deferred();let p=select({size:1,text:()=>first.promise}),q=select({size:1,text:()=>last.promise});
 first.resolve(raw);await p;last.resolve(await work(E('0*x',{x:['-1','1']})));await q;bounded('0','0',/Exactly zero/);
 // Late exception after editing cannot alter the newer state.
 const late=deferred();p=select({size:1,text:()=>late.promise});example('positive');late.reject(Error('late synthetic file failure'));await p;
 bounded('1/2','1',/Strictly positive/);assert.equal(get('portableStatus').textContent,'');
 get('bindings').value='x,0,1\nx,2,3';get('bindings').oninput();assert.equal(get('results').hidden,true);get('run').click();assert.match(get('error').textContent,/Duplicate variable/);assert.equal(get('results').hidden,true);
 get('bindings').value='x,1,0';get('bindings').oninput();get('run').click();withheld(/Reversed interval/);
});
