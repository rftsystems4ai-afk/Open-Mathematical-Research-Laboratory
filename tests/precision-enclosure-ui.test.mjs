import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {seal} from '../mathematical-engine/storage/integrity.mjs?v=92';
test('Precision workspace exact input, withholding, result export and work restoration',async()=>{
 await load('precision-enclosure');get('run').click();assert.match(get('resultSummary').textContent,/outward enclosure/);assert.equal(get('rows').children.length,1);
 const result=JSON.parse(await download('export'));assert.equal(result.result.result.rounded,1e-30);assert.equal(result.spec.bindings.x,'1e-30');
 const old=await download('save');
 get('example').value='line';get('loadExample').click();get('run').click();assert.equal(get('rows').children.length,3);assert.equal(JSON.parse(await download('export')).result.result.rounded,0);
 get('example').value='pole';get('loadExample').click();get('run').click();assert.match(get('resultSummary').textContent,/withheld/i);assert.equal(get('rows').children.length,0);
 const save=JSON.parse(old);save.body=save.body.replace('1e-30','1e-20');get('file').files=[new File([JSON.stringify(save)],'bad.json')];await get('file').onchange();assert.match(get('portableStatus').textContent,/Checksum mismatch/);assert.match(get('resultSummary').textContent,/withheld/i);
 get('file').files=[new File([old],'good.json')];await get('file').onchange();assert.equal(get('bindings').value,'x,1e-30');assert.equal(get('results').hidden,true);get('run').click();assert.equal(JSON.parse(await download('export')).result.result.rounded,1e-30);
 const bad=await seal({format:'omrl-experiment',version:1,module:'precision-enclosure.html',state:{schema:1,spec:{expression:'exp(x)',kind:'point',bits:17,bindings:{x:'1'}}}});get('file').files=[new File([bad],'wrong.json')];await get('file').onchange();assert.match(get('portableStatus').textContent,/Invalid precision settings/);
});
