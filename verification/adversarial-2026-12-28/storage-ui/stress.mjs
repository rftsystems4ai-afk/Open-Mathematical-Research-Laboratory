import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {load,get,download} from '../../../tests/page-fixture.mjs';
import {recognise,encode,decode,NOTEBOOK_FIELDS} from '../../../mathematical-engine/storage/portable.mjs';
import {seal,unseal} from '../../../mathematical-engine/storage/integrity.mjs';
import {emptyDraft,upgradeNotebook,entryFromDraft,mergeNotebook,importAttachment} from '../../../mathematical-engine/storage/notebook.mjs';
const seed=0x4f4d524c;let rnd=seed;
function random(){rnd^=rnd<<13;rnd^=rnd>>>17;rnd^=rnd<<5;return (rnd>>>0)/2**32}
const date='2026-12-28T00:00:00.000Z';
const moduleSource=readFileSync(new URL('../../../mathematical-engine/storage/portable.mjs',import.meta.url),'utf8');
const modules=[...moduleSource.matchAll(/'([a-z-]+\.html)'/g)].map(x=>x[1]);
const details=[];const counts={passed:0,failed:0};
async function trial(name,func){try{await func();details.push({name,status:'pass'});counts.passed++}catch(e){details.push({name,status:'fail',message:e.message});counts.failed++}}
for(let n=0;n<210;n++){
 const experiment={format:'omrl-experiment',version:1,module:modules[n%modules.length],state:{testSynthetic:true,values:Array.from({length:1+Math.floor(random()*10)},()=>random()*2-1),note:'字🙂#'+n}};
 const payload={version:2,records:[entryFromDraft({...emptyDraft(),title:'Synthetic '+n,mode:'formal',notes:'arbitrary λ Δ \n',sections:{question:'Probe '+n},experiments:[{name:'test',integrity:'legacy',experiment}]},'id-'+n,date)]};
 await trial('portable round trip '+n,async()=>{assert.deepEqual((await unseal(await seal(experiment))).work.payload,experiment);assert.deepEqual(decode(encode(payload)).payload,payload);assert.deepEqual((await unseal(await seal(payload))).work.payload,payload);});
 await trial('tamper reject '+n,async()=>{const x=JSON.parse(await seal(experiment));x.body=x.body.replace('testSynthetic','testCounterexample');await assert.rejects(unseal(JSON.stringify(x)),/checksum/i)});
 await trial('record conflict invariant '+n,()=>{const bad=structuredClone(payload);bad.records[0].notes+='corrupt';assert.throws(()=>mergeNotebook(payload,bad,'test-id',date),/conflicting/i);assert.deepEqual(payload.records[0].notes,'arbitrary λ Δ \n')});
}
const basic={format:'omrl-experiment',version:1,module:'roots.html',state:{a:1}};
for(const value of [null,0,[],{}, {format:'omrl-work',version:2,kind:'experiment',payload:basic},{format:'omrl-work',version:1,kind:'notebook',payload:basic},{...basic,module:'../roots.html'},{...basic,version:2},{...basic,state:[]},{...basic,module:'https://evil.invalid/test.html'}, {format:'omrl-integrity',version:2,algorithm:'SHA-256',body:'{}',checksum:'0'.repeat(64)}]){
 await trial('malformed reject '+JSON.stringify(value),()=>assert.rejects(unseal(JSON.stringify(value))));
}
for(const size of [1000001,5000001]){
 await trial('byte limit '+size,()=>assert.rejects(importAttachment('a'.repeat(size),'synthetic.json'),/size/i));
}
await trial('Unicode byte limit',()=>assert.rejects(unseal(JSON.stringify({...basic,state:{text:'é'.repeat(2500001)}})),/size limit/i));
await trial('large complete record',async()=>{const d={...emptyDraft(),title:'T'.repeat(160),notes:'é'.repeat(20000),sections:Object.fromEntries(NOTEBOOK_FIELDS.slice(0,4).map(k=>[k,'z'.repeat(20000)]))};const b={version:2,records:[entryFromDraft(d,'big',date)]};assert.deepEqual((await unseal(await seal(b))).work.payload,b)});
await trial('large overflow record',()=>assert.throws(()=>recognise({version:2,records:[],draft:{...emptyDraft(),sections:Object.fromEntries(NOTEBOOK_FIELDS.slice(0,5).map(k=>[k,'z'.repeat(20000)]))}})));
await trial('forged verified attachment in unchecked notebook should not retain checksum-matched label',async()=>{
 const unverified={version:2,records:[],draft:{...emptyDraft(),title:'Synthetic',experiments:[{name:'claim',integrity:'checksum-matched',experiment:basic}]}};
 const {work,integrity}=await unseal(JSON.stringify(unverified));assert.equal(integrity,'unverified-legacy');
 assert.notEqual(upgradeNotebook(work).draft.experiments[0].integrity,'checksum-matched');
});
// Actual notebook page module, with shared synthetic localStorage backing. The
// second-tab write below simulates a concurrent storage write after tab A mounts.
await load('laboratory');
const second=entryFromDraft({...emptyDraft(),title:'Second tab',notes:'Do not lose'},'second-id',date);
localStorage.setItem('omrl-notebook-v2',JSON.stringify({version:2,records:[second]}));
get('title').value='First tab';get('notes').value='Also preserve';
await get('form').onsubmit({preventDefault(){}});
const actual=JSON.parse(localStorage.getItem('omrl-notebook-v2'));
await trial('notebook concurrent record save preserves both records',()=>assert.deepEqual(actual.records.map(r=>r.title).sort(),['First tab','Second tab']));
details.push({observation:'concurrent storage after save',titles:actual.records.map(r=>r.title),status:get('status').textContent});
await load('model-studio');
function deferred(){let finish,fail;const promise=new Promise((a,b)=>{finish=a;fail=b});return {promise,finish,fail}}
function select(id,d){get(id).files=[{size:100,text:()=>d.promise}];return get(id).onchange()}
let first=deferred(),latest=deferred();
let p1=select('trainingFile',first),p2=select('trainingFile',latest);
first.finish('x,y\n1,11\n2,22');await p1;latest.finish('x,y\n1,33\n2,44');await p2;
await trial('latest-selected training CSV wins',()=>assert.equal(get('training').value,'x,y\n1,33\n2,44'));
details.push({observation:'concurrent CSV result',value:get('training').value,status:get('status').textContent});
first=deferred();p1=select('trainingFile',first);
get('demo').click();await get('freeze').click();
first.fail(Error('synthetic slow file read error'));await p1;
await trial('late CSV read exception cannot overwrite newer frozen-plan state',()=>assert.equal(get('error').textContent,''));
details.push({observation:'late read failure',error:get('error').textContent,status:get('status').textContent,resultsHidden:get('results').hidden});

