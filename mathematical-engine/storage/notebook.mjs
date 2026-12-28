import {recognise,attachment,NOTEBOOK_FIELDS} from './portable.mjs?v=89';
import {unseal} from './integrity.mjs?v=89';

export const modes={
  quick:'Quick notes',
  guided:'Guided investigation',
  formal:'Formal research'
};
export const assessments={
  '':'Not classified',
  exploratory:'Exploratory',
  conjecture:'Conjecture',
  numerical:'Numerically supported',
  conditional:'Conditional result',
  'proof-draft':'Proof in progress',
  'complete-proof':'Complete proof (author assessment)',
  refuted:'Refuted / counterexample',
  inconclusive:'Inconclusive'
};
export const fields={
  question:['Research question','State the mathematical problem you want to understand.'],
  scope:['Objective, scope and domains','Describe the objective, ranges, boundary conditions and excluded cases.'],
  definitions:['Definitions and notation','Define symbols, spaces, operators, domains and codomains.'],
  assumptions:['Assumptions','State what is assumed and why; separate assumptions from results.'],
  hypothesis:['Conjectures and hypotheses','State testable claims, expected consequences and potential falsifiers.'],
  derivation:['Mathematical working and proof','Record justified steps, dependencies and remaining proof obligations.'],
  method:['Method, parameters and computational environment','Include equations, algorithms, inputs, precision, seeds, version or source references as appropriate.'],
  results:['Results and observations','Distinguish measured observations, numerical errors and analytical conclusions.'],
  limitations:['Limitations and unresolved questions','Record what is not established, including numerical and modelling limits.'],
  counterexamples:['Failed approaches and counterexamples','Preserve informative unsuccessful attempts, counterexamples and possible explanations.'],
  conclusion:['Strongest conclusion','Record the strongest supported conclusion and its conditions.'],
  nextSteps:['Next steps','Identify follow-up questions, improved tests or alternative approaches.'],
  references:['References and reproducibility','Record relevant literature, source code, datasets and reproduction instructions.'],
  review:['External review notes (optional)','Record reviewer, date, scope and link if available. OMRL does not confirm these claims.']
};
export const visibleFields={quick:[],guided:['question','scope','assumptions','hypothesis','method','results','limitations','counterexamples','conclusion','nextSteps','references'],formal:[...NOTEBOOK_FIELDS]};
export function emptyDraft(){return {title:'',notes:'',mode:'quick',assessment:'',sections:{},experiments:[]}}
function clone(v){return JSON.parse(JSON.stringify(v))}
function legacyEntry(r){
  return {...emptyDraft(),title:r.title,notes:r.notes,experiments:r.experiment==null?[]:[{
    name:'Recovered experiment'+(r.experiment.module?' · '+r.experiment.module:''),
    integrity:'legacy',experiment:clone(r.experiment)
  }]};
}
export function upgradeNotebook(raw){
  const work=recognise(raw);
  if(work.kind!=='notebook')throw Error('Select a notebook backup, not an experiment');
  const b=work.payload;
  if(b.version===2)return clone(b);
  const records=b.records.map(r=>({id:r.id,created:r.created,...legacyEntry(r)}));
  const result={version:2,records,...(b.draft==null?{}:{draft:legacyEntry(b.draft)})};
  recognise(result);
  return result;
}
export function hasWork(d){
  return !!(d.title||d.notes||d.assessment||Object.values(d.sections).some(Boolean)||d.experiments.length);
}
export function entryFromDraft(d,id,created){
  const r={...clone(d),id,created,title:d.title||'Recovered draft'};
  recognise({version:2,records:[r]});
  return r;
}
function canonical(v){
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
export function mergeNotebook(current,incoming,id,created){
  const a=upgradeNotebook(current),b=upgradeNotebook(incoming);
  const m=new Map(a.records.map(r=>[r.id,r]));
  for(const r of b.records){
    const old=m.get(r.id);
    if(old&&canonical(old)!==canonical(r))throw Error('Conflicting record; no changes made');
    m.set(r.id,r);
  }
  if(b.draft&&hasWork(b.draft)){
    if(m.has(id))throw Error('Duplicate recovery identifier; no changes made');
    m.set(id,entryFromDraft(b.draft,id,created));
  }
  const result={version:2,records:[...m.values()],...(a.draft?{draft:a.draft}:{})};
  recognise(result);
  return result;
}
export async function importAttachment(raw,name){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>1000000)throw Error('Maximum size per experiment file is 1 MB');
  const x=JSON.parse(raw);
  let experiment,integrity='legacy';
  if(x?.format==='omrl-work'||x?.format==='omrl-integrity'||x?.format==='omrl-experiment'){
    const result=await unseal(raw);
    if(result.work.kind!=='experiment')throw Error('Choose an OMRL experiment, not a notebook');
    experiment=result.work.payload;
    if(result.integrity==='checksum-matched')integrity='checksum-matched';
  }else if(x!=null&&attachment(x))experiment=x;
  else throw Error('Expected an OMRL experiment export');
  return {name:String(name||'Experiment').slice(0,160),integrity,experiment};
}
export function draftText(d){
  const out=['# '+(d.title||'Untitled investigation'),'','Notebook mode: '+modes[d.mode]];
  if(d.assessment)out.push('Author assessment (not OMRL verification): '+assessments[d.assessment]);
  if(d.notes)out.push('','## Notes','',d.notes);
  for(const [k,[label]] of Object.entries(fields))if(d.sections[k])out.push('','## '+label,'',d.sections[k]);
  if(d.experiments.length)out.push('','## Attached experiments','',...d.experiments.map(a=>'- '+a.name),'','Use Save Work for the full experiment files.');
  return out.join('\n')+'\n';
}

// Notebook downloads use an optional inline name rather than blocking the browser
// with a native filename prompt. Every resulting filename still has a unique id.
export function notebookFilename(suggested,requested,extension,stamp,id){
 if(!['json','md'].includes(extension)||typeof id!=='string'||!/^[a-f0-9-]+$/i.test(id))throw Error('Invalid download reference');
 const base=String(requested||'').trim()||String(suggested).replace(/\.[^.]+$/,'')+'-'+stamp;
 const clean=base.replace(/[^\p{L}\p{N}_ -]/gu,'-').slice(0,100);
 if(!clean)throw Error('Enter a valid download name');
 return clean+'-'+id+'.'+extension;
}
