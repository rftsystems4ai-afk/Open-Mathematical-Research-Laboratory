import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=91';
let pending;globalThis.Worker=class{postMessage(data){this.data=data;pending=this}terminate(){}complete(){try{this.onmessage({data:{ok:true,output:runResearchAction(this.data.spec,this.data.action,this.data.options)}})}catch(e){this.onmessage({data:{ok:false,error:e.message}})}}};
test('spatial operators on real UI, endpoint source projection, relative map and portable migration',async()=>{
 await load('coupled-system');
 get('nodes').value='1\n-1';get('edges').value='0,1,2';get('nodeRates').value='u=0';get('fluxes').value='u=0';get('sourceRates').value='u=w';get('targetRates').value='u=w';get('projectedFields').value='u';get('simulate').click();pending.complete();
 let output=JSON.parse(await download('exportResult'));assert.deepEqual(output.spec.projectedFields,['u']);assert.deepEqual(output.result.final,[1,-1]);
 get('projectedFields').value='';get('simulate').click();pending.complete();output=JSON.parse(await download('exportResult'));assert.ok(output.result.final.every((v,i)=>Math.abs(v-[9,7][i])<1e-12));
 get('preset').value='relativeRotation';get('loadPreset').click();get('variationalSteps').value='100';get('closureTolerance').value='0.001';get('mapTolerance').value='0.001';get('variational').click();pending.complete();output=JSON.parse(await download('exportResult'));
 assert.equal(output.result.status,'computed');assert.equal(output.result.rotations.length,2);assert.ok(output.result.closure.fineRelative<0.001);assert.equal(output.result.symmetry.status,'sampled-consistent');assert.equal(output.result.neutralDiagnostics.length,2);
 const raw=await download('saveWork');assert.equal(JSON.parse(JSON.parse(raw).body).payload.state.settings.variationalSteps,'100');
 get('preset').value='spatialRing';get('loadPreset').click();get('simulate').click();pending.complete();output=JSON.parse(await download('exportResult'));assert.equal(output.spec.nodes.length,8);assert.equal(output.spec.edges.length,8);assert.ok(Math.abs(output.result.final.reduce((a,b)=>a+b,0)-1)<1e-12);assert.equal(output.result.observables.observables[0].status,'resolved');assert.ok(output.result.observables.observables[0].maxAbsDrift<1e-12);assert.ok(output.result.observables.observables[0].balance.maxAbsResidual<1e-12);
});
