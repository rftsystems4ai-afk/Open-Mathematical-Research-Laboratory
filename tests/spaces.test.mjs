import assert from 'node:assert/strict';
import {load,get,download,upload} from './page-fixture.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
const move=(key,v)=>{get(key).value=v;get(key).oninput()};
const txt=id=>get(id).textContent;
const valid=()=>assert.ok(!get('results').hidden&&!get('csv').disabled,txt('error'));
const invalid=()=>assert.ok(txt('error')&&get('results').hidden&&get('csv').disabled&&get('portableSave').disabled);
let last=null,positions=0;
async function replay(key,value){
  valid();
  const raw=await download('portableSave'),csv=await download('csv');
  const {work}=await unseal(raw);
  get('reset').click();
  await upload(raw);assert.match(txt('portableStatus'),/restored/);valid();
  for(const [id,v] of Object.entries(work.payload.state))assert.equal(get(id).value,String(v));
  assert.equal(await download('csv'),csv);
  for(const bad of [raw.replace('experiment','Experiment'),await seal({...work.payload,state:{...work.payload.state,[key]:value}}),last].filter(Boolean)){
    await upload(bad);assert.ok(txt('portableStatus')&&!txt('portableStatus').startsWith('Experiment restored'));
    assert.equal(await download('csv'),csv);
  }
  last=raw;
  move(key,value);invalid();await upload(raw);valid();
  return csv;
}
const full=process.env.OMRL_FULL==='1';
const click=id=>{get(id).click();valid()};
function sweep(keys,plot='plot',check=()=>{}){
  for(const key of keys.split(' ')){
    const el=get(key+'Range'),d=Math.round(1/+el.step),a=Math.round(el.min*d),b=Math.round(el.max*d);
    assert.ok(a<b&&d>=1);
    for(let i=a;i<=b;i++){
      if(!full&&i!==a&&i!==b&&i!==Math.round((a+b)/2))continue;
      move(key+'Range',i/d);valid();
      assert.equal(+get(key).value,i/d);
      assert.equal(+el.value,i/d);
      if(plot)assert.doesNotMatch(get(plot).innerHTML,/NaN|Infinity|undefined/);
      assert.ok(txt('answer')&&!/NaN|undefined|Infinity/.test(txt('answer')));
      check(key,i/d);positions++;
    }
    move(key,'');invalid();assert.equal(el.hidden,true);
    move(key,'0.001');invalid();
    move(key,a/d);valid();assert.equal(el.hidden,false);
  }
}
function pointer(id){
  const el=get(id);
  el.createSVGPoint=()=>({matrixTransform(){return this}});
  el.getScreenCTM=()=>({inverse:()=>({})});
  el.setPointerCapture=()=>{};
  return el;
}
const cell=(i,j)=>get('operations').children[i+1].children[j+1].children[0];
await load('symmetry');valid();assert.match(txt('answer'),/R then H gives R³H/);
click('swap');assert.match(txt('answer'),/H then R gives RH/);
click('undo');assert.match(txt('order'),/= 1 ·/);
for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  cell(i,j).click();valid();
  assert.equal(+get('firstOpRange').value,i);assert.equal(+get('secondOpRange').value,j);
  assert.equal(cell(i,j)['aria-pressed'],'true');
  assert.ok(txt('answer').endsWith('gives '+cell(i,j).textContent));
  assert.equal((get('plot').innerHTML.match(/<circle/g)||[]).length,4);
}
assert.equal((await replay('firstOp',8)).split('\n').length,65);
sweep('firstOp secondOp');

