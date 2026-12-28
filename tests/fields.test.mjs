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
await load('integers');valid();
assert.match(txt('answer'),/36 is composite/);
click('unit');assert.match(txt('answer'),/neither/);
get('board').children[96].click();assert.equal(+get('nRange').value,97);
assert.equal(txt('identity'),'97 = 5 × 19 + 2');
assert.equal((await replay('n',121)).split('\n').length,121);
sweep('n divisor',null,()=>{
  const n=+get('n').value,d=+get('divisor').value;
  assert.equal(txt('identity'),n+' = '+d+' × '+Math.floor(n/d)+' + '+n%d);
  assert.equal(get('board').children[n-1]['aria-pressed'],'true');
  get('board').children.forEach((btn,i)=>{
    assert.equal(btn.className.includes('multiple'),(i+1)%d===0);
    assert.equal(btn.className.includes('factor'),n%(i+1)===0);
  });
});
await load('topology');valid();assert.match(txt('proof'),/∪/);
click('missing');assert.match(txt('proof'),/∩/);
click('separate');assert.match(txt('count'),/Disconnected/);
click('trivial');get('generators').children[0].click();get('inspect').children[2].click();
assert.equal(+get('familyRange').value,1);assert.equal(+get('subsetRange').value,2);
assert.match(txt('detail'),/boundary \{B, C\}/);
await replay('subset',8);
sweep('family subset',null,()=>{
  assert.equal(get('rows').children[+get('subset').value].className,'highlight');
  get('generators').children.forEach((b,i)=>assert.equal(b['aria-pressed'],String(!!(+get('family').value&(1<<i)))));
});
await load('optimisation');valid();
assert.match(txt('answer'),/-5\/4 at x = 3\/2/);
click('tie');assert.match(txt('answer'),/-4 and 4/);
click('flat');assert.match(txt('answer'),/every x/);
click('vertex');assert.match(txt('answer'),/5\/6/);
pointer('plot').onclick({clientX:532,clientY:125});assert.equal(+get('probeRange').value,2);
await replay('probe',1.21);sweep('a b c probe');
await load('vector');valid();assert.match(txt('flux'),/circulation = 8π/);
click('source');assert.match(txt('flux'),/flux = 8π/);
click('still');assert.match(txt('scale'),/zero everywhere/);
click('sink');pointer('plot').onclick({clientX:331,clientY:280});
assert.equal(+get('xRange').value,1);assert.equal(+get('yRange').value,-1);
assert.match(txt('detail'),/ = \(-1, 1\)/);
await replay('radius',0);sweep('a b c d x y radius');
await load('complex');valid();assert.match(txt('answer'),/\(0, 2\)/);
click('reciprocal');assert.match(txt('answer'),/0.5, -0.5/);
move('x',0);move('y',0);invalid();assert.match(txt('error'),/undefined at zero/);
click('reflect');assert.match(txt('derivative'),/No complex derivative/);
click('origin');assert.match(txt('detail'),/undefined/);
pointer('plot').onclick({clientX:280,clientY:229-408/9});
assert.equal(+get('xRange').value,0);assert.equal(+get('yRange').value,1);
assert.match(txt('answer'),/\(-1, 0\)/);
await replay('x',4);sweep('x y');
await load('quadrature');valid();assert.match(txt('answer'),/32\/5/);
click('reverse');assert.match(txt('answer'),/-32\/5/);
click('zero');assert.match(txt('orientation'),/Equal bounds/);
click('cancelError');assert.match(txt('detail'),/sum = 5\/2 .*error = 0$/);assert.match(txt('caution'),/cancel/);
click('corner');assert.match(txt('detail'),/sum = 2\/3 .*error = 1\/3$/);assert.match(txt('caution'),/corner/);
click('more');assert.equal(txt('caution'),'');assert.match(txt('detail'),/error = 0$/);
click('cubic');assert.match(txt('detail'),/error = 0$/);
await replay('pairs',0);
for(const method of ['trap','mid','simpson']){
  click('reset');move('method',method);
  sweep('left right pairs','plot',()=>{
    const n=+get('pairs').value*2;
    const count=+get('left').value===+get('right').value?0:method==='simpson'?n/2:n;
    assert.equal((get('plot').innerHTML.match(/<polygon/g)||[]).length,count);
  });
}
await load('curvature');click('tip');assert.match(txt('answer'),/κ ≈ 4 · radius ≈ 0.25/);
click('broad');assert.match(txt('answer'),/κ ≈ 0.0625 · radius ≈ 16/);
pointer('profile').onclick({clientX:380,clientY:125});assert.equal(+get('angleRange').value,180);
assert.equal((await replay('angle',361)).split('\n').length,362);
click('round');sweep('a b angle','plot',()=>{
  assert.match(txt('answer'),/κ ≈ [0-9]/);
  assert.doesNotMatch(get('profile').innerHTML,/NaN|Infinity/);
});
console.log(positions,'slider positions checked for A34–A40');
