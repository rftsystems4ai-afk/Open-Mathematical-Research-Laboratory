import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=89';
import {seal} from '../mathematical-engine/storage/integrity.mjs?v=89';
let pending;
globalThis.Worker=class {
 postMessage(data){this.data=data;pending=this}
 terminate(){this.terminated=true}
 complete(){let item;try{item={ok:true,output:runResearchAction(this.data.spec,this.data.action,this.data.options)}}catch(e){item={ok:false,error:e.message}};this.onmessage({data:item})}
};
test('Coupled system actual handlers, worker result rendering, cancellation and portable settings',async()=>{
 await load('coupled-system');get('simulate').click();assert.match(get('status').textContent,/Computing/);pending.complete();assert.match(get('status').textContent,/complete/);assert.equal(get('graph-area').hidden,false);assert.equal(get('table-area').hidden,false);
 const csv=await download('exportCSV');assert.match(csv,/"Time","node\[0\]\.u"/);assert.equal(csv.split('\n').length,102);
 const report=JSON.parse(await download('exportResult'));assert.equal(report.result.final.length,3);assert.ok(Math.abs(report.result.final.reduce((a,b)=>a+b,0)-1)<1e-12);
 get('refine').click();pending.complete();assert.match(get('summary').children[0].textContent,/endpoint difference/);
 get('equilibrium').click();pending.complete();assert.match(get('summary').children[0].textContent,/unresolved/);
 get('preset').value='pitchfork';get('loadPreset').click();get('continuation').click();pending.complete();assert.match(get('summary').children[0].textContent,/9 converged/);const branch=JSON.parse(await download('exportResult'));assert.equal(branch.result.rows[0].stability.status,'stable');assert.equal(branch.result.rows.at(-1).stability.status,'unstable');
 get('preset').value='diffusion';get('loadPreset').click();get('perturb').click();pending.complete();const camp=JSON.parse(await download('exportResult'));assert.equal(camp.result.baseline.status,'ok');assert.equal(camp.result.runs.length,12);
 get('preset').value='rotation';get('loadPreset').click();get('periodic').click();pending.complete();assert.match(get('summary').children[0].textContent,/marginal/);const periodic=JSON.parse(await download('exportResult'));assert.equal(periodic.result.flowDirection.compatible,true);assert.equal(periodic.result.closure.passed,true);assert.equal(periodic.result.multipliers,null);
 get('simulate').click();const old=pending;get('cancelRun').click();old.complete();assert.match(get('status').textContent,/cancelled/);assert.equal(get('exportResult').disabled,true);
 get('simulate').click();const old2=pending;get('duration').value='3';get('duration').oninput();old2.complete();assert.match(get('status').textContent,/changed/);assert.equal(get('exportResult').disabled,true);
 const settings=await download('saveWork'),w=JSON.parse(JSON.parse(settings).body).payload;assert.equal(w.module,'coupled-system.html');assert.equal(w.state.settings.duration,'3');
 get('duration').value='6';get('workFile').files=[new File([settings],'settings.json')];await get('workFile').onchange();assert.equal(get('duration').value,'3');assert.match(get('fileStatus').textContent,/Checksum matched/);
 const malformed=structuredClone(w);malformed.state.spec.nodes=[];get('workFile').files=[new File([await seal(malformed)],'bad.json')];await get('workFile').onchange();assert.match(get('fileStatus').textContent,/not restored/);assert.equal(get('duration').value,'3');
});
