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
import {phase} from '../mathematical-engine/models/dynamics.mjs';
import {triangle} from '../mathematical-engine/models/geometry.mjs';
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
await load('geometry');valid();
assert.match(txt('answer'),/Right scalene triangle · Area = 24/);
click('flat');assert.match(txt('measure'),/withheld/);
click('reset');
const svg=pointer('triangle'),event=(x,y)=>({clientX:76+40.8*x,clientY:433-40.8*y,pointerId:1,button:0,preventDefault(){}});
svg.onpointerdown(event(1,9));svg.onpointermove(event(3,6));svg.onpointerup(event(3,6));svg.onpointermove(event(9,8));
assert.equal(+get('cxRange').value,3);assert.equal(+get('cy').value,6);
assert.match(txt('answer'),/Area = 15$/);
assert.match(await replay('cx',11),/C,3,6,/);
sweep('ax ay bx by cx cy','triangle');
if(full){
  let flat=0;
  for(let i=0;i<11**6;i++){
    let id=i;
    const tick=()=>{const v=id%11;id=(id-v)/11;return v};
    const ax=tick(),ay=tick(),bx=tick(),by=tick(),cx=tick(),cy=tick();
    const r=triangle({ax,ay,bx,by,cx,cy,construction:'medians'});
    const det=ax*by+bx*cy+cx*ay-ay*bx-by*cx-cy*ax;
    assert.ok(det===r.det&&r.area===Math.abs(det)/2);
    if(det)assert.ok(Math.abs(r.angles.reduce((a,b)=>a+b)-180)<1e-12);
    else{flat++;assert.ok(r.angles===null&&r.height===null&&r.centroid===null)}
  }
  console.log(11**6,'ordered triples checked, including',flat,'degenerate');
}

await load('ode');click('coarse');
assert.match(txt('warning'),/reaches zero/);
assert.equal(get('rows').children[1].children[2].textContent,'0');
click('more');assert.equal(txt('warning'),'');
click('pop');await replay('steps',121);
sweep('initial rate duration steps','plot',()=>assert.equal(get('rows').children.length,1+Number(get('steps').value)));
await load('phase');click('critical');assert.match(txt('answer'),/Critically/);
click('rest');assert.match(txt('energy'),/remains at equilibrium/);
click('over');await replay('time',.01);
for(const {k,c,x,v} of [{k:3,c:4,x:1,v:-3},{k:1,c:2.5,x:.7,v:-1.4}]){
  const end=phase({k,c,x,v,time:10}).rows.at(-1);
  assert.ok(Math.abs(end.x/(x*Math.exp(10*Math.round(v/x)))-1)<1e-13);
}
sweep('x v k c time','plot',()=>assert.ok(txt('snapshot').startsWith('t = '+get('time').value+' ·')));
await load('fourier');click('jump');
assert.match(txt('answer'),/harmonic 39/);
assert.match((await replay('terms',0)).split('\n')[1],/,0,0,0,1,/);
click('tri');assert.ok(+get('rows').children[1].children[2].textContent<0);
sweep('terms cycles amplitude phase','plot',()=>assert.equal(get('rows').children.length,+get('terms').value));
await load('chaos');click('special');assert.match(txt('answer'),/x ≈ 0 ·/);
assert.equal(+get('rows').children[1].children[1].textContent,1);
assert.equal((await replay('seed',1.1)).split('\n').length,19249);
pointer('branch').onclick({clientX:380,clientY:150});assert.equal(+get('rateRange').value,2);
sweep('rate seed steps','plot',()=>{
  assert.equal(txt('rateText'),'Selected r = '+get('rate').value);
  assert.equal(+/x1="([^"]+)"/.exec(get('rateLine').innerHTML)[1],76+152*get('rate').value);
});
await load('distributions');click('tail');assert.match(txt('answer'),/1 − .*e-19/);
click('pois');move('threshold',1.2);assert.match(txt('moments'),/P\(X = 1.2\) ≈ 0/);
await replay('threshold',12.1);
click('reset');pointer('plot').onclick({clientX:380,clientY:150});assert.equal(+get('thresholdRange').value,0);
for(const family of ['normal','uniform','exponential','poisson']){
  click('reset');move('family',family);
  sweep('offset scale threshold','plot',()=>assert.ok(txt('answer').startsWith('P(X ≤ '+get('threshold').value+')')));
}
await load('testing');click('tie');
assert.match(txt('answer'),/^Do not reject/);assert.match(txt('pvalue'),/1\/10/);
click('strong');assert.match(txt('answer'),/^Reject/);
get('bars').children[5].click();assert.equal(+get('kRange').value,5);
move('n',3);assert.equal(+get('k').value,3);assert.match(txt('notice'),/reduced/);
await replay('k',4);
const selected=()=>assert.equal(get('bars').children[+get('k').value]['aria-pressed'],'true');
sweep('n',null,selected);move('n',60);sweep('k p alpha',null,selected);
console.log(positions,'slider positions checked across seven models');
