import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),script=html.match(/<script>\s*\nconst status=[\s\S]*?<\/script>/)?.[0].replace(/^<script>|<\/script>$/g,'');
assert.ok(script,'Offline controls script is present');
for(const existing of [false,true]){
 const elements=Object.fromEntries(['update-status','offline-status','enable-offline','disable-offline','check-update'].map(k=>[k,{textContent:'',disabled:false}]));
 let registered=0,unregistered=0,updated=0;const deleted=[],scope='https://example.test/omrl/';
 const reg={scope,update:async()=>{updated++},unregister:async()=>{unregistered++}};
 const worker={getRegistration:async()=>existing?reg:undefined,register:async()=>{registered++;return reg},ready:Promise.resolve(reg),addEventListener(){}};
 runInNewContext(script,{document:{getElementById:id=>elements[id],addEventListener(){}},navigator:{serviceWorker:worker,onLine:true},location:{href:scope},URL,Promise,setTimeout,clearTimeout,caches:{keys:async()=>['omrl-core-previous','omrl-core-v81','other-project'],delete:async k=>deleted.push(k)}});
 await new Promise(r=>setImmediate(r));
 assert.equal(registered,0,'No new cache registration on ordinary visit');
 if(!existing){assert.equal(elements['enable-offline'].disabled,false);assert.equal(elements['check-update'].disabled,true);await elements['enable-offline'].onclick();assert.equal(registered,1);}
 assert.match(elements['offline-status'].textContent,/active/);await elements['check-update'].onclick();assert.equal(updated,1);
 await elements['disable-offline'].onclick();assert.equal(unregistered,1);assert.deepEqual(deleted,['omrl-core-previous','omrl-core-v81']);assert.equal(elements['enable-offline'].disabled,false);assert.match(elements['offline-status'].textContent,/notebook and exported files are unchanged/);
}
console.log('Offline registration is explicit, existing installation preserved, only OMRL cache keys removed.');