get('demo').click();get('question').value='older plan';get('question').oninput();await get('freeze').click();const oldPlan=await download('portableSave');
get('question').value='latest plan';get('question').oninput();await get('freeze').click();const latestPlan=await download('portableSave');
get('demo').click();
first=deferred();latest=deferred();p1=select('portableLoad',first);p2=select('portableLoad',latest);
first.finish(oldPlan);await p1;latest.finish(latestPlan);await p2;
await trial('latest-selected studio work file wins',()=>assert.equal(get('question').value,'latest plan'));
details.push({observation:'concurrent Studio restore result',question:get('question').value,status:get('portableStatus').textContent});
const src=readFileSync(new URL('../../../sw.js',import.meta.url),'utf8');
const scope='https://omrl.invalid/lab/',events={},stored=new Map(), cache={async addAll(rs){for(const r of rs)stored.set(r.url,'offline-install-version')},async add(r){stored.set(r.url,'offline-install-version')},async match(r,{ignoreSearch}){const v=stored.get(ignoreSearch?r.url.split('?')[0]:r.url);return v?new Response(v):undefined}};
let online=true;
const self={registration:{scope},location:new URL(scope),addEventListener:(k,v)=>events[k]=v,skipWaiting(){},clients:{claim(){}}};
runInNewContext(src,{self,caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},Request,Response,URL,fetch:async(r)=>{if(!online)throw Error('offline');return new Response('network-latest-version')}});
await new Promise(resolve=>events.install({waitUntil:resolve}));
function fetchEvent(url,method='GET'){return new Promise(resolve=>{let called=false;events.fetch({request:new Request(url,{method}),respondWith(p){called=true;resolve(p)}});if(!called)resolve(null)})}
for(const module of modules){online=false;await trial('offline route '+module,async()=>assert.equal((await fetchEvent(scope+module+'?restore=1')).status,200));}
await trial('offline missing response',async()=>assert.equal((await fetchEvent(scope+'missing')).status,503));
await trial('scope bypass',async()=>assert.equal(await fetchEvent('https://else.invalid/lab/index.html'),null));
await trial('POST bypass',async()=>assert.equal(await fetchEvent(scope+'index.html','POST'),null));
online=true;const onlineBody=await(await fetchEvent(scope+'mathematical-engine/storage/portable.mjs?v=999')).text();online=false;const offlineBody=await(await fetchEvent(scope+'mathematical-engine/storage/portable.mjs?v=999')).text();
await trial('query-version resource content preserved across online/offline',()=>assert.equal(offlineBody,onlineBody));
details.push({observation:'query version resource',onlineBody,offlineBody,scope:'simulated worker; not browser lifecycle'});
const result={seed,modules:modules.length,counts,details,scope:'synthetic direct API and real page handlers with existing light DOM double, simulated worker only'};
writeFileSync(new URL('rerun-results.json',import.meta.url),JSON.stringify(result,null,2));
console.log(JSON.stringify({seed,modules:modules.length,counts,failures:details.filter(x=>x.status==='fail'||x.observation)},null,2));
