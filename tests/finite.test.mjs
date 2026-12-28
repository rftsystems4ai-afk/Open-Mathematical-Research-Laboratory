import assert from 'node:assert/strict';
import {load,get,upload,download} from './page-fixture.mjs';
import {selection,counts,binomial,conditional,display} from '../mathematical-engine/discrete/finite.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
const move=(key,v)=>{const e=get(key);e.value=v;e.oninput()};
const status=id=>get(id).textContent;
const mass=(f,a,b)=>assert.equal(f.num*b,a*f.den);
for(const bad of [-1,.5,61,null,{},NaN,Infinity,'1']){
  assert.throws(()=>counts(bad,0));
  assert.throws(()=>counts(60,bad));
}
for(const position of ['','1e1','0','-1','3.1','4','1'.repeat(83),2])
  assert.throws(()=>selection({n:3,k:2,mode:'unordered',position}));
assert.throws(()=>binomial({n:4,k:5,p:10,event:'eq'}));
assert.throws(()=>binomial({n:4,k:2,p:101,event:'eq'}));
assert.throws(()=>binomial({n:4,k:2,p:50,event:'lt'}));
assert.throws(()=>conditional({a:0,b:0,c:0,d:0,given:'A'}));
assert.throws(()=>conditional({a:0,b:0,c:0,d:1,given:'unknown'}));
const rare=binomial({n:60,p:1,k:59,event:'le'});
assert.match(display(rare.probability),/1 − 1e-120$/);
mass(rare.other,1n,10n**120n);
for(let n=0;n<=18;n++)for(const p of [0,1,35,50,99,100]){
  let weights=[1n];
  for(let t=0;t<n;t++)weights=Array.from({length:t+2},(_,i)=>
    (weights[i]??0n)*BigInt(100-p)+(weights[i-1]??0n)*BigInt(p));
  const den=100n**BigInt(n);
  for(let k=0;k<=n;k++){
    for(const event of ['le','eq','ge']){
      const r=binomial({n,k,p,event});
      const selected=weights.filter((_,i)=>event==='le'?i<=k:event==='ge'?i>=k:i===k);
      const numerator=selected.reduce((x,y)=>x+y,0n);
      mass(r.probability,numerator,den);mass(r.other,den-numerator,den);
    }
  }
}

let sweeps=0;
function sweep(key,max,check){
  const r=get(key+'Range');
  assert.equal(+r.max,max);assert.equal(+r.min,0);assert.equal(+r.step,1);
  for(let v=0;v<=max;v++){
    move(key+'Range',v);
    assert.equal(+get(key).value,v);assert.ok(!get('results').hidden,status('error'));
    check(v);sweeps++;
  }
}
async function roundTrip(key,invalid){
  const raw=await download('portableSave'),{work}=await unseal(raw);
  const state=work.payload.state,data=await download('csv');
  get('reset').click();await upload(raw);
  assert.match(status('portableStatus'),/restored/);
  assert.equal(await download('csv'),data);
  for(const [k,v] of Object.entries(state))assert.equal(get(k).value,String(v));
  await upload(await seal({...work.payload,state:{...state,[key]:invalid}}));
  assert.ok(status('portableStatus')&&!status('portableStatus').includes('restored'));
  assert.equal(await download('csv'),data);
  await upload(raw.replace('experiment','exPeriment'));
  assert.match(status('portableStatus'),/Checksum mismatch/);
  assert.equal(await download('csv'),data);
  await upload(JSON.stringify(work));
  assert.match(status('portableStatus'),/checksummed/);
  assert.equal(await download('csv'),data);
  for(const v of ['','1e0','-1','0.1','99999','NaN',' 2']){
    move(key,v);assert.ok(get('results').hidden&&get('csv').disabled&&get('portableSave').disabled);
    assert.ok(status('error'));
  }
  await upload(raw);
  return raw;
}
await load('counting');
assert.equal(status('total'),'56');
get('podium').click();assert.equal(status('total'),'336');
get('last').click();assert.equal(get('position').value,'336');
assert.deepEqual(get('items').children.map(e=>+e.textContent),[8,7,6]);
get('back').click();assert.equal(get('position').value,'335');
get('next').click();assert.equal(get('position').value,'336');
move('position','337');assert.ok(get('results').hidden);
get('first').click();assert.equal(get('position').value,'1');
sweep('n',60,v=>{assert.equal(+get('kRange').max,v);assert.equal(status('total'),'1')});
sweep('k',60,v=>{assert.equal(get('items').children.length,v);assert.equal(status('total'),String(counts(60,v).ordered))});
get('last').click();assert.equal(get('items').children[0].textContent,'60');
const file=await roundTrip('n',61);
move('nRange',0);assert.equal(get('k').value,'0');assert.equal(status('total'),'1');
assert.ok(get('kRange').disabled);
await load('binomial');
assert.equal(status('answer').split(' ')[0],'63/256');
await upload(file);assert.match(status('portableStatus'),/this tool/);
sweep('n',60,v=>assert.equal(get('bars').children.length,v+1));
sweep('p',100,v=>{
  const r=get('bars').children;
  assert.equal(r.length,61);
  const values=get('rows').children.map(row=>{
    const [a,b=1]=row.children[1].textContent.split('/').map(Number);
    return a/b;
  });
  const peak=Math.max(...values);
  for(let i=0;i<=60;i++)
    assert.ok(Math.abs(parseFloat(r[i].children[0].style.height)-100*values[i]/peak)<1e-10);
  assert.ok(Math.abs(values.reduce((s,x,i)=>s+x*i,0)-.6*v)<1e-10);
});
move('event','ge');move('pRange',35);
sweep('k',60,v=>{
  get('bars').children.forEach((b,i)=>{
    assert.equal(b['aria-pressed'],String(i===v));
    assert.equal(b.children[0].className,i>=v?'included':'');
  });
});
get('bars').children[20].click();assert.equal(get('kRange').value,'20');
assert.equal((await download('csv')).split('\n').length,62);
await roundTrip('p',100.5);
move('nRange',0);assert.equal(status('answer'),'1');
assert.equal(get('bars').children.length,1);
assert.match(status('check'),/zero trials/);
const pending=await seal({format:'omrl-experiment',version:1,module:'conditional.html',
  state:{a:0,b:2,c:7,d:0,given:'B'}});
