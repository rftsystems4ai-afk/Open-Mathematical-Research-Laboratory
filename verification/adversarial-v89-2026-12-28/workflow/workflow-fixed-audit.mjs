import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {resolve,dirname,relative} from 'node:path';
import {load,get,download} from '../../../tests/page-fixture.mjs';
import {runResearchAction} from '../../../mathematical-engine/models/coupled-system-workflow.mjs?v=89';
import {exampleSystem} from '../../../mathematical-engine/models/coupled-system.mjs?v=89';
import {encloseRationalBox} from '../../../mathematical-engine/models/rational-enclosure.mjs?v=89';
import {reconstructEquations} from '../../../mathematical-engine/models/equation-reconstruction.mjs?v=88';
import {seal,unseal} from '../../../mathematical-engine/storage/integrity.mjs?v=89';
import {emptyDraft,entryFromDraft,mergeNotebook,importAttachment} from '../../../mathematical-engine/storage/notebook.mjs?v=89';
const ROOT=resolve('../../..'), seed=0x4f4d4c39;let rr=seed;const rand=()=>{rr^=rr<<13;rr^=rr>>>17;rr^=rr<<5;return(rr>>>0)/2**32};
const records=[];const count={pass:0,fail:0};async function test(name,f){try{await f();records.push({name,status:'pass'});count.pass++}catch(e){records.push({name,status:'fail',message:e.message});count.fail++}}
const plain=v=>JSON.parse(JSON.stringify(v));
const obs=(name,data)=>records.push({observation:name,data});
const scope='https://synthetic.invalid/lab/',sw=readFileSync(ROOT+'/sw.js','utf8'),events={},cache=new Map(),deleted=[];let online=true,failInstall=false,skipped=false,claimed=false;
const c={async addAll(rs){if(failInstall)throw Error('synthetic interrupted');for(const r of rs){assert.equal(r.cache,'reload');const path=new URL(r.url).pathname.slice('/lab/'.length)||'index.html';assert.ok(existsSync(ROOT+'/'+path),path);cache.set(r.url,r.url)}},async add(r){const path=new URL(r.url).pathname.slice('/lab/'.length);assert.ok(existsSync(ROOT+'/'+path));cache.set(r.url,r.url)},async match(r,{ignoreSearch}){const target=ignoreSearch?r.url.split('?')[0]:r.url;const v=[...cache].find(([k])=>(ignoreSearch?k.split('?')[0]:k)===target)?.[1];return v?new Response(v):undefined}};
const self={registration:{scope},location:new URL(scope),addEventListener:(k,v)=>events[k]=v,skipWaiting(){skipped=true},clients:{claim(){claimed=true}}};
runInNewContext(sw,{self,caches:{open:async()=>c,keys:async()=>['omrl-core-v87','omrl-core-v89','unrelated'],delete:async k=>deleted.push(k)},Request,Response,URL,fetch:async(r,o)=>{if(!online)throw Error('offline');assert.equal(o.cache,'no-cache');return new Response('online:'+r.url)}});
const fire=k=>new Promise(resolve=>events[k]({waitUntil:resolve}));
const fetchEvent=(url,method='GET')=>new Promise(resolve=>{let handled=false;events.fetch({request:new Request(url,{method}),respondWith(p){handled=true;resolve(p)}});if(!handled)resolve(null)});
failInstall=true;await test('worker interrupted install does not activate',async()=>{await assert.rejects(fire('install'));assert.equal(skipped,false)});failInstall=false;
await test('worker complete install all actual cached paths exist',async()=>{await fire('install');assert.equal(skipped,true);await fire('activate');assert.deepEqual(deleted,['omrl-core-v87']);assert.equal(claimed,true)});
online=false;
for(const k of cache.keys())await test('offline exact cache '+k.slice(scope.length),async()=>assert.equal((await fetchEvent(k)).status,200));
for(const name of ['coupled-system','equation-reconstruction','rational-enclosure','laboratory','model-studio','linear'])await test('offline navigation restore '+name,async()=>assert.equal((await fetchEvent(scope+name+'.html?restore=1')).status,200));
for(const name of ['shared-components/rational-enclosure-view.mjs','mathematical-engine/storage/integrity.mjs','shared-components/coupled-system-view.mjs','mathematical-engine/parser/expression.mjs'])await test('unknown cache version '+name,async()=>assert.equal((await fetchEvent(scope+name+'?v=999')).status,503));
await test('worker excludes sibling scope and POST',async()=>{assert.equal(await fetchEvent('https://synthetic.invalid/labs/index.html'),null);assert.equal(await fetchEvent(scope+'index.html','POST'),null)});
const resources=[...cache.keys()].map(k=>k.slice(scope.length));
const paths=new Set(resources.map(s=>s.split('?')[0]).filter(Boolean));const depPaths=[];
for(const path of paths){if(!/\.(?:html|mjs|js)$/.test(path))continue;const src=readFileSync(ROOT+'/'+path,'utf8');const refs=[];
 for(const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g))refs.push(m[1]);
 if(path.endsWith('.html'))for(const m of src.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["'](\.{1,2}\/[^"']+\.(?:mjs|js|css)(?:\?[^"']*)?)["']/g))refs.push(m[1]);
 for(const ref of refs){const target=new URL(ref,scope+path);if(target.origin!==new URL(scope).origin||!target.pathname.startsWith('/lab/'))continue;const key=target.href.slice(scope.length);if(!/\.(?:mjs|js|css)(?:\?|$)/.test(key))continue;depPaths.push({path,key});}
}
for(const {path,key} of depPaths)await test('offline dependency '+path+' -> '+key,async()=>assert.equal((await fetchEvent(scope+key)).status,200));
obs('worker coverage',{cached:cache.size,dependencyReferences:depPaths.length,scope:'simulated worker; no browser lifecycle'});
const cli=request=>{const p=spawnSync(process.execPath,[ROOT+'/tools/run-research.mjs'],{cwd:ROOT,input:JSON.stringify(request),encoding:'utf8',maxBuffer:10*1024*1024});assert.ok(p.stdout,p.stderr);return {status:p.status,data:JSON.parse(p.stdout)}};
function capture(url){return JSON.parse(JSON.parse(url).body).payload}
function select(id,f){get(id).files=[f];return get(id).onchange()}
function file(raw){return new File([raw],'synthetic.json')}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
let waiting;globalThis.Worker=class{postMessage(data){this.data=data;waiting=this}terminate(){this.terminated=true}complete(){try{this.onmessage({data:{ok:true,output:runResearchAction(this.data.spec,this.data.action,this.data.options)}})}catch(e){this.onmessage({data:{ok:false,error:e.message}})}}};
const session=new Map();globalThis.sessionStorage={getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)};globalThis.history={replaceState(){}};
location.pathname='/lab/coupled-system.html';location.hash='';location.search='';
await load('coupled-system');
for(const action of ['simulate','refine','equilibrium','continuation','perturb','periodic']){
 if(action==='continuation'){get('preset').value='pitchfork';get('loadPreset').click()}
 if(action==='perturb'){get('preset').value='diffusion';get('loadPreset').click()}
 if(action==='periodic'){get('preset').value='rotation';get('loadPreset').click()}
 get(action).click();waiting.complete();
 await test('actual coupled UI worker action '+action,async()=>{const report=JSON.parse(await download('exportResult'));const res=cli({type:'coupled',spec:report.spec,action:report.action,options:report.settings});assert.equal(res.status,0);const {format,version,...out}=report;assert.deepEqual(res.data.result,out)});
}
get('preset').value='diffusion';get('loadPreset').click();get('simulate').click();waiting.complete();
const report=JSON.parse(await download('exportResult')),csv=await download('exportCSV');
await test('coupled trajectory table/CSV parity',()=>{const lines=csv.split('\n');assert.equal(lines.length,report.result.times.length+1);for(let i=0;i<report.result.times.length;i++){const cells=lines[i+1].split(',').map(s=>Number(JSON.parse(s)));assert.deepEqual(cells,[report.result.times[i],...report.result.states[i]])}});
const settings=await download('saveWork'),payload=capture(settings);const graphBefore=get('network').children.length;
const other=structuredClone(payload);other.state.spec=exampleSystem('oscillator');
let alt;try{alt=await seal(other)}catch{}// choose explicit valid alternate if example name not supported
if(!alt)throw Error('unexpected seal failure');
await select('workFile',file(alt));
await test('coupled restoring different system erases stale network graph',()=>{assert.equal(get('network').children.length,0);assert.match(get('graph-caption').textContent,/Run a numeric investigation/)});
obs('coupled restore network',{before:graphBefore,after:get('network').children.length,status:get('fileStatus').textContent,caption:get('graph-caption').textContent});
const invalid=structuredClone(payload);invalid.state.settings.duration='not-a-number';await select('workFile',file(await seal(invalid)));
await test('coupled bad restored duration rejected at restore boundary',()=>assert.match(get('fileStatus').textContent,/not restored/i));obs('coupled malformed control accepted',{duration:get('duration').value,status:get('fileStatus').textContent});
const partial=structuredClone(payload);partial.state.settings={};await select('workFile',file(await seal(partial)));
await test('coupled incomplete portable control schema rejected',()=>assert.match(get('fileStatus').textContent,/not restored/i));obs('coupled partial settings accepted',{duration:get('duration').value,status:get('fileStatus').textContent});
await select('workFile',file(settings));await test('coupled valid settings restored',()=>assert.match(get('fileStatus').textContent,/checksum matched/i));
await select('workFile',file(JSON.stringify(payload)));await test('coupled legacy clearly qualified',()=>assert.match(get('fileStatus').textContent,/legacy.*checksum unverified/i));
const bad=JSON.parse(settings);bad.body=bad.body.replace('duration','duratioX');await select('workFile',file(JSON.stringify(bad)));await test('coupled corrupt settings rejected',()=>assert.match(get('fileStatus').textContent,/checksum mismatch/i));
get('simulate').click();const old=waiting;get('cancelRun').click();old.complete();await test('coupled stale worker cancelled',()=>{assert.match(get('status').textContent,/cancelled/);assert.equal(get('exportResult').disabled,true)});
await load('equation-reconstruction');get('run').click();
const eq=await download('portableSave'),eqPayload=capture(eq);
await test('equation UI exported metrics match CLI',()=>{const r=cli({type:'reconstruction',spec:eqPayload.state.spec});assert.equal(r.status,0);for(let i=0;i<r.data.result.candidates.length;i++){const {rows,...s}=r.data.result.candidates[i],{toleranceAssessment,...t}=eqPayload.state.resultSummary[i];assert.deepEqual(t,s)}});
await select('portableLoad',file(JSON.stringify(eqPayload)));await test('equation legacy rejected without replacing',()=>assert.match(get('portableStatus').textContent,/checksummed/));
const eqFake=structuredClone(eqPayload);eqFake.state.resultSummary=[{training:{rmse:-9}}];await select('portableLoad',file(await seal(eqFake)));await test('equation forged output regenerated',()=>assert.match(get('portableStatus').textContent,/regenerated/));
await load('rational-enclosure');get('run').click();
const rational=await download('portableSave'),rPayload=capture(rational);
await test('rational UI exact report matches CLI',()=>assert.deepEqual(cli({type:'enclosure',spec:rPayload.state.spec}).data.result,rPayload.state.result));
const rFake=structuredClone(rPayload);rFake.state.result.exactLower='999';await select('portableLoad',file(await seal(rFake)));await test('rational forged output regenerated',()=>assert.notEqual(get('exactLower').textContent,'999'));
await select('portableLoad',file(JSON.stringify(rPayload)));await test('rational legacy rejected',()=>assert.match(get('portableStatus').textContent,/checksummed/));
for(let i=0;i<30;i++){
 const x=Math.floor(rand()*21)-10,y=x+Math.floor(rand()*8);const spec={expression:'x^2+1',bindings:{x:[String(x),String(y)]}};
 const p={format:'omrl-experiment',version:1,module:'rational-enclosure.html',state:{schema:1,spec,result:encloseRationalBox(spec)}};
 await test('synthetic exact portable roundtrip '+i,async()=>assert.deepEqual((await unseal(await seal(p))).work.payload,plain(p)));
 await test('synthetic exact CLI parity '+i,()=>assert.deepEqual(cli({type:'enclosure',spec}).data.result,plain(p.state.result)));
 await test('synthetic notebook attachment '+i,async()=>{const a=await importAttachment(await seal(p),'synthetic');assert.equal(a.integrity,'checksum-matched');assert.deepEqual(a.experiment,plain(p))});
}
await load('index');
const first=deferred(),last=deferred();let p=select('upload-file',{size:10,text:()=>first.promise}),q=select('upload-file',{size:10,text:()=>last.promise});
first.resolve(eq);await p;
await test('home overlapping latest selection defers older navigation',()=>assert.notEqual(location.href,'./equation-reconstruction.html?restore=1'));
obs('home overlap first completion',{href:location.href,pendingModule:session.get('omrl-pending-upload')?capture(session.get('omrl-pending-upload')).module:null});
last.resolve(rational);await q;
await test('home final handoff to newest file',()=>{assert.equal(location.href,'./rational-enclosure.html?restore=1');assert.equal(capture(session.get('omrl-pending-upload')).module,'rational-enclosure.html')});
const slow=deferred(),fast=deferred();p=select('upload-file',{size:10,text:()=>slow.promise});q=select('upload-file',{size:10,text:()=>fast.promise});fast.resolve(rational);await q;slow.resolve(eq);await p;
await test('home older late completion cannot overwrite latest pending file',()=>assert.equal(capture(session.get('omrl-pending-upload')).module,'rational-enclosure.html'));
obs('home overlap final pending',{href:location.href,module:capture(session.get('omrl-pending-upload')).module});
const date='2026-12-28T00:00:00Z',note={version:2,records:[entryFromDraft({...emptyDraft(),title:'Synthetic pending'},'note-pending',date)]};
const noteRaw=await seal(note);session.set('omrl-pending-upload',noteRaw);location.search='?restore=1';location.pathname='/lab/laboratory.html';
const localKey='omrl-notebook-v2';for(const key of [localKey,localKey+'-draft','omrl-notebook-v1','omrl-notebook-v1-draft'])localStorage.removeItem(key);
let notice;document.querySelector=()=>({prepend:n=>{notice=n}});
await load('laboratory');for(let i=0;i<20&&!notice;i++)await new Promise(r=>setTimeout(r,5));
await test('notebook pending handoff appears',()=>assert.ok(notice));
if(notice){
 const restore=notice.children[0].click();notice.children[1].click();await restore;
 await test('notebook pending cancel stops running restore',()=>assert.equal(localStorage.getItem(localKey),null));
 obs('notebook cancel during restore',{stored:localStorage.getItem(localKey),pending:session.has('omrl-pending-upload'),status:get('status').textContent});
}
const result={seed,source:'e162d779704485b1b227e1d393e015ad459c7177',counts:count,records,scope:'actual DOM handlers with page fixture, simulated workers/service worker, synthetic CLI calls; no physical device, browser lifecycle, assistive tech'};
writeFileSync('rerun-workflow-fixed-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({counts:count,failures:records.filter(r=>r.status==='fail'||r.observation)},null,2));
