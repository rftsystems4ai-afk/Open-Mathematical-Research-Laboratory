import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {scanModes,compareModeBackgrounds} from '../mathematical-engine/models/mode-resonance.mjs?v=92';
import {seal} from '../mathematical-engine/storage/integrity.mjs?v=92';
let pending;
globalThis.Worker=class{
 postMessage(data){this.data=data;pending=this}
 terminate(){this.terminated=true}
 complete(){let result;try{result={ok:true,output:this.data.spec.comparisonBackground?compareModeBackgrounds(this.data.spec,this.data.settings):scanModes(this.data.spec,this.data.settings)}}catch(e){result={ok:false,error:e.message}}this.onmessage({data:result})}
};
const example={matrix:[['k-1','0'],['0','-1']],parameters:{},period:1};
const controls={modeMin:'0',modeMax:'2',modeCount:'3',steps:'40',tolerance:'0.00001',unitMargin:'0.0001'};
const work=(spec=example,settings=controls)=>seal({format:'omrl-experiment',version:1,module:'mode-resonance.html',state:{schema:1,spec,controls:settings}});
const file=raw=>new File([raw],'synthetic.json');
function select(f){get('portableLoad').files=[f];return get('portableLoad').onchange()}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
function run(){get('run').click();assert.match(get('status').textContent,/Computing/);pending.complete();assert.equal(get('results').hidden,false)}
function preset(name){get('preset').value=name;get('loadPreset').click()}
function row(i){return get('modeRows').children[i].children.map(c=>c.textContent)}
test('Actual mode worker wrapper returns the same scan output',async()=>{
 let response;globalThis.self={postMessage:o=>response=o};
 await import('../shared-components/mode-resonance-worker.mjs?v=92');
 const settings={modes:[0,1,2],steps:40,tolerance:1e-5,unitMargin:1e-4};
 self.onmessage({data:{spec:example,settings}});assert.equal(response.ok,true);assert.deepEqual(response.output,scanModes(example,settings));
 self.onmessage({data:{spec:{},settings}});assert.equal(response.ok,false);
});
test('Mode resonance UI computation, gaps, exports, checksum restoration, and cancellation',async()=>{
 let raw=await work();globalThis.sessionStorage={getItem:()=>raw,removeItem:()=>{raw=null}};globalThis.history={replaceState(){}};location.search='?restore=1';location.pathname='/mode-resonance.html';location.hash='';
 await load('mode-resonance');assert.equal(get('pending').hidden,false);await get('restorePending').click();
 assert.equal(raw,null);assert.equal(get('pending').hidden,true);assert.equal(get('modeCount').value,'3');assert.match(get('portableStatus').textContent,/Checksum matched/);
 run();assert.match(get('summary').textContent,/3 resolved/);assert.match(row(0)[1],/inside/);assert.match(row(1)[1],/near-unit/);assert.match(row(2)[1],/outside/);
 const report=JSON.parse(await download('exportResult'));assert.deepEqual(report.summary,{resolved:3,inconclusive:0,withheld:0,failed:0,inside:1,outside:1,nearUnit:1,classificationInconclusive:0});
 const csv=await download('exportCSV');assert.equal(csv.trim().split(/\r?\n/).length,4);assert.match(csv,/max_coordinate_direction_amplification/);assert.match(csv,/terminal_eigenvalues_real_imaginary/);
 get('inspectMode').value='2';get('inspectMode').onchange();assert.equal(get('matrixRows').children.length,2);assert.match(get('modeDetail').textContent,/Matrix steps:/);
 const saved=await download('saveWork'),payload=JSON.parse(JSON.parse(saved).body).payload;
 assert.equal(payload.state.controls.modeCount,'3');assert.equal(payload.state.spec.matrix[0][0],'k-1');assert.equal(payload.state.spec.period,1);
 // Invalid but correctly sealed settings may not replace current results.
 const malformed=structuredClone(payload);malformed.state.spec.matrix=[['unknownVariable']];await select(file(await seal(malformed)));
 assert.match(get('portableStatus').textContent,/Unavailable variable/);assert.equal(get('results').hidden,false);
 const changed=JSON.parse(saved);changed.body=changed.body.replace('k-1','k+1');await select(file(JSON.stringify(changed)));assert.match(get('portableStatus').textContent,/Checksum mismatch/);assert.equal(get('results').hidden,false);
 await select(file(JSON.stringify(payload)));assert.match(get('portableStatus').textContent,/checksummed/);
 // Nonperiodic finite-time terminal eigenvalues are not depicted as periodic growth.
 preset('nonperiodic');get('modeCount').value='3';run();assert.match(get('summary').textContent,/3 inconclusive/);assert.equal(row(0)[3],'—');assert.match(row(0)[7],/sampled-inconsistent/);assert.match(get('legend').textContent,/no unavailable estimate is plotted as zero/);
 // One invalid mode in a mixed scan produces a gap, not a zero-growth point.
 get('matrix').value='1/(k-1),0\n0,-1';get('matrix').oninput();get('modeCount').value='3';run();assert.match(row(0)[1],/resolved/);assert.match(row(1)[1],/failed|withheld/);assert.equal(row(1)[3],'—');assert.match(row(2)[1],/resolved/);
 assert.equal(get('plot').children.filter(e=>e.points!==undefined).length,0,'isolated resolved endpoints must not be connected across gap');
 // Background interpolation, including exact closed endpoints, exercises real engine.
 preset('background');get('modeCount').value='3';run();const bg=JSON.parse(await download('exportResult'));assert.equal(bg.spec.background.rows.length,5);assert.ok(bg.results.some(r=>r.periodicity.status==='sampled-consistent'));
 // Independent denser background comparison retains individual maps but withholds joint spectrum.
 get('matrix').value='b-1';get('background').value='t,b\n0,0\n1,0';get('comparisonBackground').value='t,b\n0,0\n0.5,1\n1,0';get('comparisonBackground').oninput();get('modeCount').value='1';run();
 assert.match(get('summary').textContent,/1 withheld/);assert.match(get('backgroundComparisonDetail').textContent,/between-table/i);assert.equal(row(0)[3],'—');
 const comparison=JSON.parse(await download('exportResult'));assert.equal(comparison.backgroundComparison.originalResults[0].status,'resolved');assert.equal(comparison.results[0].growth,null);
 const twoTableSaved=await download('saveWork');assert.match(twoTableSaved,/comparisonBackground/);
 // Late worker callbacks after cancellation or editing cannot reanimate old results.
 preset('constant');get('run').click();const old=pending;get('cancelRun').click();old.complete();assert.match(get('status').textContent,/cancelled/);assert.equal(get('results').hidden,true);
 get('run').click();const old2=pending;get('modeMax').value='3';get('modeMax').oninput();old2.complete();assert.equal(get('results').hidden,true);
 // Later selected file wins independently of completion ordering.
 const alternate=await work({...example,matrix:[['-2']]});
 for(const firstOld of [true,false]){
  const a=deferred(),b=deferred(),p=select({size:1,text:()=>a.promise}),q=select({size:1,text:()=>b.promise});
  if(firstOld){a.resolve(saved);await p;b.resolve(alternate);await q}else{b.resolve(alternate);await q;a.resolve(saved);await p}
  assert.equal(get('matrix').value,'-2');assert.equal(get('results').hidden,true);
 }
 const stale=deferred(),p=select({size:1,text:()=>stale.promise});preset('constant');stale.reject(Error('stale'));await p;assert.equal(get('portableStatus').textContent,'');
});
