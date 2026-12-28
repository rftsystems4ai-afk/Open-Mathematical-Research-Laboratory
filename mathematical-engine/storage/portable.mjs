// Portable research envelope. Recognition is not mathematical validation.
export const FORMAT='omrl-work';
const modules=new Set(['explorer.html','universal.html','surface.html','calculus.html','linear.html','counting.html','conditional.html','binomial.html','graph.html','logic.html','sets.html','markov.html','roots.html','geometry.html','ode.html','phase.html','chaos.html','fourier.html','distributions.html','testing.html','integers.html','topology.html','optimisation.html','vector.html','complex.html','quadrature.html','curvature.html','symmetry.html','residues.html','heat.html','descent.html','spectrum.html','monte.html','projection.html','model-studio.html','coupled-system.html','equation-reconstruction.html','rational-enclosure.html','mode-resonance.html','precision-enclosure.html']);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function recognise(x){
 if(!object(x))throw Error('Expected a research object');
 if(x.format===FORMAT){
  if(x.version!==1)throw Error('Unsupported work version');
  if(!['experiment','notebook'].includes(x.kind)||!object(x.payload))throw Error('Invalid work envelope');
  const legacy=recogniseLegacy(x.payload);
  if(legacy.kind!==x.kind)throw Error('Content type mismatch');
  return {format:FORMAT,version:1,kind:x.kind,payload:legacy.payload};
 }
 return recogniseLegacy(x);
}
export function attachment(x) {
  if(x==null)return true;
  if(!object(x))return false;
  if(x.format==='omrl-experiment')return x.version===1&&modules.has(x.module)&&object(x.state);
  const rows=x.points??x.samples;
  return typeof x.expression==='string'&&Array.isArray(rows)&&rows.every(row=>
    Array.isArray(row)&&row.length>=2&&row.every(n=>n===null||Number.isFinite(n)));
}
function textFields(r){
  return object(r)&&typeof r.title==='string'&&r.title.length<=160&&
    typeof r.notes==='string'&&r.notes.length<=20000&&attachment(r.experiment);
}
// Version 2 notebooks add optional research structure and multiple attachments.
// The outer portable envelope and all version 1 files remain supported.
export const NOTEBOOK_MODES=Object.freeze(['quick','guided','formal']);
export const NOTEBOOK_ASSESSMENTS=Object.freeze(['','exploratory','conjecture','numerical','conditional','proof-draft','complete-proof','refuted','inconclusive']);
export const NOTEBOOK_FIELDS=Object.freeze(['question','scope','definitions','assumptions','hypothesis','derivation','method','results','limitations','counterexamples','conclusion','nextSteps','references','review']);
function v2Text(r){
 if(!object(r)||typeof r.title!=='string'||r.title.length>160||typeof r.notes!=='string'||r.notes.length>20000||
   !NOTEBOOK_MODES.includes(r.mode)||!NOTEBOOK_ASSESSMENTS.includes(r.assessment)||!object(r.sections)||
   !Object.keys(r.sections).every(k=>NOTEBOOK_FIELDS.includes(k)&&typeof r.sections[k]==='string'&&r.sections[k].length<=20000)||
   Object.values(r.sections).reduce((n,v)=>n+v.length,0)>80000||!Array.isArray(r.experiments)||r.experiments.length>12)return false;
 return r.experiments.every(a=>object(a)&&typeof a.name==='string'&&a.name.length>0&&a.name.length<=160&&
   ['checksum-matched','legacy'].includes(a.integrity)&&a.experiment!=null&&attachment(a.experiment));
}
function recordId(r){
 return typeof r.id==='string'&&!!r.id.trim()&&typeof r.created==='string'&&Number.isFinite(Date.parse(r.created));
}
function recogniseLegacy(x){
 if(x.format==='omrl-experiment'&&x.version===1&&modules.has(x.module)&&object(x.state))return {format:FORMAT,version:1,kind:'experiment',payload:x};
 if(x.version===2&&Array.isArray(x.records)&&x.records.every(r=>v2Text(r)&&recordId(r))&&
    new Set(x.records.map(r=>r.id)).size===x.records.length&&(x.draft==null||v2Text(x.draft)))return {format:FORMAT,version:1,kind:'notebook',payload:x};
 if(x.version===1&&Array.isArray(x.records)&&x.records.every(r=>textFields(r)&&typeof r.id==='string'&&r.id.trim()&&
    typeof r.created==='string'&&Number.isFinite(Date.parse(r.created)))&&
    new Set(x.records.map(r=>r.id)).size===x.records.length&&(x.draft==null||textFields(x.draft)))return {format:FORMAT,version:1,kind:'notebook',payload:x};
 throw Error('Unsupported research file; existing work unchanged');
}
export function encode(payload){return JSON.stringify(recognise(payload),null,2)}
export function decode(text){if(typeof text!=='string'||text.length>5000000)throw Error('Work file exceeds size limit');return recognise(JSON.parse(text))}

