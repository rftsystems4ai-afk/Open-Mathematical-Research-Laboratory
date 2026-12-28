import {exampleSystem,prepareSystem,SYSTEM_LIMITS,periodicRingEdges} from '../mathematical-engine/models/coupled-system.mjs?v=92';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=92';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
const $=id=>document.getElementById(id), text=(id,s)=>$(id).textContent=s;
const inputs=['nodeFields','edgeFields','nodes','edges','parameters','nodeRates','fluxes','edgeRates','sourceRates','targetRates','projectedFields','duration','steps','method','eqTolerance','eqIterations','contParam','contMin','contMax','contCount','seed','trials','weightRelative','initialAbsolute','threshold','positiveWeights','pertRefine','refinementTolerance','period','periodSteps','closureTolerance','derivativeTolerance','variationalSteps','mapTolerance','unitMargin','rotations','neutralVectors','observableDefinitions'];
let activeWorker=null, output=null, series=null, csvRows=null, revision=0,fileRevision=0;
function number(s,label){
 const v=String(s).trim();
 if(!v||!representable(v)||!Number.isFinite(Number(v)))throw Error(label+' requires a representable finite decimal.');
 return Number(v);
}
function numeric(id){return number($(id).value,$(id).labels?.[0]?.textContent||id)}
function integer(id,min,max){const n=numeric(id);if(!Number.isInteger(n)||n<min||n>max)throw Error(id+' must be an integer from '+min+' to '+max);return n}
function list(s){return s.trim()?s.split(',').map(v=>v.trim()):[]}
function lines(s){return s.split(/\r?\n/).filter(l=>l.trim())}
function maps(s,parse){const m=Object.create(null);for(const row of lines(s)){const i=row.indexOf('=');if(i<1)throw Error('Expected name=expression: '+row.slice(0,60));const k=row.slice(0,i).trim(),v=row.slice(i+1).trim();if(!v||Object.hasOwn(m,k))throw Error('Blank or duplicate definition: '+k);m[k]=parse(v,k)}return m}
function readSpec(){
 const nodeFields=list($('nodeFields').value),edgeFields=list($('edgeFields').value);
 const nodes=lines($('nodes').value).map((row,i)=>row.split(',').map((v,j)=>number(v,'Node '+i+' component '+j)));
 const edges=lines($('edges').value).map((row,i)=>{const v=row.split(',').map((x,j)=>number(x,'Edge '+i+' column '+j));if(v.length!==3+edgeFields.length)throw Error('Edge '+i+' must contain source, target, weight and all edge fields');return {from:v[0],to:v[1],weight:v[2],state:v.slice(3)}});
 const spec={nodeFields,edgeFields,nodes,edges,parameters:maps($('parameters').value,number),nodeRates:maps($('nodeRates').value,v=>v),edgeRates:maps($('edgeRates').value,v=>v),fluxes:maps($('fluxes').value,v=>v)};
 const source=maps($('sourceRates').value,v=>v),target=maps($('targetRates').value,v=>v),projectedFields=list($('projectedFields').value);
 if(Object.keys(source).length||Object.keys(target).length)spec.endpointRates={source,target};if(projectedFields.length)spec.projectedFields=projectedFields;return spec;
}
function writeSpec(spec){
 $('nodeFields').value=spec.nodeFields.join(',');$('edgeFields').value=spec.edgeFields.join(',');
 $('nodes').value=spec.nodes.map(r=>r.join(',')).join('\n');$('edges').value=spec.edges.map(e=>[e.from,e.to,e.weight,...e.state].join(',')).join('\n');
 for(const key of ['parameters','nodeRates','edgeRates','fluxes'])$(key).value=Object.entries(spec[key]).map(([k,v])=>k+'='+v).join('\n');
 $('sourceRates').value=Object.entries(spec.endpointRates?.source??{}).map(([k,v])=>k+'='+v).join('\n');$('targetRates').value=Object.entries(spec.endpointRates?.target??{}).map(([k,v])=>k+'='+v).join('\n');$('projectedFields').value=(spec.projectedFields??[]).join(',');
 $('contParam').value=Object.keys(spec.parameters)[0]||'';
}
function settings(){
 return Object.fromEntries(inputs.slice(11).map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]));
}
// Accept the exact previous release control schema and migrate the four new
// periodic controls to explicit defaults. Never borrow current tab values.
const PERIODIC_DEFAULTS={period:'6.283185307179586',periodSteps:'200',closureTolerance:'0.000001',derivativeTolerance:'0.0001'};
const VARIATIONAL_DEFAULTS={variationalSteps:'100',mapTolerance:'0.00001',unitMargin:'0.0001',rotations:'',neutralVectors:'',observableDefinitions:''};
function observableInput(v){if(!v.trim())return undefined;const defs=JSON.parse(v);if(!Array.isArray(defs)||defs.length<1||defs.length>8||defs.some(d=>!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!['name','node','edge','rateNode','rateEdge'].includes(k))||typeof d.name!=='string'||!d.name.trim()||typeof d.node!=='string'||typeof d.edge!=='string'||['rateNode','rateEdge'].some(k=>Object.hasOwn(d,k)&&typeof d[k]!=='string')))throw Error('Use 1–8 observable objects with name, node, edge and optional rate expression strings.');return defs}
function matrixInput(v,label,columns){return lines(v).map((row,i)=>{const values=row.split(',').map((a,j)=>number(a,label+' row '+i+' col '+j));if(columns!=null&&values.length!==columns)throw Error(label+' row must have '+columns+' values');return values})}
function validateSettings(s){
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid settings');
 const all=inputs.slice(11),middle=all.filter(k=>!Object.hasOwn(VARIATIONAL_DEFAULTS,k)),legacy=middle.filter(k=>!Object.hasOwn(PERIODIC_DEFAULTS,k)), keys=Object.keys(s);
 const exact=set=>keys.length===set.length&&set.every(k=>Object.hasOwn(s,k));
 const old=exact(legacy),prior=exact(middle);
 if(!old&&!prior&&!exact(all))throw Error('Missing or unknown portable control settings');
 const normalized=old?{...s,...PERIODIC_DEFAULTS,...VARIATIONAL_DEFAULTS}:prior?{...s,...VARIATIONAL_DEFAULTS}:{...s};
 const ranges={duration:[SYSTEM_LIMITS.minDuration,SYSTEM_LIMITS.maxDuration],steps:[1,2000,true],eqTolerance:[1e-14,1],eqIterations:[1,100,true],contMin:[-1e100,1e100],contMax:[-1e100,1e100],contCount:[2,31,true],seed:[0,4294967295,true],trials:[1,100,true],weightRelative:[0,1],initialAbsolute:[0,1e100],threshold:[0,1e100],refinementTolerance:[0,1e100],period:[SYSTEM_LIMITS.minDuration,SYSTEM_LIMITS.maxDuration],periodSteps:[4,1000,true],closureTolerance:[1e-12,1e-2],derivativeTolerance:[1e-8,1e-2],variationalSteps:[4,1000,true],mapTolerance:[1e-12,1e-2],unitMargin:[1e-12,1e-2]};
 for(const id of all){
  const value=normalized[id];
  if(id==='positiveWeights'||id==='pertRefine'){if(typeof value!=='boolean')throw Error('Invalid checkbox setting: '+id);continue}
  if(id==='observableDefinitions'){if(typeof value!=='string'||value.length>16000)throw Error('Invalid observable control');observableInput(value);continue}
  if(id==='rotations'||id==='neutralVectors'){if(typeof value!=='string'||value.length>20000)throw Error('Invalid matrix control: '+id);matrixInput(value,id,id==='rotations'?3:null);continue}
  if(typeof value!=='string'||value.length>80)throw Error('Invalid control setting: '+id);
  if(id==='method'){if(!['rk4','heun'].includes(value))throw Error('Unsupported integration method');continue}
  if(id==='contParam'){if(value!==''&&!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(value.trim()))throw Error('Invalid continuation parameter name');continue}
  const n=number(value,id),[lo,hi,int]=ranges[id];
  if(n<lo||n>hi||(int&&!Number.isSafeInteger(n)))throw Error('Control outside supported range: '+id);
 }
 return {values:normalized,legacy:old||prior};
}
function writeSettings(s){
 for(const [id,value] of Object.entries(s)){
  const e=$(id);if(e.type==='checkbox')e.checked=value;else e.value=value;
 }
}
function simOptions(){return {duration:numeric('duration'),steps:integer('steps',1,2000),method:$('method').value}}
function eqOptions(){return {tolerance:numeric('eqTolerance'),maxIterations:integer('eqIterations',1,100)}}
function optionsFor(action){
 if(action==='simulate'||action==='refine'){const o=simOptions(),observables=observableInput($('observableDefinitions').value);if(observables!==undefined)o.observables=observables;return o;}
 if(action==='equilibrium')return eqOptions();
 if(action==='variational')return {period:numeric('period'),steps:integer('variationalSteps',4,1000),closureTolerance:numeric('closureTolerance'),mapTolerance:numeric('mapTolerance'),unitMargin:numeric('unitMargin'),rotations:matrixInput($('rotations').value,'Rotation',3),neutralVectors:matrixInput($('neutralVectors').value,'Neutral direction')};
 if(action==='periodic')return {period:numeric('period'),steps:integer('periodSteps',4,1000),closureTolerance:numeric('closureTolerance'),derivativeTolerance:numeric('derivativeTolerance')};
 if(action==='continuation'){
  const lo=numeric('contMin'),hi=numeric('contMax'),n=integer('contCount',2,31);
  if(!(hi>lo))throw Error('Maximum continuation value must exceed minimum');
  return {...eqOptions(),parameter:$('contParam').value.trim(),values:Array.from({length:n},(_,i)=>i===n-1?hi:lo+(hi-lo)*i/(n-1))};
 }
 if(action==='perturb')return {...simOptions(),seed:integer('seed',0,4294967295),trials:integer('trials',1,100),weightRelative:numeric('weightRelative'),initialAbsolute:numeric('initialAbsolute'),threshold:numeric('threshold'),positiveWeights:$('positiveWeights').checked,refine:$('pertRefine').checked,refinementTolerance:numeric('refinementTolerance')};
 throw Error('Unsupported calculation');
}
function setBusy(b){$('cancelRun').disabled=!b;for(const id of ['simulate','refine','equilibrium','continuation','periodic','variational','perturb'])$(id).disabled=b}
function clearResult(msg){
 if(activeWorker){activeWorker.terminate();activeWorker=null}
 output=series=csvRows=null;revision++;setBusy(false);$('network').replaceChildren();$('trajectory').replaceChildren();$('series').replaceChildren();text('graph-caption','Run a numeric investigation to view the validated graph.');text('system-description','No validated system yet.');text('series-caption','');
 $('graph-area').hidden=$('table-area').hidden=true;$('summary').replaceChildren();$('table-area').replaceChildren();text('raw','');
 for(const id of ['exportCSV','exportResult','exportGraph'])$(id).disabled=true;text('status',msg);
}
function showParagraph(s){const p=document.createElement('p');p.textContent=s;$('summary').append(p)}
const fmt=v=>typeof v==='number'?(Number.isFinite(v)?Number(v.toPrecision(9)).toString():'Unresolved'):v==null?'—':String(v);
function table(rows){
 csvRows=rows;$('exportCSV').disabled=!rows.length;
 const tab=document.createElement('table'),thead=document.createElement('thead'),tr=document.createElement('tr');
 for(const value of rows[0]){let th=document.createElement('th');th.scope='col';th.textContent=String(value);tr.append(th)}thead.append(tr);tab.append(thead);
 const tbody=document.createElement('tbody');
 for(const row of rows.slice(1,251)){const tr=document.createElement('tr');for(const value of row){const td=document.createElement('td');td.textContent=fmt(value);tr.append(td)}tbody.append(tr)}
 tab.append(tbody);$('table-area').replaceChildren(tab);$('table-area').hidden=false;if(rows.length>251)showParagraph('Showing first 250 rows. CSV contains the full numeric table.');
}
const SVG='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={},label=''){const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(label)e.textContent=label;return e}
function renderGraph(spec){
 const svg=$('network');svg.replaceChildren();
 const positions=spec.nodes.map((_,i)=>[300+250*Math.cos(2*Math.PI*i/spec.nodes.length-Math.PI/2),165+125*Math.sin(2*Math.PI*i/spec.nodes.length-Math.PI/2)]);
 if(positions.length===1)positions[0]=[300,165];
 for(const e of spec.edges){const a=positions[e.from],b=positions[e.to];if(!a||!b)continue;
  svg.append(svgEl('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#7993af','stroke-width':1.8}));
  if(positions.length<=12&&spec.edges.length<=20)svg.append(svgEl('text',{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2-5,'text-anchor':'middle'},fmt(e.weight)));
 }
 positions.forEach((p,i)=>{svg.append(svgEl('circle',{cx:p[0],cy:p[1],r:positions.length>20?10:16,fill:'#164c83'}));svg.append(svgEl('text',{x:p[0],y:p[1]+4,'text-anchor':'middle',style:'fill:white;font-size:10px'},String(i)))});
 text('graph-caption',spec.nodes.length+' nodes · '+spec.edges.length+' oriented edges (orientation is defined by the input rows; overlapping parallel edges may look like one).');
 text('system-description',output.labels.length+' state components · '+(output.autonomous?'autonomous expressions':'time-dependent expressions')+' · '+Object.keys(spec.parameters).length+' named parameters.');
}
function plot(){
 if(!series)return;
 const idx=Number($('series').value),points=series.times.map((t,i)=>[t,series.states[i]?.[idx]??null]),valid=points.filter(p=>Number.isFinite(p[1])),svg=$('trajectory');svg.replaceChildren();
 if(!valid.length){text('series-caption','No resolved numerical points to plot.');$('exportGraph').disabled=true;return}
 let xmin=Math.min(...points.map(p=>p[0])),xmax=Math.max(...points.map(p=>p[0])),ymin=Math.min(...valid.map(p=>p[1])),ymax=Math.max(...valid.map(p=>p[1]));
 if(xmax===xmin){xmin-=.5;xmax+=.5}
 if(ymax===ymin){const dy=Math.max(1,Math.abs(ymin)*.1);ymin-=dy;ymax+=dy}
 if(!Number.isFinite(ymax-ymin)||!(xmax>xmin)){text('series-caption','Plot not resolved at this numeric range. Use the CSV.');$('exportGraph').disabled=true;return}
 const x=t=>65+610*(t-xmin)/(xmax-xmin),y=v=>280-235*(v-ymin)/(ymax-ymin);
 for(let i=0;i<=4;i++){
  const tx=xmin+(xmax-xmin)*i/4,vy=ymin+(ymax-ymin)*i/4;
  svg.append(svgEl('line',{x1:x(tx),y1:45,x2:x(tx),y2:280,stroke:'#d5e0eb'}),svgEl('text',{x:x(tx),y:301,'text-anchor':'middle'},fmt(tx)));
  svg.append(svgEl('line',{x1:65,y1:y(vy),x2:675,y2:y(vy),stroke:'#d5e0eb'}),svgEl('text',{x:57,y:y(vy)+4,'text-anchor':'end'},fmt(vy)));
 }
 let segment=[];const flush=()=>{if(segment.length>1)svg.append(svgEl('polyline',{points:segment.join(' '),fill:'none',stroke:'#164c83','stroke-width':2.5}));segment=[]};
 for(const p of points){if(!Number.isFinite(p[1])){flush();continue}segment.push(x(p[0])+','+y(p[1]));if(series.points||valid.length===1)svg.append(svgEl('circle',{cx:x(p[0]),cy:y(p[1]),r:3,fill:'#164c83'}))}flush();
 svg.append(svgEl('text',{x:370,y:322,'text-anchor':'middle'},series.axis||'Time'),svgEl('title',{},series.labels[idx]));text('series-caption',series.labels[idx]+': sampled minimum '+fmt(Math.min(...valid.map(p=>p[1])))+', maximum '+fmt(Math.max(...valid.map(p=>p[1])))+'. Unresolved points are omitted, never treated as zero.');$('exportGraph').disabled=false;
}
function plotSeries(run){
 series=run;const sel=$('series');sel.replaceChildren();
 series.labels.forEach((label,i)=>{const opt=document.createElement('option');opt.value=i;opt.textContent=label;sel.append(opt)});sel.value='0';$('graph-area').hidden=false;plot();
}
function trajectory(run,diagnostics){
 const obs=diagnostics?.observables??[],labels=[...output.labels,...obs.map(o=>'Observable: '+o.name)];
 plotSeries({...run,labels,states:run.states.map((r,i)=>[...r,...obs.map(o=>o.values[i]??null)])});
 for(const o of obs){showParagraph('Observable '+o.name+': '+o.status+'; maximum absolute drift '+fmt(o.maxAbsDrift)+', relative drift '+fmt(o.maxRelativeDrift)+'.'+(o.balance?' Rate-balance '+o.balance.status+'; maximum absolute residual '+fmt(o.balance.maxAbsResidual)+'.':''));}
 const extra=obs.filter(o=>o.rates).flatMap(o=>['Rate: '+o.name,'Balance residual: '+o.name]);
 table([['Time',...labels,...extra],...run.times.map((t,i)=>[t,...run.states[i],...obs.map(o=>o.values[i]??null),...obs.filter(o=>o.rates).flatMap(o=>[o.rates[i]??null,o.balance?.residuals?.[i]??null])])]);
}

