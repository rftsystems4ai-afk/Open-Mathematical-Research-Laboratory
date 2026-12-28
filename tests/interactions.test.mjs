import assert from 'node:assert/strict';
import {load,get,apply,download,upload} from './page-fixture.mjs';
import {grid,centred,inspect,product} from '../mathematical-engine/parser/coordinates.mjs';
import {camera,heatPoint,heatCell,contourPairs} from '../mathematical-engine/linear/projection.mjs';
import {unseal,seal} from '../mathematical-engine/storage/integrity.mjs';

const pending=new Map();
let clock=0,key=0;
globalThis.requestAnimationFrame=f=>{pending.set(++key,f);return key};
globalThis.cancelAnimationFrame=id=>pending.delete(id);
function tick(ms=200){
  clock+=ms;
  const callbacks=[...pending.values()];
  pending.clear();
  callbacks.forEach(f=>f(clock));
}
function move(e,v){
  e.value=v;
  e.oninput({target:e});
}
const near=(u,v)=>assert.ok(Math.abs(u-v)<1e-9,u+' vs '+v);
const at=centred(0,5,1000);
assert.equal(at(530),.3);
assert.equal(product(.1,3),.3);
assert.equal(grid(-1,1,600)(330),.1);
assert.equal(inspect(at,1000,.53),.3);
assert.equal(inspect(at,1000,-.01),null);
assert.deepEqual(camera(0,90,1,0,0)([1,2,3]),[1,-2,3]);
assert.deepEqual(camera(0,0,1,0,0)([1,2,3]),[1,-3,-2]);
for(const n of [20,40,60]){
  let total=0;
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const [x,y]=heatPoint(i,j,n),[l,t,w,h]=heatCell(i,j,n);
    near(x,300*(1+(2*i/n-1)));near(y,300*(1-(2*j/n-1)));
    assert.ok(x>=l&&y>=t&&x<=l+w&&y<=t+h&&l>=0&&t>=0&&l+w<=600&&t+h<=600);
    total+=w*h;
  }
  near(total,360000);
}
assert.deepEqual(contourPairs([10,-4,1,-4]),[[0,3],[1,2]]);
assert.deepEqual(contourPairs([1,-1,1,-1]),[[0,2],[1,3]]);
await load('explorer');
const a=get('controls').children[0].children[1];
move(a,5);get('animate').click();tick();assert.equal(+a.value,4.9);
move(a,-2);tick();assert.equal(+a.value,-2);
await load('linear');
for(const [start,key,target] of [
  [.123,'ArrowRight',.13],[.123,'ArrowLeft',.12],
  [-.129,'ArrowUp',-.12],[-.129,'ArrowDown',-.13],
  [-9.999,'ArrowLeft',-10],[9.999,'ArrowRight',10],
  [.29000000000000004,'ArrowLeft',.29],[.2899999999999999,'ArrowRight',.29]
]){
  move(get('n0'),start);
  const slider=get('r0');
  assert.equal(slider.step,'any');
  let prevented=false;
  slider.onkeydown({key,preventDefault(){prevented=true}});
  assert.ok(prevented);
  assert.equal(+slider.value,target);
  assert.equal(+get('n0').value,target);
  assert.equal(slider.step,'.01');
}
move(get('n0'),1);
move(get('progress'),.24);get('play').click();tick();tick(300);
assert.equal(+get('progressLabel').textContent,.34);
move(get('progress'),.71);tick();assert.equal(+get('progressLabel').textContent,.71);
move(get('r0'),-1);
const composition=await download('compositionData');
assert.match(composition,/Interpolated AB t=0.71,-1.13,0,0,1/);
await load('calculus');
apply('x^2');
get('animate').click();tick();
assert.equal(+get('point').textContent,1.05);
move(get('x'),-5);tick();assert.equal(+get('point').textContent,-5);
apply('sqrt(');move(get('x'),.15);assert.equal(+get('point').textContent,.15);
assert.equal(get('result').textContent,'');
for(const page of ['universal','surface']){
  const surf=page==='surface';
  await load(page);
  if(surf){get('resolution').value=20;get('vectors').checked=false;get('contours').checked=false}
  const names=Array.from({length:12},(_,i)=>'p'+i);
  apply(names.join('+'));
  const controls=()=>get('params').querySelectorAll('input[type=range]');
  assert.equal(controls().length,12);
  let expected=12;
  for(const [i,e] of controls().entries()){
    const v=i%2===0?-.35:.7;expected+=v-1;
    move(e,v);
    const text=get('stats').textContent;
    const m=text.match(/range:? (\S+) to/);
    near(+m[1],expected);
  }
  const last=controls().at(-1);move(last,9.95);
  get('animParam').value=last.dataset.parameter;
  get(surf?'animPlay':'animate').click();tick();assert.equal(+last.value,10);
  tick();assert.equal(+last.value,9.85);
  move(last,.25);tick();assert.equal(+last.value,.25);
  const raw=await download('portableSave');
  const data=(await unseal(raw)).work.payload;
  assert.equal(data.state.parameters[last.dataset.parameter],.25);
  move(last,1);await upload(raw);
  assert.equal(+controls().at(-1).value,.25);
  const edited=structuredClone(data);
  edited.state.parameters[last.dataset.parameter]=.251;
  await upload(await seal(edited));
  assert.match(get('portableStatus').textContent,/Invalid/);
  assert.equal(+controls().at(-1).value,.25);
  if(surf){
    get('rotate').click();tick();move(get('az'),-120);tick();
    assert.equal(get('azLabel').textContent,'-120°');
    apply('2*x-3*y+1');
    get('integrate').click();
    for(const row of get('integralResults').children[0].children.slice(1)){
      near(+row.children[1].textContent,36);
      assert.ok(Math.abs(+row.children[2].textContent-36*Math.sqrt(14))<1e-5);
    }
  }
}
assert.equal(pending.size,0);
console.log('Projection, pointer, animation, 12-parameter binding, save/restore and plane integral checks passed');
