// Portable research envelope. Recognition is not mathematical validation.
export const FORMAT='omrl-work';
const modules=new Set(['explorer.html','universal.html','surface.html','calculus.html','linear.html','counting.html','conditional.html','binomial.html','graph.html','logic.html','sets.html','markov.html','roots.html','geometry.html','ode.html','phase.html','chaos.html','fourier.html','distributions.html','testing.html','integers.html','topology.html','optimisation.html','vector.html','complex.html','quadrature.html','curvature.html','symmetry.html','residues.html','heat.html','descent.html','spectrum.html','monte.html','projection.html']);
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
function attachment(x) {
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
function recogniseLegacy(x){
 if(x.format==='omrl-experiment'&&x.version===1&&modules.has(x.module)&&object(x.state))return {format:FORMAT,version:1,kind:'experiment',payload:x};
 if(x.version===1&&Array.isArray(x.records)&&x.records.every(r=>textFields(r)&&typeof r.id==='string'&&r.id.trim()&&
    typeof r.created==='string'&&Number.isFinite(Date.parse(r.created)))&&
    new Set(x.records.map(r=>r.id)).size===x.records.length&&(x.draft==null||textFields(x.draft)))return {format:FORMAT,version:1,kind:'notebook',payload:x};
 throw Error('Unsupported research file; existing work unchanged');
}
export function encode(payload){return JSON.stringify(recognise(payload),null,2)}
export function decode(text){if(typeof text!=='string'||text.length>5000000)throw Error('Work file exceeds size limit');return recognise(JSON.parse(text))}