let consumed=false;
globalThis.sessionStorage={getItem:key=>key==='omrl-pending-upload'?pending:null,removeItem(){consumed=true}};
globalThis.history={replaceState(){}};
location.search='?restore=1';
await load('conditional');
assert.equal(get('pending').hidden,false);
await get('restore').click();
assert.equal(status('answer'),'0');assert.ok(consumed&&get('pending').hidden);
get('reset').click();location.search='';
assert.match(status('answer'),/^3\/5 /);get('reverse').click();assert.match(status('answer'),/^3\/4 /);
get('empty').click();assert.match(status('answer'),/^Undefined/);assert.ok(get('track').hidden);
assert.ok((await download('csv')).includes(',,,undefined,'));
move('c',1);assert.match(status('calculation'),/0 successes among 1 observation in/);
move('a',1);assert.match(status('calculation'),/1 success among 2 observations in/);
move('a',0);move('c',10);assert.equal(status('answer'),'0');assert.ok(!get('track').hidden);
get('independent').click();assert.match(status('test'),/^Yes/);
for(const key of 'abcd'){
  sweep(key,1000,v=>{
    const [a,b,c,d]=Array.from('abcd',k=>+get(k).value);
    assert.equal(+status('c'+key),v);
    assert.equal(+status('sumAll'),a+b+c+d);
    assert.equal(status('test').startsWith('Yes'),a*d===b*c);
    assert.equal(parseFloat(get('fill').style.width),100*(a/(a+c)));
  });
}
move('given','notA');await roundTrip('a',1001);
for(const k of 'abcd')move(k,0);
assert.ok(get('results').hidden);assert.match(status('error'),/empty/);
await load('laboratory');
get('form').reset=()=>{get('file').files=[];get('title').value='';get('notes').value=''};
get('title').value='A counting experiment';
get('notes').value='Test attachment';
get('file').files=[new File([file],'counting.json')];await get('file').onchange();
assert.match(status('attachmentCount'),/1 experiment attached/);
await get('form').onsubmit({preventDefault(){}});
assert.match(status('status'),/saved locally/);
const backup=(await unseal(await download('backup'))).work.payload;
assert.deepEqual(backup.records[0].experiments[0].experiment,(await unseal(file)).work.payload);
console.log(sweeps,'slider positions, event boundaries, chart values, CSV and restore checks passed');
