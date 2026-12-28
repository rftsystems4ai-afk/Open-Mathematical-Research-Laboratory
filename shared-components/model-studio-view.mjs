import {numeric,parseTraining,parseChallenge,parseOutcome,freezePlan,restoreSnapshot,evaluateOutcome,planCSV} from '../mathematical-engine/models/model-studio.mjs?v=87';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=85';
import {labels} from '../mathematical-engine/parser/coordinates.mjs';
const $=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
const sample=[[0,1.2],[1,3.4],[2,7.1],[3,11.7],[4,17.3],[5,23.2],[6,31.2],[7,39.4]], xs=[8,9,10], outcomes=[[8,49],[9,59.5],[10,71]];
const colors=['#1765a5','#087c62','#9f441f','#6e409a'],shapes=['○','□','△','◇'];
let snapshot=null, assessment=null, envelope=null, revision=0,outRevision=0,fileRevision=0;
const fmt=v=>v===null||v===undefined?'—':typeof v==='number'?String(Number(v.toPrecision(10))):String(v);
const set=(id,v)=>{$(id).textContent=String(v)};
function node(tag,value){const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);return e}
function row(values,header=false){const r=node('tr');for(const [i,v] of values.entries()){const e=node(header?'th':i===0?'th':'td',fmt(v));if(header)e.setAttribute('scope','col');else if(i===0)e.setAttribute('scope','row');r.append(e)}return r}
function table(id,rows,header=false){$(id).replaceChildren(...rows.map(r=>row(r,header)))}
function svg(tag,attrs={},value,parent=$('plot')){
 const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(value!==undefined)el.textContent=String(value);parent.append(el);return el;
}
function marker(type,x,y,colour,label,parent=$('plot')){
 if(!Number.isFinite(x)||!Number.isFinite(y))return;
 const a={stroke:colour,'stroke-width':2,fill:'white'};let el;const make=(tag,attrs)=>svg(tag,attrs,undefined,parent);
 if(type===0)el=make('circle',{...a,cx:x,cy:y,r:5});
 else if(type===1)el=make('rect',{...a,x:x-5,y:y-5,width:10,height:10});
 else if(type===2)el=make('polygon',{...a,points:[x+','+(y-6),(x-6)+','+(y+5),(x+6)+','+(y+5)].join(' ')});
 else if(type===3)el=make('polygon',{...a,points:[x+','+(y-6),(x-6)+','+y,x+','+(y+6),(x+6)+','+y].join(' ')});
 else if(type===4)el=make('circle',{cx:x,cy:y,r:3.5,fill:colour});
 else el=make('polygon',{stroke:colour,'stroke-width':2,fill:colour,points:[x+','+(y-7),(x-7)+','+y,x+','+(y+7),(x+7)+','+y].join(' ')});
 svg('title',{},label,el);
}
function chart(){
 $('plot').replaceChildren();
 const {spec,candidates}=snapshot;
 svg('title',{},'Training observations and frozen point predictions'+(assessment?' with revealed outcomes':''));
 const values=[...spec.training,...candidates.flatMap(c=>c.predictions.flatMap((y,i)=>y===null?[]:[[spec.challenge[i],y]])),...(assessment?.observations??[])];
 let lo=Math.min(...values.map(r=>r[0])),hi=Math.max(...values.map(r=>r[0])),bottom=Math.min(...values.map(r=>r[1])),top=Math.max(...values.map(r=>r[1]));
 if(lo===hi){const d=Math.abs(lo)*.1||1;lo-=d;hi+=d}
 if(bottom===top){const d=Math.abs(bottom)*.1||1;bottom-=d;top+=d}
 const X=x=>92+620*((x-lo)/(hi-lo)),Y=y=>330-285*((y-bottom)/(top-bottom));
 const xo=hi-lo<Math.abs(lo)*1e-5?lo:0,yo=top-bottom<Math.abs(bottom)*1e-5?bottom:0;
 const xt=labels(Array.from({length:5},(_,i)=>(lo-xo)+(hi-lo)*i/4)),yt=labels(Array.from({length:5},(_,i)=>(bottom-yo)+(top-bottom)*i/4));
 for(let i=0;i<=4;i++){const f=i/4,x=92+620*f,y=330-285*f;
  svg('line',{x1:x,x2:x,y1:45,y2:330,stroke:'#dce4eb'});svg('line',{x1:92,x2:712,y1:y,y2:y,stroke:'#dce4eb'});
  svg('text',{x,y:351,'font-size':11,'text-anchor':'middle',fill:'#334155'},xt[i]);
  svg('text',{x:86,y:y+4,'font-size':11,'text-anchor':'end',fill:'#334155'},yt[i]);
 }
 svg('text',{x:92,y:25,'font-size':14,fill:'#334155'},yo?'Observed or predicted y − ('+yo+')':'Observed or predicted y');
 svg('text',{x:402,y:378,'font-size':13,fill:'#334155','text-anchor':'middle'},xo?'x − ('+xo+')':'x');
 for(const [x,y] of spec.training)marker(4,X(x),Y(y),'#475569','Training: x='+x+', y='+y);
 candidates.forEach((c,j)=>c.predictions.forEach((y,i)=>{if(y!==null)marker(j,X(spec.challenge[i]),Y(y),colors[j],c.name+': x='+spec.challenge[i]+', predicted y='+y)}));
 if(assessment)for(const [x,y] of assessment.observations)marker(5,X(x),Y(y),'#111827','Observed challenge: x='+x+', y='+y);
 $('legend').replaceChildren(node('span','● Training observations'),...candidates.map((c,j)=>node('span',shapes[j]+' '+c.name)),...(assessment?[node('span','◆ Revealed outcomes')]:[]));
}
function residualChart(){
 const parent=$('residualPlot');parent.replaceChildren();$('residualSection').hidden=!assessment;
 if(!assessment)return;
 const {spec}=snapshot,r=assessment.results;
 const finite=r.flatMap(c=>c.residuals.filter(v=>v!==null)),scale=Math.max(spec.tolerance,...finite.map(Math.abs));
 const X=i=>94+610*((spec.challenge.length===1?.5:i/(spec.challenge.length-1))),Y=v=>180-135*(v/scale);
 const add=(tag,a,v)=>svg(tag,a,v,parent);
 add('title',{},'Frozen challenge residuals; dashed lines are positive and negative tolerance');
 add('rect',{x:94,y:Y(spec.tolerance),width:610,height:Y(-spec.tolerance)-Y(spec.tolerance),fill:'#e5f1e9'});
 for(const q of [-1,-.5,0,.5,1]){
  const y=Y(q*scale);add('line',{x1:94,x2:704,y1:y,y2:y,stroke:q===0?'#475569':'#dce4eb'});
  add('text',{x:88,y:y+4,'font-size':10,'text-anchor':'end',fill:'#334155'},fmt(q*scale));
 }
 for(const t of [-spec.tolerance,spec.tolerance])add('line',{x1:94,x2:704,y1:Y(t),y2:Y(t),stroke:'#164c83','stroke-dasharray':'5 4','stroke-width':1.8});
 for(let i=0;i<spec.challenge.length;i++){
  if(spec.challenge.length<=8||i===0||i===spec.challenge.length-1||i%Math.ceil(spec.challenge.length/6)===0)add('text',{x:X(i),y:336,'font-size':10,'text-anchor':'middle',fill:'#334155'},String(i+1));
 }
 r.forEach((c,j)=>c.residuals.forEach((v,i)=>{if(v!==null)marker(j,X(i),Y(v),colors[j],c.name+': challenge point '+(i+1)+', x='+spec.challenge[i]+', residual='+v,parent)}));
 add('text',{x:94,y:27,'font-size':14,fill:'#334155'},'Residual y − prediction');
 add('text',{x:399,y:361,'font-size':12,fill:'#334155','text-anchor':'middle'},'Challenge point index (see table)');
}
function formula(c,m){
 if(m.type==='fixed')return 'y = '+m.expression+' (fixed; no fit)';
 if(m.type==='bounded')return 'y = '+m.expression+'; p = '+c.parameters[0];
 return 'y = '+c.basis.map((b,i)=>'('+c.parameters[i]+') × ('+b+')').join(' + ')+(c.scale?c.scale.span?' where u = 2 × ((x − '+c.scale.lo+') / '+c.scale.span+') − 1':' where u = 0':'');
}
function render(){
 $('results').hidden=false;$('outcomePanel').hidden=false;
 const {spec,candidates,points}=snapshot;
 set('planInfo',spec.training.length+' shared training rows · '+spec.challenge.length+' new coordinates · '+candidates.length+' candidates · absolute tolerance '+spec.tolerance+'. Frozen values are retained without refitting.');
 set('checksum','SHA-256 of frozen plan: '+JSON.parse(envelope).checksum+' · consistency check only');
 chart();residualChart();
 const eligible=points.filter(p=>p.spread!==null);const max=eligible.length?eligible.reduce((a,b)=>b.spread>a.spread?b:a):null;
 set('disagreement',max?'Largest complete disagreement among the chosen x values: '+fmt(max.spread)+' at x = '+fmt(max.x)+'. '+(eligible.length<points.length?'Other incomplete points are excluded.':'')+' A candidate separation, not a measure of truth.':'Complete candidate disagreement is unavailable: at least one prediction is unresolved at every challenge point.');
 const summary=candidates.map((c,i)=>{
  const r=assessment?.results[i];return [c.name,c.status==='fitted'?c.parameters.length:'Unresolved',c.training?.rmse??null,r?.score?.rmse??null,r?.score?.maxAbs??null,r?(r.score?r.status+' ('+r.score.within+'/'+r.score.n+')':'Unresolved; '+r.failedPoints+' finite failure(s)'):c.status==='unresolved'?'Unresolved':'Predictions frozen'];
 });
 table('summary',summary);
 $('details').replaceChildren(...candidates.map((c,i)=>{
  const d=node('div');d.className='candidate-detail';d.append(node('strong',c.name));
  if(c.status==='unresolved')d.append(node('p','Unresolved: '+c.reason));
  else {d.append(node('p',formula(c,spec.models[i])));
   if(c.condition!==null)d.append(node('p','Scaled QR condition indicator: '+fmt(c.condition)+' (not an error bound).'));
   if(c.predictions.includes(null))d.append(node('p',c.predictions.filter(y=>y===null).length+' unresolved challenge prediction(s). Whole-model score withheld.'));
   if(c.warnings.length)d.append(node('p',c.warnings.join(' ')));
  }
  if(spec.models[i].assumptions)d.append(node('p','Assumption: '+spec.models[i].assumptions));return d;
 }));
 const header=['x','Training range','Disagreement',...candidates.map(c=>c.name+' prediction')];
 if(assessment)header.push('Observed y',...candidates.map(c=>c.name+' residual'));
 table('pointsHead',[header],true);
 table('points',points.map((p,i)=>{
  const r=[p.x,p.range,p.spread,...candidates.map(c=>c.predictions[i])];
  if(assessment)r.push(assessment.observations[i][1],...assessment.results.map(q=>q.residuals[i]));return r;
 }));
 $('report').disabled=!assessment;
 $('demoOutcome').disabled=JSON.stringify(spec.training)!==JSON.stringify(sample)||JSON.stringify(spec.challenge)!==JSON.stringify(xs);
}
function clearOutcome(message=''){
 assessment=null;outRevision++;set('outcomeStatus',message);set('outcomeError','');$('report').disabled=true;if(snapshot)render();
}
function clearPlan(message='Edit the inputs, then freeze predictions.'){
 snapshot=null;assessment=null;envelope=null;revision++;outRevision++;
 $('results').hidden=true;$('outcomePanel').hidden=true;$('outcomes').value='';$('outcomeFile').value='';$('report').disabled=true;
 for(const id of ['summary','points','pointsHead','details','plot','legend','residualPlot'])$(id).replaceChildren();
 for(const id of ['planInfo','checksum','disagreement','error','portableStatus','outcomeStatus','outcomeError'])set(id,'');
 set('status',message);
}
function groups(i){
 const t=$('type'+i).value;
 $('expressionGroup'+i).hidden=t!=='fixed'&&t!=='bounded';
 $('basisGroup'+i).hidden=t!=='custom';
 $('boundsGroup'+i).hidden=t!=='bounded';
}
function inputs(){
 const models=[];
 for(let i=1;i<=4;i++){
  if(i>2&&!$('enabled'+i).checked)continue;
  const type=$('type'+i).value,m={name:$('name'+i).value,assumptions:$('assumptions'+i).value,type};
  if(type==='fixed'||type==='bounded')m.expression=$('expression'+i).value;
  if(type==='custom')m.bases=$('bases'+i).value.trim().split(/\r?\n/);
  if(type==='bounded')Object.assign(m,{pLo:numeric($('pLo'+i).value),pHi:numeric($('pHi'+i).value),samples:Number($('samples'+i).value)});
  models.push(m);
 }
 return {question:$('question').value,provenance:$('provenance').value,training:parseTraining($('training').value),challenge:parseChallenge($('challenge').value),tolerance:numeric($('tolerance').value),models};
}
function writeInputs(spec){
 $('question').value=spec.question;$('provenance').value=spec.provenance;$('training').value='x,y\n'+spec.training.map(r=>r.join(',')).join('\n');$('challenge').value='x\n'+spec.challenge.join('\n');$('tolerance').value=spec.tolerance;
 for(let i=1;i<=4;i++){
  const m=spec.models[i-1];if(i>2)$('enabled'+i).checked=!!m;
  $('type'+i).value=m?.type??'fixed';$('name'+i).value=m?.name??'Candidate '+i;$('assumptions'+i).value=m?.assumptions??'';
  $('expression'+i).value=m?.expression??'1+2*x+0.5*x^2';$('bases'+i).value=(m?.bases??['1','x','sin(x)']).join('\n');
  $('pLo'+i).value=m?.pLo??0;$('pHi'+i).value=m?.pHi??2;$('samples'+i).value=m?.samples??41;groups(i);
 }
}
function demo(){
 clearPlan('Synthetic demonstration loaded. Freeze before revealing example outcomes.');
 writeInputs({question:'Does the most flexible fitted polynomial predict new values best?',provenance:'Synthetic noisy quadratic training example; new synthetic outcomes are a demonstration, not independent physical data.',training:sample,challenge:xs,tolerance:.5,models:[{name:'Linear trend',type:'linear',assumptions:'Straight-line relationship'},{name:'Quadratic trend',type:'quadratic',assumptions:'Allows curvature'},{name:'Cubic trend',type:'cubic',assumptions:'Allows additional curvature'}]});
}
function payload(s,o=null){return {format:'omrl-experiment',version:1,module:'model-studio.html',state:{snapshot:s,observations:o}}}
async function freeze(){
 clearPlan('Freezing candidate predictions…');const start=revision;
 try{const s=freezePlan(inputs()),raw=await seal(payload(s));if(start!==revision)return;snapshot=s;envelope=raw;render();set('status','Predictions frozen. Save the plan before entering outcomes.');}
 catch(e){if(start===revision){clearPlan('No prediction plan frozen.');set('error',e.message)}}
}
function reveal(){
 if(!snapshot)return;clearOutcome();
 try{assessment=evaluateOutcome(snapshot,parseOutcome($('outcomes').value));render();set('outcomeStatus','Evaluated '+assessment.observations.length+' outcomes against the unchanged frozen values. No refitting.');}
 catch(e){set('outcomeError',e.message)}
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
function savePlan(){if(envelope)download('omrl-model-studio-plan-'+stamp()+'.json',envelope,'application/json')}
async function saveReport(){
 if(!snapshot||!assessment)return;const start=revision,o=outRevision;
 try{const raw=await seal(payload(snapshot,assessment.observations));if(start===revision&&o===outRevision)download('omrl-model-studio-outcome-'+stamp()+'.json',raw,'application/json')}
 catch(e){set('portableStatus',e.message)}
}
async function restore(file,home=false){
 if(!file)return;const pick=++fileRevision,start=revision,o=outRevision;const isCurrent=()=>pick===fileRevision&&start===revision&&o===outRevision;
 try{
  if(file.size>1000000)throw Error('Studio file exceeds 1 MB.');
  const {work,integrity}=await unseal(await file.text());
  if(integrity!=='checksum-matched'||work.kind!=='experiment'||work.payload.module!=='model-studio.html')throw Error('Choose a checksummed Model Investigation Studio file.');
  const state=work.payload.state;if(!state||Object.keys(state).length!==2||!Object.hasOwn(state,'observations'))throw Error('Invalid studio work.');
  const s=restoreSnapshot(state.snapshot),a=state.observations===null?null:evaluateOutcome(s,state.observations),raw=await seal(payload(s));
  if(!isCurrent())return;
  clearPlan();writeInputs(s.spec);snapshot=s;envelope=raw;assessment=a;
  if(a)$('outcomes').value='x,y\n'+a.observations.map(r=>r.join(',')).join('\n');
  render();set('status','Frozen plan restored without replacing its original predictions.');set('portableStatus','Checksum matched and numerical replay passed.');
  if(a)set('outcomeStatus','Stored challenge outcomes re-evaluated without refitting.');
  if(home)cancelPending();
 }catch(e){if(isCurrent())set('portableStatus',e.message+' Existing work unchanged.')}
 finally{if(pick===fileRevision)$('portableLoad').value=''}
}
function cancelPending(){ fileRevision++;$('pending').hidden=true;try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname)}catch{} }
async function importText(id,target,training){
 const f=$(id).files[0];if(!f)return;const pick=++fileRevision,start=revision,o=outRevision;
 const isCurrent=()=>pick===fileRevision&&start===revision&&o===outRevision;
 try{if(f.size>100000)throw Error('CSV exceeds 100 KB.');const raw=await f.text();if(!isCurrent())return;
  if(training){parseTraining(raw);$(target).value=raw;clearPlan('Training CSV loaded; freeze a new plan.')}
  else{if(!snapshot)throw Error('Freeze predictions first.');parseOutcome(raw);$(target).value=raw;clearOutcome('Outcomes imported. Evaluate to compare against the frozen plan.')}
 }catch(e){if(isCurrent())set(training?'error':'outcomeError',e.message)}finally{if(pick===fileRevision)$(id).value=''}
}
for(const id of ['question','provenance','training','challenge','tolerance'])$(id).oninput=()=>clearPlan();
for(let i=1;i<=4;i++){
 for(const pre of ['name','assumptions','expression','bases','pLo','pHi','samples','type']){
  $(pre+i).oninput=()=>{groups(i);clearPlan()};
 }
 if(i>2)$('enabled'+i).oninput=()=>clearPlan();
}
$('demo').onclick=demo;$('freeze').onclick=freeze;$('reveal').onclick=reveal;
$('outcomes').oninput=()=>clearOutcome('Outcomes edited. Re-evaluate; predictions remain unchanged.');
$('demoOutcome').onclick=()=>{if($('demoOutcome').disabled)return;$('outcomes').value='x,y\n'+outcomes.map(r=>r.join(',')).join('\n');reveal()};
$('trainingFile').onchange=()=>importText('trainingFile','training',true);
$('outcomeFile').onchange=()=>importText('outcomeFile','outcomes',false);
$('portableSave').onclick=savePlan;$('report').onclick=saveReport;
$('portableUpload').onclick=()=>$('portableLoad').click();$('portableLoad').onchange=()=>restore($('portableLoad').files[0]);
$('csv').onclick=()=>{if(snapshot)download('omrl-model-studio-points-'+stamp()+'.csv',planCSV(snapshot,assessment),'text/csv;charset=utf-8')};
$('svg').onclick=()=>{if(snapshot)download('omrl-model-studio-plot-'+stamp()+'.svg',new XMLSerializer().serializeToString($('plot')),'image/svg+xml')};
$('residualSVG').onclick=()=>{if(snapshot&&assessment)download('omrl-model-studio-residual-'+stamp()+'.svg',new XMLSerializer().serializeToString($('residualPlot')),'image/svg+xml')};
demo();
if(new URLSearchParams(location.search).get('restore')==='1'){
 try{const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No pending file.');$('pending').hidden=false;$('restorePending').onclick=()=>restore(new File([raw],'work.json'),true);$('cancelPending').onclick=cancelPending}
 catch(e){set('portableStatus',e.message)}
}
