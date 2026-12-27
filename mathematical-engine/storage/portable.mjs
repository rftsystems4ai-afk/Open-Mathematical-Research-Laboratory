// Portable research envelope. Recognition is not mathematical validation.
export const FORMAT='omrl-work';
const modules=new Set(['explorer.html','universal.html','surface.html','calculus.html','linear.html']);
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
function recogniseLegacy(x){
 if(x.format==='omrl-experiment'&&x.version===1&&modules.has(x.module)&&object(x.state))return {format:FORMAT,version:1,kind:'experiment',payload:x};
 if(x.version===1&&Array.isArray(x.records)&&x.records.every(r=>object(r)&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.notes==='string'&&typeof r.created==='string'))return {format:FORMAT,version:1,kind:'notebook',payload:x};
 throw Error('Unsupported research file; existing work unchanged');
}
export function encode(payload){return JSON.stringify(recognise(payload),null,2)}
export function decode(text){if(typeof text!=='string'||text.length>5000000)throw Error('Work file exceeds size limit');return recognise(JSON.parse(text))}
