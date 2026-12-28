import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {seal} from '../mathematical-engine/storage/integrity.mjs?v=91';
import {exampleSystem} from '../mathematical-engine/models/coupled-system.mjs?v=91';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=91';
import {emptyDraft,entryFromDraft} from '../mathematical-engine/storage/notebook.mjs?v=91';
let worker;
globalThis.Worker=class{postMessage(data){this.data=data;worker=this}terminate(){}complete(){this.onmessage({data:{ok:true,output:runResearchAction(this.data.spec,this.data.action,this.data.options)}})}};
const storage=new Map();globalThis.sessionStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
globalThis.history={replaceState(){}};
function file(body){return new File([body],'synthetic.json')}
function select(id,f){get(id).files=[f];return get(id).onchange()}
function promise(){let resolve,reject;const data=new Promise((a,b)=>{resolve=a;reject=b});return {data,resolve,reject}}
test('coupled portable exact schema, previous release migration, invalid ranges fail before mutating graph',async()=>{
 await load('coupled-system');get('simulate').click();worker.complete();
 const raw=await download('saveWork'),payload=JSON.parse(JSON.parse(raw).body).payload;
 const before=get('network').children.length;const duration=get('duration').value;
 for(const [k,v] of Object.entries({duration:'not-a-number',steps:'2001',method:'eval',eqTolerance:'0',eqIterations:'1.5',contCount:'1',seed:'-1',trials:'101',weightRelative:'1.1',initialAbsolute:'-1',threshold:'-1',positiveWeights:'true',pertRefine:1,refinementTolerance:'-1',period:'0',periodSteps:'3',closureTolerance:'0',derivativeTolerance:'0.1',contParam:'invalid variable',unknownControl:'1'})){
  const bad=structuredClone(payload);bad.state.settings[k]=v;bad.state.spec=exampleSystem('oscillator');
  await select('workFile',file(await seal(bad)));assert.match(get('fileStatus').textContent,/not restored/i,k);
  assert.equal(get('duration').value,duration,k);assert.equal(get('network').children.length,before,k);assert.equal(get('exportResult').disabled,false,k);
 }
 const partial=structuredClone(payload);delete partial.state.settings.steps;await select('workFile',file(await seal(partial)));
 assert.match(get('fileStatus').textContent,/not restored/i);
 const old=structuredClone(payload);for(const key of ['period','periodSteps','closureTolerance','derivativeTolerance','variationalSteps','mapTolerance','unitMargin','rotations','neutralVectors','observableDefinitions'])delete old.state.settings[key];
 old.state.spec=exampleSystem('oscillator');get('period').value='123';await select('workFile',file(await seal(old)));
 assert.match(get('fileStatus').textContent,/Older control schema/);assert.equal(get('period').value,'6.283185307179586');assert.equal(get('network').children.length,0);
 assert.match(get('graph-caption').textContent,/Run a numeric investigation/);
 const previous=structuredClone(payload);for(const key of ['variationalSteps','mapTolerance','unitMargin','rotations','neutralVectors','observableDefinitions'])delete previous.state.settings[key];get('rotations').value='0,1,3';await select('workFile',file(await seal(previous)));assert.match(get('fileStatus').textContent,/Older control schema/);assert.equal(get('rotations').value,'');assert.equal(get('variationalSteps').value,'100');
});
test('homepage overlapping file selections are last-selected-wins in both orders and stale rejection is ignored',async()=>{
 await load('index');
 const a=await seal({format:'omrl-experiment',version:1,module:'rational-enclosure.html',state:{}}),b=await seal({format:'omrl-experiment',version:1,module:'equation-reconstruction.html',state:{}});
 for(const oldFirst of [true,false]){
  storage.clear();location.href='';const old=promise(),latest=promise(),p=select('upload-file',{size:1,text:()=>old.data}),q=select('upload-file',{size:1,text:()=>latest.data});
  if(oldFirst){old.resolve(a);await p;assert.equal(location.href,'');latest.resolve(b);await q}else{latest.resolve(b);await q;old.resolve(a);await p}
  assert.equal(storage.get('omrl-pending-upload'),b);assert.equal(location.href,'./equation-reconstruction.html?restore=1');
 }
 const old=promise(),latest=promise(),p=select('upload-file',{size:1,text:()=>old.data}),q=select('upload-file',{size:1,text:()=>latest.data});
 latest.resolve(b);await q;old.reject(Error('stale synthetic failure'));await p;assert.equal(get('upload-status').textContent,'');
});
test('notebook pending cancellation before awaited verification forbids persistence',async()=>{
 const key='omrl-notebook-v2';for(const k of [key,key+'-draft','omrl-notebook-v1','omrl-notebook-v1-draft'])localStorage.removeItem(k);
 storage.set('omrl-pending-upload',await seal({version:2,records:[entryFromDraft({...emptyDraft(),title:'Synthetic record'},'one','2026-12-28T00:00:00Z')]}));
 location.search='?restore=1';location.pathname='/laboratory.html';location.hash='';
 let notice;document.querySelector=()=>({prepend:n=>notice=n});
 await load('laboratory');for(let i=0;i<20&&!notice;i++)await new Promise(r=>setTimeout(r,5));assert.ok(notice);
 const restoring=notice.children[0].click();notice.children[1].click();await restoring;
 assert.equal(localStorage.getItem(key),null);assert.match(get('status').textContent,/cancelled/);assert.equal(storage.has('omrl-pending-upload'),false);
});
