import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load,get,download} from './page-fixture.mjs';
import {emptyDraft,entryFromDraft} from '../mathematical-engine/storage/notebook.mjs';
const date='2026-12-28T00:00:00.000Z', key='omrl-notebook-v2';
test('Notebook stale tab does not overwrite another tab record or draft',async()=>{
 for(const k of [key,key+'-draft','omrl-notebook-v1','omrl-notebook-v1-draft'])localStorage.removeItem(k);
 await load('laboratory');
 const other=entryFromDraft({...emptyDraft(),title:'Second tab',notes:'Preserve me'},'other',date);
 const raw=JSON.stringify({version:2,records:[other]});localStorage.setItem(key,raw);
 get('title').value='First tab';get('notes').value='Preserve local draft too';await get('form').onsubmit({preventDefault(){}});
 assert.equal(localStorage.getItem(key),raw);assert.match(get('status').textContent,/changed in another tab/);assert.equal(get('title').value,'First tab');
 const draft=JSON.stringify({version:2,records:[],draft:{...emptyDraft(),title:'Second tab draft'}});localStorage.setItem(key+'-draft',draft);get('title').value='New local title';get('title').oninput();
 assert.equal(localStorage.getItem(key+'-draft'),draft);assert.match(get('draftStatus').textContent,/NOT saved/);assert.equal(get('title').value,'New local title');
});
test('Studio latest file selection wins and stale read rejection cannot alter newer state',async()=>{
 await load('model-studio');
 function defer(){let finish,fail;const promise=new Promise((a,b)=>{finish=a;fail=b});return {promise,finish,fail}}
 function select(id,d){get(id).files=[{size:100,text:()=>d.promise}];return get(id).onchange()}
 for(const oldFirst of [true,false]){
  const old=defer(),latest=defer(),a=select('trainingFile',old),b=select('trainingFile',latest);
  if(oldFirst){old.finish('x,y\n1,11\n2,22');await a;latest.finish('x,y\n1,33\n2,44');await b}
  else{latest.finish('x,y\n1,33\n2,44');await b;old.finish('x,y\n1,11\n2,22');await a}
  assert.equal(get('training').value,'x,y\n1,33\n2,44');
 }
 let old=defer(),a=select('trainingFile',old);get('demo').click();await get('freeze').click();old.fail(Error('late failure'));await a;
 assert.equal(get('error').textContent,'');assert.equal(get('results').hidden,false);
 get('question').value='old plan';get('question').oninput();await get('freeze').click();const oldPlan=await download('portableSave');
 get('question').value='new plan';get('question').oninput();await get('freeze').click();const newPlan=await download('portableSave');
 for(const oldFirst of [true,false]){
  get('demo').click();const old=defer(),latest=defer(),a=select('portableLoad',old),b=select('portableLoad',latest);
  if(oldFirst){old.finish(oldPlan);await a;latest.finish(newPlan);await b}else{latest.finish(newPlan);await b;old.finish(oldPlan);await a}
  assert.equal(get('question').value,'new plan');
 }
});
