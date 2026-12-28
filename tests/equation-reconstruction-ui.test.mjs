import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {seal} from '../mathematical-engine/storage/integrity.mjs';
function select(id,file){get(id).files=[file];return get(id).onchange()}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
function file(text){return new File([text],'synthetic.json')}
function values(id,index){return get(id).children[index].children.map(x=>x.textContent)}
test('Reconstruction UI, synthetic multi-variable evidence, invalidation, CSV and guarded restore',async()=>{
 const initial=await seal({format:'omrl-experiment',version:1,module:'equation-reconstruction.html',state:{schema:1,spec:{variables:['x'],terms:['1','x'],rows:[[0,1],[1,3],[2,5],[3,7]],trainCount:2,maxTerms:2},tolerance:.01,resultSummary:[]}});
 let pending=initial;globalThis.sessionStorage={getItem:key=>pending,removeItem:key=>{pending=null}};globalThis.history={replaceState(){}};location.search='?restore=1';location.pathname='/equation-reconstruction.html';location.hash='';
 await load('equation-reconstruction');assert.equal(get('results').hidden,true);assert.equal(get('pending').hidden,false);
 await get('restorePending').click();assert.equal(get('pending').hidden,true);assert.equal(pending,null);assert.match(get('portableStatus').textContent,/regenerated/);
 assert.match(get('summary').textContent,/3 candidate term combinations investigated/);
 get('demo').click();assert.equal(get('results').hidden,true);
 get('run').click();assert.equal(get('results').hidden,false);
 assert.match(get('summary').textContent,/63 candidate term combinations investigated; 57 fitted; 6 unresolved/);
 assert.match(get('ranking').textContent,/Lowest complete held-out RMSE: 1 \+ x \+ v \(0\)/);
 assert.match(get('candidateNote').textContent,/4 of 4 held-out/);
 assert.deepEqual(values('points',0),['training','-5, -1.5','15.875','15.875','0']);
 assert.equal(values('points',8)[0],'holdout');
 const rawCSV=await download('downloadCSV');assert.equal(rawCSV.trim().split(/\r?\n/).length,64);
 assert.match(rawCSV,/coefficient_4/);assert.match(rawCSV,/rank deficient|unresolved rank/);
 const points=await download('downloadPoints');assert.equal(points.trim().split(/\r?\n/).length,13);
 assert.match(points,/"role","row","x","v","target","predicted","residual"/);
 const raw=await download('portableSave');const envelope=JSON.parse(raw),work=JSON.parse(envelope.body);
 assert.equal(work.payload.module,'equation-reconstruction.html');assert.equal(work.payload.state.resultSummary.length,63);
 const best=work.payload.state.resultSummary.find(c=>c.terms.join(',')==='1,x,v');assert.equal(best.holdout.rmse,0);assert.equal(best.toleranceAssessment.within,4);
 const priorFormula=get('formula').textContent;
 // Changing held-out data affects assessments, not training coefficients.
 get('holdout').value=get('holdout').value.replace('target','target').split('\n').map((line,i)=>i?line.split(',').slice(0,-1).join(',')+',1000':line).join('\n');
 get('holdout').oninput();assert.equal(get('results').hidden,true);
 get('run').click();assert.equal(get('formula').textContent,priorFormula);assert.match(get('candidateNote').textContent,/0 of 4 held-out/);
 // Restore stored result dramatically forged but correctly sealed; numbers regenerated.
 const forged=structuredClone(work.payload);forged.state.resultSummary=[{status:'fitted',training:{rmse:999999}}];
 await select('portableLoad',file(await seal(forged)));
 assert.match(get('portableStatus').textContent,/regenerated/);assert.match(get('candidateNote').textContent,/4 of 4 held-out/);
 // Invalid checksum does not replace displayed results.
 const corrupt=JSON.parse(raw);corrupt.body=corrupt.body.replace('15.875','999');
 await select('portableLoad',file(JSON.stringify(corrupt)));assert.match(get('portableStatus').textContent,/checksum mismatch/i);
 assert.equal(get('formula').textContent,priorFormula);
 // Deferred overlapping imports: most recently selected file wins.
 const older=deferred(),latest=deferred();
 let a=select('trainingFile',{size:10,text:()=>older.promise}),b=select('trainingFile',{size:10,text:()=>latest.promise});
 older.resolve('x,v,target\n1,2,3\n2,3,4');await a;latest.resolve('x,v,target\n4,5,6\n5,6,7');await b;
 assert.equal(get('training').value,'x,v,target\n4,5,6\n5,6,7');
 const stale=deferred();a=select('trainingFile',{size:10,text:()=>stale.promise});get('demo').click();get('run').click();
 stale.reject(Error('stale synthetic failure'));await a;assert.equal(get('error').textContent,'');
 // Major validation errors don't leave old results.
 get('terms').value='1\n1';get('terms').oninput();get('maxTerms').value='2';get('run').click();assert.equal(get('results').hidden,true);assert.match(get('error').textContent,/duplicate candidate terms/i);
});
