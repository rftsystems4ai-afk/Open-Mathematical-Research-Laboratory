import assert from 'node:assert/strict';
import {recognise,encode,decode,NOTEBOOK_FIELDS} from '../mathematical-engine/storage/portable.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
import {emptyDraft,upgradeNotebook,entryFromDraft,mergeNotebook,hasWork,importAttachment,draftText,modes,visibleFields,notebookFilename} from '../mathematical-engine/storage/notebook.mjs';
const date='2026-12-28T11:00:00.000Z';
const exp1={format:'omrl-experiment',version:1,module:'roots.html',state:{coefficients:'1,0,-2',lo:'1',hi:'2',steps:2}};
const exp2={format:'omrl-experiment',version:1,module:'ode.html',state:{model:'decay',initial:2,rate:.5,duration:2,steps:12}};
const raw1=await seal(exp1),raw2=await seal(exp2);
const a1=await importAttachment(raw1,'Bisection.json'),a2=await importAttachment(raw2,'ODE.json');
assert.equal(a1.integrity,'checksum-matched');assert.equal(a2.experiment.module,'ode.html');
const legacy={version:1,records:[{id:'old-1',created:date,title:'Legacy notes',notes:'Do not lose this',experiment:exp1},{id:'old-2',created:date,title:'No experiment',notes:'Still preserve',experiment:null}],draft:{title:'Legacy draft',notes:'Draft content',experiment:{expression:'x',points:[[1,1],[2,2]]}}};
const oldText=JSON.stringify(legacy);
assert.deepEqual((await unseal(await seal(legacy))).work.payload,legacy);
assert.equal(recognise(legacy).payload.version,1);
const migrated=upgradeNotebook(legacy);assert.equal(migrated.version,2);
assert.equal(migrated.records.length,2);assert.equal(migrated.records[0].id,'old-1');assert.equal(migrated.records[0].created,date);
assert.equal(migrated.records[0].notes,'Do not lose this');assert.deepEqual(migrated.records[0].experiments[0].experiment,exp1);assert.equal(migrated.records[0].experiments[0].integrity,'legacy');
assert.equal(migrated.records[1].experiments.length,0);assert.equal(migrated.draft.title,'Legacy draft');assert.deepEqual(migrated.draft.experiments[0].experiment,legacy.draft.experiment);assert.equal(JSON.stringify(legacy),oldText);
const d={...emptyDraft(),title:'Test investigation',notes:'Free-form notes',mode:'formal',assessment:'complete-proof',sections:Object.fromEntries(NOTEBOOK_FIELDS.map(k=>[k,'Notes: '+k])),experiments:[a1,a2]};
const r=entryFromDraft(d,'new-1',date);const payload={version:2,records:[r],draft:d};
assert.deepEqual(recognise(payload).payload,payload);
assert.deepEqual(decode(encode(payload)).payload,payload);
assert.deepEqual((await unseal(await seal(payload))).work.payload,payload);
for(const mode of Object.keys(modes)){
 const switched={...d,mode};const restored=(await unseal(await seal({version:2,records:[],draft:switched}))).work.payload.draft;
 assert.deepEqual(restored.sections,d.sections);assert.deepEqual(restored.experiments,d.experiments);assert.equal(restored.mode,mode);
 assert.ok(draftText(restored).includes('Notes: review'));assert.ok(draftText(restored).includes('Author assessment (not OMRL verification)'));
}
assert.equal(visibleFields.quick.length,0);assert.ok(visibleFields.guided.length<visibleFields.formal.length);
assert.equal(hasWork(emptyDraft()),false);assert.equal(hasWork({...emptyDraft(),mode:'formal'}),false);assert.equal(hasWork({...emptyDraft(),sections:{question:'Question'}}),true);assert.equal(hasWork({...emptyDraft(),experiments:[a1]}),true);
const merged=mergeNotebook(payload,legacy,'recovered-1',date);
assert.equal(merged.records.length,4);assert.deepEqual(merged.draft,d);
const recovered=merged.records.find(x=>x.id==='recovered-1');assert.equal(recovered.title,'Legacy draft');assert.deepEqual(recovered.experiments[0].experiment,legacy.draft.experiment);
const repeated=mergeNotebook(payload,{version:2,records:[r]},'unused',date);assert.equal(repeated.records.length,1);
const sameDifferentOrder={...r,sections:Object.fromEntries(Object.entries(r.sections).reverse())};
assert.equal(mergeNotebook(payload,{version:2,records:[sameDifferentOrder]},'unused',date).records.length,1);
assert.throws(()=>mergeNotebook(payload,{version:2,records:[{...r,notes:'Different'}]},'unused',date),/Conflicting record/);
assert.throws(()=>mergeNotebook(payload,legacy,'new-1',date),/Duplicate recovery identifier/);
assert.equal(payload.records.length,1);assert.deepEqual(payload.draft,d);
const hostileDraft={...emptyDraft(),title:'Imported draft',id:'new-1',created:'1999-01-01T00:00:00Z'};
const safeMerge=mergeNotebook(payload,{version:2,records:[],draft:hostileDraft},'new-recovery',date);
assert.equal(safeMerge.records.length,2);assert.equal(safeMerge.records[0].id,'new-1');assert.equal(safeMerge.records[1].id,'new-recovery');assert.equal(safeMerge.records[1].created,date);
for(const invalid of [
 {...d,mode:'invented'},
 {...d,assessment:'certified'},
 {...d,sections:{unknown:'not valid'}},
 {...d,sections:{question:'x'.repeat(20001)}},
 {...d,sections:Object.fromEntries(NOTEBOOK_FIELDS.map(k=>[k,'x'.repeat(10000)]))},
 {...d,experiments:Array(13).fill(a1)},
 {...d,experiments:[{...a1,experiment:null}]},
 {...d,experiments:[{...a1,integrity:'certified'}]},
 {...d,experiments:[{...a1,experiment:{...exp1,module:'../../unknown.html'}}]},
 {...d,experiments:[{...a1,experiment:{...exp1,state:[]}}]}
])assert.throws(()=>recognise({version:2,records:[],draft:invalid}),/Unsupported research file/);
assert.throws(()=>recognise({version:2,records:[r,r]}),/Unsupported research file/);
assert.throws(()=>recognise({version:3,records:[]}),/Unsupported research file/);
await assert.rejects(()=>importAttachment(awaitableNotebook(payload),'notebook.json'),/Choose an OMRL experiment|Expected|Unsupported/);
function awaitableNotebook(x){return encode(x)}
await assert.rejects(()=>importAttachment('not json','bad.json'));
await assert.rejects(()=>importAttachment('x'.repeat(1000001),'large.json'),/Maximum size/);
const tamper=JSON.parse(raw1);tamper.body=tamper.body.replace('1,0,-2','1,0,-3');
await assert.rejects(()=>importAttachment(JSON.stringify(tamper),'tampered.json'),/Checksum mismatch/);
const full=JSON.parse(await seal(payload));full.body=full.body.replace('Free-form notes','tampered notes');
await assert.rejects(()=>unseal(JSON.stringify(full)),/Checksum mismatch/);
assert.equal((await importAttachment(JSON.stringify(exp1),'old-experiment.json')).integrity,'legacy');
const oldRaw={expression:'x^2',samples:[[0,0],[1,1]]};assert.deepEqual((await importAttachment(JSON.stringify(oldRaw),'raw.json')).experiment,oldRaw);
await assert.rejects(()=>importAttachment(JSON.stringify({expression:'x',samples:[[1,'bad']]}),'bad.json'),/Expected/);
assert.ok(draftText(d).includes('Bisection.json'));assert.ok(draftText(d).includes('ODE.json'));
assert.deepEqual((await unseal(raw1)).work.payload,exp1);
assert.equal(notebookFilename('omrl-investigation','','json','2026-12-28','abcdef-1234'),'omrl-investigation-2026-12-28-abcdef-1234.json');
assert.equal(notebookFilename('omrl-notes','Mathematics / notes','md','2026-12-28','abcdef-1234'),'Mathematics - notes-abcdef-1234.md');
assert.notEqual(notebookFilename('omrl','','json','2026-12-28','abcdef'),notebookFilename('omrl','','json','2026-12-28','abcdee'));
assert.throws(()=>notebookFilename('omrl','','exe','2026-12-28','abcdef'),/Invalid download/);
console.log('PASS: legacy workbook/draft migration, three modes, hidden fields, multiple attachments, sealed round trip, merge/conflict, invalid schema & checksum, old experiments, text export.');
