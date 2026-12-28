// Run the worker's registered handlers with an in-memory cache. Browser
// lifecycle, quota and network scheduling still require device testing.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const src=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const scope='https://example.com/omrl/';
const current=src.match(/const CACHE='([^']+)'/)[1];
for(const mode of ['success','core interruption','optional interruption']){
  const events={}, cache=new Set(), deleted=[];
  let skipped=false,claimed=false;
  const c={
    async addAll(rs){
      if(mode==='core interruption')throw Error('Interrupted');
      for(const r of rs)cache.add(r.url);
    },
    async add(r){
      if(mode==='optional interruption')throw Error('No documents');
      cache.add(r.url);
    },
    async match(req,{ignoreSearch}){
      if(cache.has(ignoreSearch?req.url.split('?')[0]:req.url))return new Response('saved');
    }
  };
  const self={
    registration:{scope},location:new URL(scope),
    addEventListener:(k,f)=>events[k]=f,
    skipWaiting:()=>skipped=true,clients:{claim:()=>claimed=true}
  };
  const caches={
    open:async key=>{assert.equal(key,current);return c},
    keys:async()=>['omrl-core-previous',current,'other'],
    delete:async k=>deleted.push(k)
  };
  runInNewContext(src,{self,caches,Request,Response,URL,fetch:async()=>{throw Error('offline')}});
  const fire=(event,path='')=>new Promise(resolve=>events[event]({
    waitUntil:resolve,respondWith:resolve,request:new Request(scope+path)
  }));
  if(mode==='core interruption'){
    await assert.rejects(fire('install'),/Interrupted/);
    assert.equal(skipped,false);assert.deepEqual(deleted,[]);
    continue;
  }
  await fire('install');assert.equal(skipped,true);
  await fire('activate');assert.equal(claimed,true);
  assert.deepEqual(deleted,['omrl-core-previous']);
  for(const path of ['','linear.html?view=systems','explorer.html','universal.html','surface.html',
                     'laboratory.html','precision-enclosure.html','shared-components/precision-enclosure-view.mjs?v=92','mathematical-engine/parser/precision-enclosure.mjs','mathematical-engine/parser/precision-fallback.mjs','shared-components/mode-resonance-view.mjs?v=92','shared-components/mode-resonance-worker.mjs?v=92','mathematical-engine/models/mode-resonance.mjs?v=92','mathematical-engine/storage/integrity.mjs?v=92','mathematical-engine/storage/portable.mjs?v=92','coupled-system.html','mode-resonance.html','shared-components/mode-resonance-view.mjs?v=91','shared-components/mode-resonance-worker.mjs?v=91','mathematical-engine/models/mode-resonance.mjs?v=91','mathematical-engine/linear/mode-spectrum.mjs?v=91','mathematical-engine/models/variational-return.mjs?v=91','equation-reconstruction.html','rational-enclosure.html','shared-components/rational-enclosure-view.mjs?v=91','mathematical-engine/models/rational-enclosure.mjs?v=91','mathematical-engine/models/system-periodic.mjs?v=91','shared-components/coupled-system-view.mjs?v=91','shared-components/coupled-system-worker.mjs?v=91','shared-components/equation-reconstruction-view.mjs?v=91','mathematical-engine/models/coupled-system.mjs?v=91','mathematical-engine/models/system-perturbation.mjs?v=91','mathematical-engine/models/system-stability.mjs?v=91','mathematical-engine/models/equation-reconstruction.mjs?v=90','model-studio.html','shared-components/model-studio-view.mjs?v=91','mathematical-engine/storage/integrity.mjs?v=91','mathematical-engine/storage/portable.mjs?v=91','counting.html','conditional.html?restore=1','binomial.html','geometry.html','ode.html','phase.html','chaos.html','fourier.html','distributions.html','testing.html','integers.html','topology.html','optimisation.html','vector.html','complex.html','quadrature.html','curvature.html','symmetry.html','residues.html','heat.html','descent.html','spectrum.html','monte.html','projection.html','roots.html','markov.html','logic.html','sets.html','graph.html?restore=1','calculus.html','mathematical-engine/parser/sampling.mjs'])
    assert.equal(await (await fire('fetch',path)).text(),'saved');
  assert.equal((await fire('fetch','unknown')).status,503);
  assert.equal((await fire('fetch','mathematical-engine/storage/portable.mjs?v=999')).status,503);
  assert.equal((await fire('fetch','LICENSE')).status,mode==='success'?200:503);
}
console.log('Simulated installation, two interruption modes and offline routing passed');
