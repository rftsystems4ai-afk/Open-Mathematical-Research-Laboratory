// Run real page modules with lightweight DOM doubles. Does not test layout,
// native controls, painting, downloads or service worker lifecycle.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seal} from '../mathematical-engine/storage/integrity.mjs';
let elements,downloads;
const get=id=>elements.get(id);
class Element {
  children=[];dataset={};style={};files=[];options=[];_value='';set value(v){this._value=String(v)} get value(){return this._value} textContent='';checked=false;
  set id(v){elements.set(v,this)}
  set innerHTML(v){this.html=v;parse(v)}
  get innerHTML(){return this.html}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.textContent='';this.children=els}
  querySelector(){return null}
  querySelectorAll(){return this.children.flatMap(e=>e.children??[]).filter(e=>e.type==='range')}
  addEventListener(k,v){this['on'+k]=v}
  getContext(){return new Proxy({},{get:()=>()=>{}})}
  insertRow(){const row=new Element();this.append(row);return row}
  click(){if(this.href)downloads.push(this.href);return this.onclick?.()}
  setCustomValidity(){}
  remove(){}
}
function parse(src){
  for(const match of src.matchAll(/<[^<>]+?\bid="([^"]+)"[^<>]*>/g)){
    const e=new Element(); e.id=match[1];e.value=/value="([^"]*)"/.exec(match[0])?.[1]??'';
    e.checked=match[0].includes(' checked');
    if(match[0].startsWith('<select')){
      const s=src.slice(match.index).split('</select>')[0];
      e.options=[...s.matchAll(/<option([^>]*)>([^<]*)/g)].map(([,a,v])=>({value:/value="([^"]*)"/.exec(a)?.[1]??v,selected:a.includes('selected')}));
      e.value=(e.options.find(o=>o.selected)??e.options[0])?.value??'';
    }
  }
}
const store=new Map();
Object.assign(globalThis,{
  window:globalThis,location:{search:''},cancelAnimationFrame(){},addEventListener(){},
  confirm:()=>true,prompt:()=> 'Audit',localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  document:{getElementById:get,createElement:()=>new Element(),createElementNS:()=>new Element(),
    addEventListener(){},querySelectorAll:()=>[],body:new Element()}
});
async function load(page){
  elements=new Map();downloads=[];
  const html=readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8');
  parse(html.split('<script')[0]);
  const script=html.split('<script type="module">')[1].split('</script>')[0]
    .replaceAll('./mathematical-engine/',new URL('../mathematical-engine/',import.meta.url).href);
  try{await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'))}
  catch(e){throw Error(page+': '+e.message+' '+e.stack.split('\n')[1]?.slice(-20))}
}
function apply(s){
  const input=get('expr');input.value=s;input.oninput();
  if(get('apply'))get('apply').click();else get('form').onsubmit({preventDefault(){}});
}
async function download(id){
  await get(id).click();
  const url=downloads.pop();
  assert.ok(url,'Missing download for '+id);
  return (await fetch(url)).text();
}
async function upload(data){
  get('portableLoad').files=[new File([data],'audit.json')];
  await get('portableLoad').onchange();
}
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
