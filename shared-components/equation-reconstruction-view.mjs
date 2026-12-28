import {reconstructEquations} from '../mathematical-engine/models/equation-reconstruction.mjs?v=88';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=89';

const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
const set=(id,s)=>{$(id).textContent=String(s)};
const fmt=v=>v===null||v===undefined||!Number.isFinite(v)?'—':String(Number(v.toPrecision(10)));
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const DEMO=Array.from({length:12},(_,i)=>{const x=i-5,v=(i%4)-1.5;return [x,v,2-3*x+.75*v]});
let current=null, revision=0, fileRevision=0;
function numeric(raw){
 const s=String(raw).trim(),v=Number(s);
 if(!representable(s)||!Number.isFinite(v))throw Error('Use finite decimal values without lost digits.');
 return v;
}
function variables(){
 const v=$('variables').value.split(',').map(s=>s.trim());
 if(v.length<1||v.length>8||v.some(s=>!s)||new Set(v).size!==v.length)throw Error('Enter 1–8 distinct predictor variable names.');
 return v;
}
function parseRows(raw,v,label){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>100000)throw Error(label+' exceeds 100 KB.');
 const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const header=lines[0].split(',').map(s=>s.trim());
 if(header.length===v.length+1&&header.slice(0,-1).every((s,i)=>s===v[i])&&
    (header.at(-1)==='target'||(header.at(-1)==='y'&&!v.includes('y'))))lines.shift();
 if(!lines.length||lines.length>500||!lines[0])throw Error(label+' requires 1–500 numeric rows.');
 return lines.map((line,i)=>{
  const cells=line.split(',');
  if(cells.length!==v.length+1)throw Error(label+' row '+(i+1)+': expected '+(v.length+1)+' columns (predictors, target).');
  try{return cells.map(numeric)}catch(e){throw Error(label+' row '+(i+1)+': '+e.message)}
 });
}
function input(){
 const v=variables(),training=parseRows($('training').value,v,'Training data'),holdout=parseRows($('holdout').value,v,'Held-out data');
 const terms=$('terms').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(terms.length<1||terms.length>8)throw Error('Supply 1–8 candidate terms.');
 const maxTerms=numeric($('maxTerms').value),tolerance=numeric($('tolerance').value);
 if(!Number.isInteger(maxTerms)||maxTerms<1||maxTerms>4)throw Error('Choose maximum 1–4 terms per candidate.');
 if(!(tolerance>=0))throw Error('Choose a nonnegative absolute tolerance.');
 return {spec:{variables:v,terms,rows:[...training,...holdout],roles:[...training.map(()=> 'training'),...holdout.map(()=> 'holdout')],maxTerms},tolerance};
}
function csvInput(rows,v){return [...[v.join(',')+',target'],...rows.map(r=>r.join(','))].join('\n')}
function rolesOf(spec){return spec.roles??spec.rows.map((_,i)=>i<spec.trainCount?'training':'holdout')}
function writeInputs(spec,tolerance){
 $('variables').value=spec.variables.join(',');$('terms').value=spec.terms.join('\n');$('maxTerms').value=spec.maxTerms;$('tolerance').value=tolerance;
 const roles=rolesOf(spec);
 $('training').value=csvInput(spec.rows.filter((_,i)=>roles[i]==='training'),spec.variables);
 $('holdout').value=csvInput(spec.rows.filter((_,i)=>roles[i]==='holdout'),spec.variables);
}
function clear(message='Inputs changed. Reconstruct again to refresh results.'){
 current=null;revision++;$('results').hidden=true;
 for(const id of ['summary','ranking','formula','candidateNote','legend','status','error','portableStatus'])set(id,'');
 for(const id of ['candidate','points','candidates','plot'])$(id).replaceChildren();
 set('status',message);
}
function demo(){
 clear('Synthetic equation example loaded. Edit the data or reconstruct.');
 writeInputs({variables:['x','v'],terms:['1','x','v','x*v','x^2','sin(x)','2*x'],rows:DEMO,trainCount:8,maxTerms:3},0.05);
}
function row(values){
 const tr=document.createElement('tr');
 values.forEach((value,i)=>{const c=document.createElement(i===0?'th':'td');if(i===0)c.setAttribute('scope','row');c.textContent=value===null||value===undefined?'—':String(value);tr.append(c)});
 return tr;
}
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e}
function svg(tag,attrs={},text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=String(text);return e}
function rowsFor(candidate,spec){
 const given=new Map((candidate.rows??[]).map(r=>[r.index,r]));
 const roles=rolesOf(spec);
 return spec.rows.map((r,index)=>({index,role:roles[index],target:r.at(-1),predictors:r.slice(0,-1),predicted:given.get(index+1)?.predicted??null,residual:given.get(index+1)?.residual??null}));
}
function within(candidate,spec,tolerance){
 if(!candidate.holdout)return null;
 const rows=rowsFor(candidate,spec).filter(r=>r.role==='holdout');
 if(rows.some(r=>!Number.isFinite(r.residual)))return null;
 return {n:rows.length,within:rows.filter(r=>Math.abs(r.residual)<=tolerance).length};
}
function formula(candidate){
 return candidate.status==='fitted'&&Array.isArray(candidate.coefficients)?
  'target = '+candidate.terms.map((term,i)=>'('+String(candidate.coefficients[i])+') × ('+term+')').join(' + '):'No resolved equation for this term combination.';
}
function chart(rows){
 const plot=$('plot');plot.replaceChildren(svg('title',{},'Observed target versus predicted target; diagonal is perfect agreement'));
 const pairs=rows.filter(r=>Number.isFinite(r.target)&&Number.isFinite(r.predicted));
 if(!pairs.length){plot.append(svg('text',{x:380,y:185,'font-size':15,'text-anchor':'middle',fill:'#334155'},'No resolved predictions for this candidate'));return}
 const values=pairs.flatMap(r=>[r.target,r.predicted]);let lo=Math.min(...values),hi=Math.max(...values);
 // Normalise by maximum magnitude to avoid overflow for wide finite ranges.
 const magnitude=Math.max(Math.abs(lo),Math.abs(hi))||1;
 let a=lo/magnitude,b=hi/magnitude;if(a===b){a-=0.05;b+=0.05}
 const X=v=>90+610*((v/magnitude-a)/(b-a)),Y=v=>325-275*((v/magnitude-a)/(b-a));
 const tick=(f)=>fmt(magnitude*(a+(b-a)*f));
 for(let i=0;i<5;i++){
  const f=i/4,x=90+610*f,y=325-275*f;
  plot.append(svg('line',{x1:x,x2:x,y1:50,y2:325,stroke:'#dce4eb'}),svg('line',{x1:90,x2:700,y1:y,y2:y,stroke:'#dce4eb'}),
   svg('text',{x,y:350,'font-size':11,'text-anchor':'middle',fill:'#334155'},tick(f)),
   svg('text',{x:84,y:y+4,'font-size':11,'text-anchor':'end',fill:'#334155'},tick(f)));
 }
 plot.append(svg('line',{x1:90,y1:325,x2:700,y2:50,stroke:'#64748b','stroke-dasharray':'6 4'}),
   svg('text',{x:395,y:378,'text-anchor':'middle','font-size':14,fill:'#334155'},'Observed target'),
   svg('text',{x:90,y:28,'font-size':14,fill:'#334155'},'Predicted target'));
 for(const r of pairs){
  const x=X(r.target),y=Y(r.predicted);if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  const marker=r.role==='training'?svg('circle',{cx:x,cy:y,r:4.5,fill:'#1765a5'}):
   svg('polygon',{points:[x+','+(y-6),(x-6)+','+y,x+','+(y+6),(x+6)+','+y].join(' '),fill:'#087c62'});
  marker.append(svg('title',{},r.role+' row '+(r.index+1)+': observed '+r.target+', predicted '+r.predicted));plot.append(marker);
 }
}
function selected(){
 if(!current)return;
 const index=Number($('candidate').value),c=current.result.candidates[index];
 if(!c)return;
 const spec=current.result.spec,rows=rowsFor(c,spec),count=within(c,spec,current.tolerance);
 set('formula',formula(c));
 const state=c.status==='fitted'?'Rank '+c.rank+' of '+c.terms.length+'. Condition indicator '+fmt(c.condition)+'.':('Unresolved: '+(c.reason??'No usable fitted coefficients.')+(Number.isFinite(c.rank)?' Estimated rank '+c.rank+' of '+c.terms.length+'.':''));
 set('candidateNote',state+(c.holdoutUnresolved?' '+c.holdoutUnresolved+' held-out prediction(s) unresolved. Whole held-out score withheld.':'')+
  (count?' '+count.within+' of '+count.n+' held-out rows within absolute tolerance.':''));
 $('points').replaceChildren(...rows.map(r=>row([r.role,r.predictors.join(', '),fmt(r.target),fmt(r.predicted),fmt(r.residual)])));
 chart(rows);set('legend','● Blue circle: training · ◆ Green diamond: held-out · dashed diagonal: perfect agreement. Table values are rounded for display; prediction CSV retains stored numeric precision.');
}
function render(){
 const {result,tolerance}=current,{spec,candidates}=result;
 const fitted=candidates.filter(c=>c.status==='fitted'),holdout=fitted.filter(c=>Number.isFinite(c.holdout?.rmse));
 const train=fitted.filter(c=>Number.isFinite(c.training?.rmse));
 const min=(a,key)=>a.reduce((best,c)=>!best||c[key].rmse<best[key].rmse?c:best,null);
 const lowTrain=min(train,'training'),lowHold=min(holdout,'holdout');
 set('summary',candidates.length+' candidate term combinations investigated; '+fitted.length+' fitted; '+(candidates.length-fitted.length)+' unresolved. '+holdout.length+' complete held-out scores.');
 set('ranking',(lowTrain?'Lowest complete training RMSE: '+lowTrain.terms.join(' + ')+' ('+fmt(lowTrain.training.rmse)+'). ':'No complete training scores. ')+
  (lowHold?'Lowest complete held-out RMSE: '+lowHold.terms.join(' + ')+' ('+fmt(lowHold.holdout.rmse)+'). ':'No complete held-out scores. ')+
  'Ties may exist. This is a descriptive comparison within the supplied library, not a unique equation or proof.');
 $('candidate').replaceChildren();
 candidates.forEach((c,i)=>{const o=el('option',(i+1)+'. '+c.terms.join(' + ')+' · '+c.status);o.value=String(i);$('candidate').append(o)});
 $('candidate').value=String(lowTrain?candidates.indexOf(lowTrain):0);
 $('candidates').replaceChildren(...candidates.map(c=>{
  const k=within(c,spec,tolerance);
  return row([c.terms.join(' + '),c.status,fmt(c.training?.rmse),fmt(c.holdout?.rmse),k?k.within+'/'+k.n:'—',
   c.status==='fitted'?'Coefficients: '+c.coefficients.map(fmt).join(', ')+'; rank '+c.rank+'; condition indicator '+fmt(c.condition)+(c.holdoutUnresolved?'; '+c.holdoutUnresolved+' unresolved held-out':''):(c.reason??'Unresolved')]);
 }));
 $('results').hidden=false;selected();
}
function calculate(spec,tolerance){
 if(typeof tolerance!=='number'||!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid absolute tolerance.');
 return {result:reconstructEquations(spec),tolerance};
}
function run(){
 clear('Calculating candidates…');
 try{const {spec,tolerance}=input();current=calculate(spec,tolerance);render();set('status','Reconstruction complete. Training-only coefficients; held-out results assessed separately.')}
 catch(e){clear('No results from these inputs.');set('error',e.message)}
}
function saveFile(name,data,type){
 const uri=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=uri;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(uri),2000);
}
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
// Spreadsheet-safe escaping for text cells; no executable formula is exported.
function cell(v){
 if(v===null||v===undefined)return '';
 if(typeof v==='number')return Number.isFinite(v)?String(v):'';
 let s=String(v);if(/^\s*[=+\-@]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function csv(rows){return rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n'}
function summaries(result,tolerance){
 return result.candidates.map(c=>{
  const {rows,...summary}=c;
  return {...summary,toleranceAssessment:within(c,result.spec,tolerance)};
 });
}
function candidateCSV(){
 if(!current)return;
 const {result,tolerance}=current;
 const rows=[['candidate','terms','status','rank','condition_indicator','coefficient_1','coefficient_2','coefficient_3','coefficient_4','training_rmse','training_mae','training_max_abs','holdout_rmse','holdout_mae','holdout_max_abs','absolute_tolerance','holdout_within','holdout_count','reason']];
 result.candidates.forEach((c,i)=>{const k=within(c,result.spec,tolerance);rows.push([i+1,c.terms.join(' | '),c.status,c.rank,c.condition,...Array.from({length:4},(_,j)=>c.coefficients?.[j]),c.training?.rmse,c.training?.mae,c.training?.maxAbs,c.holdout?.rmse,c.holdout?.mae,c.holdout?.maxAbs,tolerance,k?.within,k?.n,c.reason])});
 saveFile('omrl-equations-candidates-'+stamp()+'.csv',csv(rows),'text/csv;charset=utf-8');
}
function pointsCSV(){
 if(!current)return;const c=current.result.candidates[Number($('candidate').value)];if(!c)return;
 const spec=current.result.spec;
 const header=['candidate','role','row',...spec.variables,'target','predicted','residual'];
 saveFile('omrl-equations-predictions-'+stamp()+'.csv',csv([header,...rowsFor(c,spec).map(r=>[Number($('candidate').value)+1,r.role,r.index+1,...r.predictors,r.target,r.predicted,r.residual])]),'text/csv;charset=utf-8');
}
async function saveWork(){
 if(!current)return;const start=revision,{result,tolerance}=current;
 try{
  const state={schema:1,spec:result.spec,tolerance,resultSummary:summaries(result,tolerance)};
  const raw=await seal({format:'omrl-experiment',version:1,module:'equation-reconstruction.html',state});
  if(start===revision)saveFile('omrl-equation-reconstruction-'+stamp()+'.json',raw,'application/json');
 }catch(e){if(start===revision)set('portableStatus',e.message)}
}
function cancelPending(){
 fileRevision++;$('pending').hidden=true;
 try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname+location.hash)}catch{}
}
async function restore(file,home=false){
 if(!file)return;const pick=++fileRevision,start=revision;const active=()=>pick===fileRevision&&start===revision;
 try{
  if(file.size>5000000)throw Error('Select a work file up to 5 MB.');
  const {work,integrity}=await unseal(await file.text());
  if(!active())return;
  if(integrity!=='checksum-matched'||work.kind!=='experiment'||work.payload.module!=='equation-reconstruction.html')throw Error('Choose a checksummed Equation Reconstruction work file.');
  const state=work.payload.state;
  if(!obj(state)||state.schema!==1||!obj(state.spec)||!Array.isArray(state.resultSummary))throw Error('Unsupported equation reconstruction work schema.');
  // Recalculate from supplied specification. Stored result summaries are not reused.
  const next=calculate(state.spec,state.tolerance);
  if(!active())return;
  clear();writeInputs(next.result.spec,next.tolerance);current=next;render();
  set('status','Work restored by recalculation from its inputs.');set('portableStatus','Checksum matched. All displayed results regenerated from the specification; stored summaries were not trusted.');
  if(home)cancelPending();
 }catch(e){if(active())set('portableStatus',e.message+' Existing work unchanged.')}
}
async function loadCSV(id,target){
 const file=$(id).files[0];$(id).value='';if(!file)return;
 const pick=++fileRevision,start=revision,active=()=>pick===fileRevision&&start===revision;
 try{
  if(file.size>100000)throw Error('Select a CSV up to 100 KB.');
  const raw=await file.text();if(!active())return;parseRows(raw,variables(),target==='training'?'Training data':'Held-out data');
  $(target).value=raw;clear('CSV loaded. Reconstruct to update results.');
 }catch(e){if(active())set('error',e.message)}
}
for(const id of ['variables','training','holdout','terms','maxTerms','tolerance'])$(id).oninput=()=>clear();
$('demo').onclick=demo;$('run').onclick=run;$('candidate').onchange=selected;$('portableSave').onclick=saveWork;$('downloadCSV').onclick=candidateCSV;$('downloadPoints').onclick=pointsCSV;
$('portableUpload').onclick=()=>$('portableLoad').click();$('portableLoad').onchange=()=>{const f=$('portableLoad').files[0];$('portableLoad').value='';return restore(f)};
$('trainingFile').onchange=()=>loadCSV('trainingFile','training');$('holdoutFile').onchange=()=>loadCSV('holdoutFile','holdout');
demo();
if(new URLSearchParams(location.search).get('restore')==='1'){
 try{
  const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No work file ready.');
  $('pending').hidden=false;$('restorePending').onclick=()=>restore(new File([raw],'work.json'),true);$('cancelPending').onclick=cancelPending;
 }catch(e){set('portableStatus',e.message)}
}
