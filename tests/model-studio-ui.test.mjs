import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download,upload} from './page-fixture.mjs';
test('Studio DOM double: freeze, download, reveal, restore, stale data cleared',async()=>{
 await load('model-studio');assert.equal(get('results').hidden,true);
 await get('freeze').click();assert.equal(get('results').hidden,false);assert.match(get('status').textContent,/Predictions frozen/);
 const plan=await download('portableSave');assert.equal(JSON.parse(JSON.parse(plan).body).payload.state.observations,null);
 get('demoOutcome').click();assert.match(get('outcomeStatus').textContent,/without|No refitting/);
 const report=await download('report'),data=JSON.parse(JSON.parse(report).body).payload.state;
 assert.equal(data.observations.length,3);assert.equal(data.snapshot.candidates.length,3);
 const csv=await download('csv');assert.match(csv,/within_absolute_tolerance/);assert.equal(csv.trim().split('\n').length,10);
 get('outcomes').value='x,y\n8,0';get('outcomes').oninput();assert.equal(get('report').disabled,true);
 get('reveal').click();assert.match(get('outcomeError').textContent,/every frozen/);
 await upload(report);assert.match(get('portableStatus').textContent,/replay passed/);assert.equal(get('report').disabled,false);
 await upload(report.replace('Linear','Wrong'));assert.match(get('portableStatus').textContent,/Checksum mismatch/);assert.equal(get('report').disabled,false);
 get('tolerance').value='0.1';get('tolerance').oninput();assert.equal(get('results').hidden,true);assert.equal(get('outcomePanel').hidden,true);assert.equal(get('report').disabled,true);
});
