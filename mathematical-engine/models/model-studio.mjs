// Model Investigation Studio. Freeze candidate predictions before revealing outcomes.
// A local checksum is a consistency check, not trusted time, identity or proof.
import {compile} from '../parser/expression.mjs?v=91';
import {representable} from '../parser/arithmetic.mjs';
import {sum} from '../parser/sampling.mjs';
import {calculateFit,parseData} from './model-fit.mjs?v=87';

export const STUDIO_VERSION=1, MAX_TRAIN=250, MAX_CHALLENGE=80;
const good=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e100&&(v===0||Math.abs(v)>=1e-100);
const predictionOK=v=>Number.isFinite(v)&&Math.abs(v)<=1e100;
const numberRE=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function numeric(s){
 s=String(s).trim();const v=Number(s);
 if(!numberRE.test(s)||!good(v)||!representable(s))throw Error('Enter a finite, representable decimal between ±10^100 (nonzero magnitude at least 10^-100).');
 return v;
}
function records(raw,header,cols,max){
 if(typeof raw!=='string'||raw.length>100000)throw Error('Input exceeds 100 KB.');
 const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines[0].replace(/\s+/g,'').toLowerCase()===header)lines.shift();
 if(!lines.length||lines.length>max)throw Error('Enter 1–'+max+' rows.');
 return lines.map((l,i)=>{
  const tokens=l.split(',');
  if(tokens.length!==cols)throw Error('Incorrect number of columns at row '+(i+1)+'.');
  try{return tokens.map(numeric)}catch(e){throw Error('Row '+(i+1)+': '+e.message)}
 });
}
export const parseTraining=raw=>{const rows=parseData(raw);if(rows.length>MAX_TRAIN)throw Error('Use at most '+MAX_TRAIN+' training rows.');return rows};
export const parseChallenge=raw=>records(raw,'x',1,MAX_CHALLENGE).map(r=>r[0]);
export const parseOutcome=raw=>records(raw,'x,y',2,MAX_CHALLENGE);
function smallText(s,max,label,empty=true){
 if(typeof s!=='string'||s.length>max||(!empty&&!s.trim()))throw Error('Invalid '+label+'.');
 return s.trim();
}
function normalise(spec){
 if(!obj(spec)||!Array.isArray(spec.training)||spec.training.length<2||spec.training.length>MAX_TRAIN||
  spec.training.some(r=>!Array.isArray(r)||r.length!==2||!r.every(good)))throw Error('Use 2–250 finite training x,y rows.');
 if(!Array.isArray(spec.challenge)||!spec.challenge.length||spec.challenge.length>MAX_CHALLENGE||!spec.challenge.every(good)||
 new Set(spec.challenge).size!==spec.challenge.length)throw Error('Choose 1–80 distinct finite challenge x values.');
 const trainX=new Set(spec.training.map(r=>r[0]));
 if(spec.challenge.some(x=>trainX.has(x)))throw Error('Challenge coordinates must not already appear in the training data.');
 if(!good(spec.tolerance)||!(spec.tolerance>0))throw Error('Choose a positive absolute error tolerance.');
 if(!Array.isArray(spec.models)||spec.models.length<2||spec.models.length>4)throw Error('Choose 2–4 competing candidates.');
 const models=spec.models.map(m=>{
  if(!obj(m)||!['fixed','linear','quadratic','cubic','custom','bounded'].includes(m.type))throw Error('Unknown candidate type.');
  const a={name:smallText(m.name,60,'candidate name',false),assumptions:smallText(m.assumptions??'',500,'assumptions'),type:m.type};
  if(m.type==='fixed'||m.type==='bounded')a.expression=smallText(m.expression,256,'expression',false);
  if(m.type==='bounded'){
   if(!good(m.pLo)||!good(m.pHi)||!(m.pLo<m.pHi)||Math.max(Math.abs(m.pLo),Math.abs(m.pHi))>1e6||![21,41,81].includes(m.samples))throw Error('Use increasing p bounds within ±1,000,000 and 21, 41 or 81 samples.');
   Object.assign(a,{pLo:m.pLo,pHi:m.pHi,samples:m.samples});
  }
  if(m.type==='custom'){
   if(!Array.isArray(m.bases)||m.bases.length<1||m.bases.length>4)throw Error('Use one to four fixed custom bases.');
   a.bases=m.bases.map(b=>smallText(b,256,'basis expression',false));
  }
  return a;
 });
 if(new Set(models.map(m=>m.name.toLowerCase())).size!==models.length)throw Error('Give each candidate a different name.');
 return {question:smallText(spec.question??'',300,'research question'),provenance:smallText(spec.provenance??'',500,'data provenance'),training:spec.training.map(r=>[...r]),challenge:[...spec.challenge],tolerance:spec.tolerance,models};
}
export function metrics(residuals,tolerance){
 if(!residuals.length||residuals.some(v=>v===null||!Number.isFinite(v)))return null;
 const max=Math.max(...residuals.map(Math.abs)),s=max||1,u=residuals.map(v=>v/s);
 return {n:residuals.length,rmse:s*Math.sqrt(sum(u.map(v=>v*v))/u.length),mae:s*sum(u.map(Math.abs))/u.length,maxAbs:max,within:residuals.filter(v=>Math.abs(v)<=tolerance).length};
}
function candidate(model,spec){
 try{
  let predictor, parameters=[],basis=[],scale=null,condition=null,warnings=[];
  if(model.type==='fixed'){
   const e=compile(model.expression);
   if(e.variables.some(v=>v!=='x'))throw Error('A fixed equation may contain x only.');
   predictor=x=>e.evaluate({x});
  }else{
   const s={data:spec.training,model:model.type,holdout:0};
   if(model.type==='custom')s.bases=model.bases;
   if(model.type==='bounded')Object.assign(s,{expression:model.expression,pLo:model.pLo,pHi:model.pHi,samples:model.samples});
   // Reuse the independently tested OMRL QR / bounded scalar engine.
   const f=calculateFit(s);parameters=[...f.coefficients];condition=f.condition;
   if(model.type==='bounded'){
    const e=compile(model.expression),p=parameters[0];predictor=x=>e.evaluate({x,p});
    warnings.push('Sampled / local bounded search, not a certified global optimum.');
    if(f.search.boundary)warnings.push('Selected a bound.');
    if(f.search.ties>1)warnings.push('Near-tied grid scores.');
    if(f.search.invalid)warnings.push(f.search.invalid+' grid candidates undefined.');
   }else{
    const custom=model.type==='custom',engines=custom?f.state.bases.map(compile):null;
    predictor=x=>{
     const u=f.span?2*((x-f.lo)/f.span)-1:0;
     const vals=custom?engines.map(e=>e.evaluate({x})):parameters.map((_,i)=>u**i);
     if(!vals.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e100))throw Error('Basis outside supported range.');
     return sum(vals.map((v,i)=>v*parameters[i]));
    };
    basis=[...f.state.bases];scale=custom?null:{lo:f.lo,span:f.span};
   }
  }
  function predict(x){try{const y=predictor(x);return predictionOK(y)?y:null}catch{return null}}
  const trainPred=spec.training.map(([x])=>predict(x));
  if(trainPred.includes(null))throw Error('A training prediction is undefined or outside supported range.');
  const training=metrics(spec.training.map(([,y],i)=>y-trainPred[i]),spec.tolerance);
  const predictions=spec.challenge.map(predict);
  return {name:model.name,type:model.type,status:'fitted',parameters,basis,scale,condition,warnings,training,predictions};
 }catch(e){return {name:model.name,type:model.type,status:'unresolved',reason:String(e?.message??'Calculation unresolved').slice(0,500),predictions:spec.challenge.map(()=>null)}}
}
export function freezePlan(input){
 const spec=normalise(input),candidates=spec.models.map(m=>candidate(m,spec));
 if(candidates.every(c=>c.status==='unresolved'))throw Error('No candidate could be evaluated on all training rows.');
 const lo=Math.min(...spec.training.map(r=>r[0])),hi=Math.max(...spec.training.map(r=>r[0]));
 const points=spec.challenge.map((x,i)=>{
  const ys=candidates.map(c=>c.predictions[i]);const finite=ys.filter(v=>v!==null);
  const spread=finite.length===candidates.length?Math.max(...finite)-Math.min(...finite):null;
  return {x,range:x<lo||x>hi?'outside training range':'inside training range',spread};
 });
 return {version:STUDIO_VERSION,spec,candidates,points};
}
// Require the stored numerical results to replay, but keep the originally frozen
// point values (not regenerated values) when assessing outcomes. Tolerance is for
// cross-runtime floating point replay only, not the user's challenge threshold.
function replayEqual(a,b,path=[]){
 if(a===b)return true;
 if(typeof a==='number'&&typeof b==='number'){
  if(!Number.isFinite(a)||!Number.isFinite(b)||a===0||b===0)return false;
  // Fuzzy only for computed numerical quantities, not identities/counts.
  const leaf=path.at(-1),parent=path.at(-2);
  const computed=path[0]==='candidates'&&((typeof leaf==='number'&&['parameters','predictions'].includes(parent))||leaf==='condition'||(parent==='training'&&['rmse','mae','maxAbs'].includes(leaf)))||
    path[0]==='points'&&leaf==='spread';
  return computed&&Math.abs(a-b)<=1e-11*Math.max(Math.abs(a),Math.abs(b));
 }
 if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>replayEqual(v,b[i],[...path,i]));
 if(obj(a)&&obj(b)){const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&bk.every(k=>Object.hasOwn(a,k)&&replayEqual(a[k],b[k],[...path,k]))}
 return false;
}
export function restoreSnapshot(s){
 if(!obj(s)||s.version!==STUDIO_VERSION)throw Error('Unsupported prediction plan.');
 const fresh=freezePlan(s.spec);
 if(JSON.stringify(s.spec)!==JSON.stringify(fresh.spec))throw Error('Noncanonical plan input.');
 if(!replayEqual(s,fresh))throw Error('Prediction plan does not replay within the documented tolerance.');
 // Enforce exact coordinate identity and consistency of the stored prediction
 // ranges. A re-sealed file is not trusted proof of when a plan was created.
 for(let i=0;i<s.spec.challenge.length;i++){
  if(s.points[i].x!==s.spec.challenge[i])throw Error('Frozen challenge coordinate mismatch.');
  const ys=s.candidates.map(c=>c.predictions[i]);
  const spread=ys.some(y=>y===null)?null:Math.max(...ys)-Math.min(...ys);
  if(spread!==s.points[i].spread)throw Error('Stored disagreement does not match the frozen predictions.');
 }
 return JSON.parse(JSON.stringify(s));
}
export function evaluateOutcome(snapshot,outcomes){
 const {spec,candidates}=snapshot;
 if(!Array.isArray(outcomes)||outcomes.length!==spec.challenge.length||outcomes.some(r=>!Array.isArray(r)||r.length!==2||!r.every(good)))throw Error('Provide one finite x,y outcome for every frozen challenge coordinate.');
 const m=new Map(outcomes);
 if(m.size!==outcomes.length||spec.challenge.some(x=>!m.has(x)))throw Error('Outcome coordinates must match the frozen challenge exactly, once each.');
 const observations=spec.challenge.map(x=>[x,m.get(x)]);
 const results=candidates.map(c=>{
  const residuals=c.predictions.map((y,i)=>y===null?null:observations[i][1]-y);
  const score=metrics(residuals,spec.tolerance),failedPoints=residuals.filter(v=>v!==null&&Math.abs(v)>spec.tolerance).length;
  return {name:c.name,residuals,score,failedPoints,status:score?(score.within===observations.length?'within tolerance':'outside tolerance'):'unresolved'};
 });
 return {observations,results};
}
export function planCSV(snapshot,outcome=null){
 const {spec,candidates,points}=snapshot;
 const lines=['candidate_index,x,training_range,predicted,observed,residual,within_absolute_tolerance,absolute_tolerance'];
 candidates.forEach((c,j)=>points.forEach((p,i)=>{
  const r=outcome?.results[j].residuals[i]??null,y=outcome?.observations[i][1]??null;
  lines.push([j+1,p.x,p.range,c.predictions[i]??'',y??'',r??'',r===null?'':String(Math.abs(r)<=spec.tolerance),spec.tolerance].join(','));
 }));
 return lines.join('\n')+'\n';
}
