import assert from 'node:assert/strict';
import {load,get,apply,download,upload} from './page-fixture.mjs';
await load('explorer');
const fields=get('controls').children.map(x=>x.children[3]);
fields.forEach((e,i)=>{e.value=['0.1','0.6','0.9'][i];e.oninput()});
assert.match(get('result').textContent,/−?\-3 .*repeated/);
assert.equal(get('markers').children.length,2);
const data=await download('portableSave');
assert.equal((await download('save')).split('\n').length,402);
fields[0].value='.05';fields[0].oninput();
assert.equal(get('save').disabled,true);
await upload(data);assert.match(get('result').textContent,/repeated/);
await upload(data.replace('Guided','Broken'));assert.match(get('portableStatus').textContent,/Checksum mismatch/);
await load('universal');
apply('(1e16+x)-1e16');
const rows=(await download('export')).split('\n').slice(1);
assert.equal(rows.length,601);
assert.ok(rows.every(r=>r.split(',')[0]===r.split(',')[1]));
apply('1/(0.1+0.2-0.3)');assert.match(get('error').textContent,/zero/);
apply('1/3+1/6');assert.match(get('stats').textContent,/1\/2/);
apply('1/(x-.1234567)');assert.ok(get('curve').d.split('M').length>=3);
get('expr').oninput();assert.equal(get('stats').textContent,'');
await load('calculus');
get('x').value='0';get('a').value='-1';get('b').value='1';
apply('abs(x)');assert.match(get('result').textContent,/derivative = undefined/);
assert.equal((await download('csvExport')).split('\n')[501].split(',')[2],'');
apply('1e-8*abs(x)');assert.match(get('result').textContent,/derivative = undefined/);
apply('1/(x-.1234567)');assert.match(get('result').textContent,/withheld/);
get('a').value='0';apply('cos(4000*pi*x)');assert.match(get('result').textContent,/withheld/);apply('1e-12*cos(4000*pi*x)');assert.match(get('result').textContent,/withheld/);
get('a').value='-1';
apply('x^2');assert.match(get('result').textContent,/0\.666667/);
get('expr').oninput();assert.equal(get('result').textContent,'');
await load('surface');
apply('1/(x^2+y^2)');get('integrate').click();assert.match(get('integralStatus').textContent,/withheld/);
apply('x^2+y^2');assert.match(get('curvature').textContent,/minimum/);
apply('abs(x)+y^2');assert.match(get('curvature').textContent,/unavailable/);
apply('2');get('integrate').click();
const results=get('integralResults').children[0].children.slice(1);
assert.equal(results.length,3);
for(const row of results)assert.deepEqual(row.children.slice(1,3).map(c=>+c.textContent),[72,36]);
get('probeX').value='1.5';const saved=await download('portableSave');
get('probeX').value='0';await upload(saved);assert.equal(+get('probeX').value,1.5);
await load('linear');
for(const [i,value] of [.1,.3,.3,.9].entries()){
  get('n'+i).value=value;get('n'+i).oninput()
}
assert.match(get('result').textContent,/Singular matrix/);
assert.equal((await download('csv')).split(',').at(-1),'0');
get('runN').click();assert.match(get('resultN').textContent,/Unique/);
for(const id of ['luN','qrN','svdN','pcaN','charN','rootsN','calcPower','calcExp']){
  get(id).click();assert.match(get('decompN').textContent,/decomposition/);
}
get('N0_0').oninput();assert.doesNotMatch(get('decompN').textContent,/residual:/);
await load('laboratory');
get('title').value='Audit';get('notes').value='Test recovery';get('notes').oninput();
assert.match(get('draftStatus').textContent,/saved locally/);
assert.equal(JSON.parse(JSON.parse(await download('backup')).body).payload.draft.title,'Audit');
console.log('Six page modules executed with DOM doubles');
