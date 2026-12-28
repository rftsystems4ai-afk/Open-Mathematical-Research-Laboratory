import assert from 'node:assert/strict';
import {load,get,download,upload} from './page-fixture.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
import {network} from '../mathematical-engine/discrete/networks.mjs';
import {truth} from '../mathematical-engine/discrete/logic.mjs';
import {sets} from '../mathematical-engine/discrete/sets.mjs';
import {processLaw} from '../mathematical-engine/discrete/process.mjs';
import {bisect} from '../mathematical-engine/polynomial/bisection.mjs';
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
function sweep(id,max,verify){
  const slider=get(id+'Range');
  assert.equal(+slider.max,max);assert.equal(+slider.min,0);assert.equal(+slider.step,1);
  for(let i=0;i<=max;i++){
    move(id+'Range',i);valid();assert.equal(+get(id).value,i);verify(i);positions++;
  }
}

await load('graph');valid();
assert.equal(txt('path'),'1 → 2 → 4 → 5 → 6');
assert.equal(get('toggles').children.length,15);
get('islands').click();assert.match(txt('path'),/No path/);
get('toggles').children[4].click();assert.equal(txt('path'),'1 → 6');
assert.equal(get('toggles').children[4]['aria-pressed'],'true');
assert.ok(get('lines').innerHTML.includes('stroke-width="8"'));
get('nodes').children[2].click();get('nodes').children[4].click();
assert.equal(get('source').value,'3');assert.equal(get('target').value,'5');
assert.equal((await replay('edges','1-2,2-1')).split('\n').length,7);
for(const bad of ['1-1','0-2','1-7','2.5-4','1-2,','1->2']){move('edges',bad);invalid()}
move('edges','');move('source','1');move('target','1');move('order','1');valid();
assert.equal(txt('path'),'1');assert.match(txt('kind'),/Tree ✓/);
const complete=network({order:'10',source:'1',target:'10',edges:Array.from({length:10},(_,i)=>
  Array.from({length:i},(_,j)=>(j+1)+'-'+(i+1))).flat().join(',')});
assert.equal(complete.pairs.length,45);assert.ok(!complete.bipartite&&complete.cycle);

await load('logic');valid();
assert.match(txt('answer'),/Equivalent/);
get('converse').click();assert.match(txt('verdict'),/counterexample/);
get('bits').children[0].click();assert.match(txt('verdict'),/agree/);
get('witness').click();assert.match(txt('verdict'),/counterexample/);
assert.equal((await replay('left','P ->')).split('\n').length,5);
for(const bad of ['A B','(A','A)','', 'A&&B','P->->Q','A|B|C|D|E|F|G','A = B','!!','ñ','A< - >B']){move('left',bad);invalid()}
for(const [left,right] of [['a -> b -> c','A → (B → C)'],['!P & Q | R','(¬P ∧ Q) ∨ R'],['0 -> 0','1'],['P <-> Q','(P -> Q) & (Q -> P)']])
  assert.equal(truth({left,right}).first,-1);
assert.equal(truth({left:'!P&P',right:'P|!P'}).lKind,'Contradiction');

await load('sets');valid();get('region3').click();assert.equal(txt('answer'),'{3, 4}');
get('bButtons').children[0].click();assert.equal(txt('answer'),'{1, 3, 4}');
assert.equal(get('zone3').fill,'#92d7c1');assert.equal(get('zone1').fill,'#edf2f8');
assert.match(await replay('a','99'),/1,1,1,1,intersection/);
move('a','1,1,1');valid();assert.match(txt('repeat'),/ignored/);
move('b','1,,2');invalid();get('empty').click();move('universe','');valid();
assert.equal(txt('answer'),'∅');
assert.throws(()=>sets({a:'',b:'',universe:'',operation:'toString'}));

await load('markov');valid();
get('cycle').click();assert.match(txt('conclusion'),/does not converge/);
get('more').click();assert.equal(txt('answer'),'P(A) = 0');
get('stuck').click();assert.match(txt('conclusion'),/absorbing/);
get('reset').click();
function verifyChain(){
  const p=+get('ab').value/100,q=+get('ba').value/100,n=+get('steps').value,z=+get('start').value/100;
  const limit=p+q?q/(p+q):z;
  assert.equal(get('rows').children.length,n+1);
  get('bars').children.forEach((b,i)=>{
    const expected=limit+(z-limit)*(1-p-q)**i;
    assert.ok(Math.abs(parseFloat(b.children[0].children[0].style.height)-100*expected)<1e-8);
  });
}
sweep('steps',60,verifyChain);
for(const k of ['ab','ba','start']){get('reset').click();sweep(k,100,verifyChain)}
get('fair').click();assert.match(txt('second'),/63\/256/);
assert.ok(get('extras').hidden);
sweep('steps',60,i=>{
  assert.equal(get('bars').children.length,i+1);
  assert.equal(+get('rows').children[0].children[0].textContent,-i||0);
  if(i%2)assert.match(txt('second'),/origin\) = 0$/);
});
move('steps',10);
sweep('ab',100,p=>{
  const h=get('bars').children.map(e=>parseFloat(e.children[0].style.height));
  const mean=h.reduce((a,x,j)=>a+(2*j-10)*x,0)/h.reduce((a,x)=>a+x,0);
  assert.ok(Math.abs(mean-(p/5-10))<1e-9);
});
get('bars').children[10].click();assert.match(txt('readout'),/Position 10 · P = 1/);
assert.match(await replay('steps',61),/10,100,10,1,1/);
assert.throws(()=>processLaw({mode:'walk',steps:1.1,ab:50,ba:0,start:0}));

await load('roots');valid();
sweep('steps',60,i=>{
  assert.equal(get('rows').children.length,i+1);
  const pts=get('plot').innerHTML.match(/points="([^"]+)"/)[1].split(' ');
  assert.equal(pts.length,161);
  for(const [j,pt] of pts.entries()){
    const [x,y]=pt.split(',').map(Number);
    assert.equal(x,30+j*4);assert.ok(Math.abs(y-(150-62*((1+j/160)**2-2)))<1e-10);
  }
  const marker=+get('plot').innerHTML.match(/<line x1="([^"]+)"/)[1];
  assert.ok(Math.abs((marker-30)/640+1-Math.SQRT2)<=2**(-1-i)+1e-15);
});
assert.equal((await replay('coefficients','1,,2')).split('\n').length,62);
get('touch').click();assert.match(txt('answer'),/Unresolved/);
assert.ok(!get('plot').innerHTML.includes('<line '));
get('endpoint').click();assert.match(txt('answer'),/Exact root at x = 1$/);
for(const bad of ['1/x','1e-7','1,.0000001','0,0','1,2,3,4,5,6,7,8,9,10']){move('coefficients',bad);invalid()}
const root=bisect({lo:'-1',hi:'1',coefficients:'1, −0.125',steps:60});
assert.equal(root.last.estimate,'0.125');assert.equal(root.last.error,'0');
assert.throws(()=>bisect({lo:'0',hi:'0',coefficients:'1,0',steps:1}));
console.log(positions,'slider positions checked. All five previews passed interaction, rejection, CSV and restore cases.');