function render(o){
 output=o;const r=o.result;renderGraph(o.spec);$('exportResult').disabled=false;const raw=JSON.stringify(r,null,2);text('raw',raw.length>80000?raw.slice(0,80000)+'\n[Preview truncated; download full JSON for all values.]':raw);
 if(o.action==='simulate'){showParagraph('Integrated '+o.labels.length+' components over '+fmt(o.settings.duration)+' time units. No error estimate from this single run.');trajectory(r,r.observables)}
 else if(o.action==='refine'){showParagraph('Coarse steps '+r.coarseSteps+'; fine steps '+r.fineSteps+'. Largest endpoint difference '+fmt(r.maxAbs)+', RMS difference '+fmt(r.rms)+'. This is a numerical comparison, not a rigorous error bound.');trajectory(r.fine,r.observables?.fine)}
 else if(o.action==='equilibrium'){
  const e=r.equilibrium,s=r.stability;showParagraph('Equilibrium search: '+e.status+' · residual '+fmt(e.residual)+' · iterations '+fmt(e.iterations)+'. '+(e.reason||''));
  if(s){showParagraph('Local diagnostic: '+s.status+' — '+(s.reason||'')+'.');if(s.eigenvalues)showParagraph('Numerical eigenvalues (real, imaginary): '+s.eigenvalues.map(z=>'('+z.map(fmt).join(', ')+')').join('; '));if(s.gershgorin?.disks)showParagraph('Largest estimated Gershgorin real-axis upper endpoint: '+fmt(Math.max(...s.gershgorin.disks.map(d=>d.upper)))+'.');}if(Array.isArray(e.state))table([['Component','Candidate state'],...o.labels.map((v,i)=>[v,e.state[i]])])
 }
 else if(o.action==='variational'){
  showParagraph('Variational return: '+r.status+' — '+(r.reason||'')+'.');if(r.closure)showParagraph('Raw relative closure '+fmt(r.closure.rawRelative)+'; corrected finer closure '+fmt(r.closure.fineRelative)+'; matched trajectory difference '+fmt(r.closure.relativeTrajectoryDifference)+'.');if(r.symmetry)showParagraph('Sampled symmetry/time check: '+r.symmetry.status+' (not proof).');if(r.returnMap)showParagraph('Return-map refinement discrepancy '+fmt(r.returnMap.relativeDifference)+'.');if(r.spectrum)showParagraph('Spectral diagnostic: '+r.spectrum.classification+' — '+r.spectrum.reason+'.');if(r.neutralDiagnostics?.length)showParagraph('Supplied neutral-direction residuals: '+r.neutralDiagnostics.map(d=>fmt(d.relativeUnitResidual)).join(', ')+'. No automatic removal.');if(r.spectrum?.eigenvalues)table([['Multiplier','Real part','Imaginary part','Modulus'],...r.spectrum.eigenvalues.map((v,i)=>[i+1,v[0],v[1],Math.hypot(...v)])]);else if(r.returnMap)table([['Component',...o.labels],...r.returnMap.fine.map((row,i)=>[o.labels[i],...row])]);
 }else if(o.action==='periodic'){
  showParagraph('Return-map diagnostic: '+r.status+' — '+(r.reason||'')+'.');
  if(r.closure)showParagraph('Closure/refinement checks: '+(r.closure.passed?'met numerical thresholds':'not met')+'. Refined relative closure '+fmt(r.closure.relativeRefined)+'; coarse/fine difference '+fmt(r.closure.relativeRefinementDifference)+'.');
  if(r.nearUnitDirections!==null&&r.nearUnitDirections!==undefined)showParagraph('Estimated multipliers near the unit circle: '+fmt(r.nearUnitDirections)+'.');
  if(r.multiplierReason)showParagraph('Individual multipliers withheld: '+r.multiplierReason);
  if(r.multipliers) table([['Multiplier','Real part','Imaginary part','Modulus'],...r.multipliers.map((v,i)=>[i+1,v[0],v[1],Math.hypot(...v)])]);
  else if(r.flowMapJacobian?.matrix)table([['Component',...o.labels],...r.flowMapJacobian.matrix.map((row,i)=>[o.labels[i],...row])]);
 }else if(o.action==='continuation'){
  showParagraph('Parameter '+r.parameter+' — '+r.convergedCount+' converged candidate(s) out of '+r.rows.length+'. Failure does not prove nonexistence.');
  plotSeries({times:r.rows.map(v=>v.value),states:r.rows.map(v=>v.equilibrium?.status==='converged'?v.equilibrium.state:null),labels:o.labels,axis:r.parameter,points:true});
  table([['Parameter','Equilibrium status','Residual','Local diagnostic',...o.labels],...r.rows.map(v=>[v.value,v.equilibrium?.status,v.equilibrium?.residual,v.stability?.status,...o.labels.map((_,i)=>v.equilibrium?.state?.[i]??null)])])
 }else {
  const s=r.summary;showParagraph('Within threshold: '+s.withinThreshold+' · exceeds: '+s.exceedsThreshold+' · withheld: '+s.withheld+' · failed: '+s.failed+'. Baseline '+r.baseline.status+'.');
  plotSeries({times:r.runs.map(v=>v.index),states:r.runs.map(v=>[v.finalDistance,o.settings.threshold]),labels:['Final Euclidean distance','Declared threshold'],axis:'Trial index',points:true});
  table([['Trial','Classification','Final distance','Maximum component deviation','Refinement difference','Failure / withholding'],...r.runs.map(v=>[v.index,v.status,v.finalDistance,v.maxComponentDeviation,v.refinementDifference,v.error])]);
 }
 text('status','Calculation complete. Review diagnostics and numerical limitations before relying on results.');
}
function run(action){
 clearResult('Validating input…');
 try {
  const spec=readSpec(),options=optionsFor(action),token=revision;
  activeWorker=new Worker(new URL('./coupled-system-worker.mjs?v=92',import.meta.url),{type:'module'});setBusy(true);text('status','Computing locally. You can cancel without losing settings.');
  activeWorker.onmessage=e=>{if(token!==revision)return;activeWorker?.terminate();activeWorker=null;setBusy(false);if(!e.data.ok){text('status','Calculation withheld: '+e.data.error);return}try{render(e.data.output)}catch(err){clearResult('Could not display result: '+err.message)}};
  activeWorker.onerror=e=>{if(token!==revision)return;clearResult('Calculation worker stopped: '+(e.message||'module unavailable'));};
  activeWorker.postMessage({spec,action,options})
 }catch(e){clearResult('Input rejected: '+e.message)}
}
function download(name,body,mime){
 const url=URL.createObjectURL(new Blob([body],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function csvCell(value){let s=value==null?'':String(value);if(typeof value==='string'&&/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
async function save(){
 try{const spec=prepareSystem(readSpec()).spec,controls=validateSettings(settings()).values,data=await seal({format:'omrl-experiment',version:1,module:'coupled-system.html',state:{spec,settings:controls}});download('omrl-coupled-settings.json',data,'application/json');text('fileStatus','Settings exported with local checksum. Results can be downloaded separately.')}
 catch(e){text('fileStatus','Settings not saved: '+e.message)}
}
async function restore(raw,token){
 try{
  const {work,integrity}=await unseal(raw);if(token!==fileRevision)return;
  if(work.kind!=='experiment'||work.payload.module!=='coupled-system.html')throw Error('Not a coupled-system settings file');
  const {spec,settings:s}=work.payload.state,validated=prepareSystem(spec).spec;
  // Validate all portable controls before changing the form. Action-specific constraints are still checked on calculation.
  const controls=validateSettings(s);
  writeSpec(validated);writeSettings(controls.values);
  clearResult('Settings restored. Run a fresh calculation.');text('fileStatus',(integrity==='checksum-matched'?'Checksum matched; validated system and scalar controls restored.':'Legacy file: source checksum unverified; validated system and scalar controls restored.')+(controls.legacy?' Older control schema: missing newer controls reset to documented defaults.':'')+' Action-specific constraints are checked when calculating.');
  $('pending').hidden=true;try{sessionStorage.removeItem('omrl-pending-upload')}catch{}
 }catch(e){if(token===fileRevision)text('fileStatus','File not restored: '+e.message)}
}
for(const id of ['simulate','refine','equilibrium','continuation','periodic','variational','perturb'])$(id).addEventListener('click',()=>run(id));
$('cancelRun').addEventListener('click',()=>clearResult('Calculation cancelled. Settings retained.'));
for(const id of inputs)$(id).addEventListener('input',()=>{fileRevision++;clearResult('Settings changed. Run again to produce current results.');$('network').replaceChildren();text('graph-caption','Run a numeric investigation to view the validated graph.');text('system-description','No validated system yet.')});
$('series').addEventListener('change',plot);
$('loadPreset').addEventListener('click',()=>{fileRevision++;const name=$('preset').value; for(const [id,value] of Object.entries(VARIATIONAL_DEFAULTS))$(id).value=value; if(name==='relativeRotation'){const T=2*Math.PI;writeSpec({nodeFields:['x','y','a','b'],edgeFields:[],nodes:[[1,0,1,0]],edges:[],parameters:{c1:.05,c2:.1,w1:Math.SQRT2,w2:Math.SQRT2+1},nodeRates:{x:'c1*(1-x^2-y^2)*x-w1*y',y:'c1*(1-x^2-y^2)*y+w1*x',a:'c2*(1-a^2-b^2)*a-w2*b',b:'c2*(1-a^2-b^2)*b+w2*a'},edgeRates:{},fluxes:{}});$('period').value=String(T);$('variationalSteps').value='400';$('rotations').value='0,1,'+String(-T*Math.SQRT2)+'\n2,3,'+String(-T*Math.SQRT2);$('neutralVectors').value='0,1,0,0\n0,0,0,1';}else if(name==='spatialRing'){const n=8;writeSpec({nodeFields:['u'],edgeFields:[],nodes:Array.from({length:n},(_,i)=>[i===0?1:0]),edges:periodicRingEdges(n,n*n),parameters:{d:0.1},nodeRates:{u:'0'},edgeRates:{},fluxes:{u:'d*w*(a_u-b_u)'}});$('observableDefinitions').value=JSON.stringify([{name:'Total node sum',node:'u',edge:'0',rateNode:'0',rateEdge:'0'}],null,2);}else if(name==='rotation'){writeSpec({nodeFields:['x','v'],edgeFields:[],nodes:[[1,0]],edges:[],parameters:{k:1},nodeRates:{x:'v',v:'-k*x'},fluxes:{x:'0',v:'0'},edgeRates:{}});$('period').value='6.283185307179586';$('periodSteps').value='200';$('contMin').value='0.2';$('contMax').value='2'}else if(name==='pitchfork'){writeSpec({nodeFields:['x'],edgeFields:[],nodes:[[0]],edges:[],parameters:{p:0},nodeRates:{x:'p*x-x^3'},fluxes:{x:'0'},edgeRates:{}});$('contMin').value='-1';$('contMax').value='1'}else{writeSpec(exampleSystem(name));$('contMin').value='0.2';$('contMax').value='2'}clearResult('Synthetic example loaded. Choose a calculation.');$('network').replaceChildren();text('graph-caption','Run a numeric investigation to view the validated graph.');text('system-description','No validated system yet.')});
$('exportCSV').addEventListener('click',()=>{if(csvRows)download('omrl-coupled-table.csv',csvRows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')});
$('exportResult').addEventListener('click',()=>{if(output)download('omrl-coupled-result.json',JSON.stringify({format:'omrl-coupled-result',version:1,...output},null,2),'application/json')});
$('exportGraph').addEventListener('click',()=>{if(series)download('omrl-coupled-trajectory.svg',new XMLSerializer().serializeToString($('trajectory')),'image/svg+xml')});
$('saveWork').addEventListener('click',save);$('uploadWork').addEventListener('click',()=>$('workFile').click());
$('workFile').addEventListener('change',async()=>{const token=++fileRevision,file=$('workFile').files[0];$('workFile').value='';if(!file)return;try{if(file.size>5000000)throw Error('File exceeds 5 MB');await restore(await file.text(),token)}catch(e){if(token===fileRevision)text('fileStatus','File not restored: '+e.message)}});
$('restorePending').addEventListener('click',()=>{const token=++fileRevision;try{const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No file waiting');restore(raw,token)}catch(e){text('fileStatus',e.message)}});
$('cancelPending').addEventListener('click',()=>{fileRevision++;$('pending').hidden=true;try{sessionStorage.removeItem('omrl-pending-upload')}catch{}});
writeSpec(exampleSystem('diffusion'));try{$('pending').hidden=new URLSearchParams(location.search).get('restore')!=='1'||!sessionStorage.getItem('omrl-pending-upload')}catch{}