await load('residues');valid();assert.match(txt('detail'),/2 × 3 ≡ 0/);
click('field');assert.match(txt('probe'),/multiplicative inverse is 5/);
click('zeroPair');assert.match(txt('probe'),/no multiplicative inverse/);
for(let n=2;n<=12;n++)for(const op of ['add','multiply']){
  move('operation',op);move('modulus',n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    cell(i,j).click();valid();
    assert.equal(+get('leftRange').value,i);assert.equal(+get('rightRange').value,j);
    assert.equal(cell(i,j)['aria-pressed'],'true');
    assert.equal(+cell(i,j).textContent,(op==='add'?i+j:i*j)%n);
  }
}
click('opposite');await replay('modulus',1);
sweep('modulus left right',null,()=>{
  const n=+get('modulus').value;
  assert.equal(cell(+get('left').value%n,+get('right').value%n)['aria-pressed'],'true');
});

await load('heat');click('coarse');assert.match(txt('warning'),/changes sign/);
assert.match(txt('detail'),/0.0078125/);assert.match(txt('answer'),/0.94674/);
click('fine');assert.match(txt('detail'),/0.0078125/);assert.match(txt('answer'),/0.006609/);
assert.equal(txt('warning'),'');
await replay('ratio',.6);
for(const mesh of ['8','16','32','64']){
  click('reset');move('mesh',mesh);
  sweep('mode ratio steps','plot',()=>{
    assert.equal(get('rows').children.length,+mesh+1);
    assert.equal((get('plot').innerHTML.match(/<circle/g)||[]).length,+mesh+1);
    assert.doesNotMatch(get('errors').innerHTML,/NaN|Infinity/);
  });
}

await load('descent');click('cycle');assert.match(txt('answer'),/oscillation/);
click('escape');assert.equal(txt('answer'),'Diverges');
click('safeStart');assert.match(txt('answer'),/Converges/);assert.ok(txt('warning'));
click('minimum');assert.match(txt('answer'),/Starts at/);click('escape');await replay('rate',0);
sweep('a b x y rate steps','plot',()=>{
  assert.equal(get('rows').children.length,1+Number(get('steps').value));
  assert.doesNotMatch(get('loss').innerHTML,/NaN|Infinity/);
});

await load('spectrum');click('alias');assert.match(txt('bins'),/3, 29/);
click('cancelPair');assert.match(txt('detail'),/Mean square = 0/);assert.match(txt('bins'),/none/);
click('dc');assert.match(txt('answer'),/Bin 0 · exact coefficient = 1/);
pointer('binsPlot').onclick({clientX:380,clientY:155});
assert.equal(+get('binRange').value,16);assert.match(txt('answer'),/Bin 16 · exact coefficient = 0/);
click('nyquist');assert.match(txt('answer'),/Bin 16 · exact coefficient = 1/);
await replay('frequency',33);
sweep('frequency other amplitude bin','plot',()=>{
  assert.equal(get('rows').children[+get('bin').value].className,'highlight');
  assert.equal((get('binsPlot').innerHTML.match(/<circle/g)||[]).length,32);
});

await load('monte');click('few');assert.match(txt('detail'),/^87 hits/);
const first=(await download('csv')).split('\n')[1].split(',').slice(2);
click('many');assert.match(txt('detail'),/^3111 hits/);
const csv=(await replay('seed',0)).split('\n');
assert.equal(csv.length,4001);assert.deepEqual(csv[1].split(',').slice(2),first);
click('few');
sweep('seed batches','plot',()=>{
  const count=+get('batches').value;
  assert.equal(get('rows').children.length,count);
  assert.equal((get('plot').innerHTML.match(/h\.01/g)||[]).length,100*count);
});
await load('projection');click('mean');assert.match(txt('answer'),/8\/45/);
assert.match(txt('expression'),/1\/3/);
click('match');assert.match(txt('answer'),/= 0$/);
click('vanish');assert.equal(txt('detail'),'Energy identity · 0 = 0 + 0');
click('odd');await replay('degree',7);
sweep('power linear constant degree','plot',()=>{
  assert.equal(get('rows').children.filter(p=>p.children[3].textContent==='Yes').length,+get('degree').value+1);
  assert.doesNotMatch(get('residual').innerHTML,/NaN|Infinity/);
});
console.log(positions,'slider positions and 1362 operation cells checked for A41–A47');
