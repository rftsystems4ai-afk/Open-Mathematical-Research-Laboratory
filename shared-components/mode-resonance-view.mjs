import * as modeEngine from '../mathematical-engine/models/mode-resonance.mjs?v=92';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=92';

const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const fields=['matrix','parameters','period','background','comparisonBackground','modeMin','modeMax','modeCount','steps','tolerance','unitMargin'];
const controls=['modeMin','modeMax','modeCount','steps','tolerance','unitMargin'];
const set=(id,value)=>{$(id).textContent=String(value)};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const fmt=v=>typeof v==='number'?(Number.isFinite(v)?String(Number(v.toPrecision(10))):'—'):v==null?'—':String(v);
const presets={
 constant:{spec:{matrix:[['k-1','0'],['0','-1']],parameters:{},period:1},note:'Independent constant rates. For k below one the first rate is negative; above one it is positive. This is an analytic transition example.'},
 damped:{spec:{matrix:[['0','1'],['-(1+k^2)','-d']],parameters:{d:.3},period:1},note:'A constant damped oscillator provides a synthetic check of decaying complex or real multipliers.'},
 background:{spec:{matrix:[['0','1'],['-(k^2+b)','0']],parameters:{},background:{names:['b'],rows:[[0,.5],[.25,1],[.5,.5],[.75,0],[1,.5]]},period:1},note:'A synthetic closed sampled background modulates the coefficient. Its interpolated path is prescribed rather than derived.'},
 neutral:{spec:{matrix:[['0','-k'],['k','0']],parameters:{},period:1},note:'A real rotation has exact unit-modulus multipliers. Near-unit numerical results should not be treated as reliable contraction or growth.'},
 nonperiodic:{spec:{matrix:[['t','0'],['0','-1']],parameters:{},period:1},note:'The first coefficient differs after the proposed period. The periodic multiplier interpretation should be withheld.'}
};
let activeWorker=null,current=null,revision=0,fileRevision=0;
function number(value,label){
 const s=String(value).trim(),v=Number(s);
 if(!representable(s)||!Number.isFinite(v))throw Error(label+' requires a representable finite decimal.');
 return v;
}
function lines(s){return s.split(/\r?\n/).filter(x=>x.trim())}
const nameRE=/^[A-Za-z][A-Za-z0-9_]*$/;
function parseSpec(){
 const matrix=lines($('matrix').value).map(r=>r.split(',').map(x=>x.trim()));
 const parameters=Object.create(null);
 for(const line of lines($('parameters').value)){
  const i=line.indexOf('='),name=line.slice(0,i).trim();if(i<1||!nameRE.test(name)||Object.hasOwn(parameters,name))throw Error('Malformed or duplicate parameter name.');
  parameters[name]=number(line.slice(i+1),'Parameter '+name);
 }
 const spec={matrix,parameters,period:number($('period').value,'Period')};
 for(const id of ['background','comparisonBackground']){
  const rows=lines($(id).value);
  if(!rows.length)continue;
  const header=rows.shift().replace(/^\uFEFF/,'').split(',').map(x=>x.trim());
  if(header[0]!=='t'||header.length<2||header.slice(1).some(x=>!nameRE.test(x))||new Set(header).size!==header.length)throw Error('Background header must be t followed by distinct variable names.');
  spec[id]={names:header.slice(1),rows:rows.map((r,i)=>{const cells=r.split(',');if(cells.length!==header.length)throw Error('Background row '+(i+1)+': incorrect number of columns.');return cells.map(x=>number(x,'Background row '+(i+1)))})};
 }
 return spec;
}
function controlValues(){return Object.fromEntries(controls.map(k=>[k,$(k).value]))}
function validateControls(o){
 if(!obj(o)||Object.keys(o).length!==controls.length||controls.some(k=>!Object.hasOwn(o,k)||typeof o[k]!=='string'||o[k].length>80))throw Error('Invalid mode scan controls.');
 const {modeMin,modeMax,modeCount,steps,tolerance,unitMargin}=Object.fromEntries(controls.map(k=>[k,number(o[k],k)]));
 if(!Number.isSafeInteger(modeCount)||modeCount<1||modeCount>128)throw Error('Use 1–128 modes.');
 if(!Number.isSafeInteger(steps)||steps<4||steps>1000)throw Error('Use 4–1000 coarse steps.');
 if(modeCount>1&&!(modeMax>modeMin))throw Error('Last mode must exceed first for a multi-mode scan.');
 if(tolerance<1e-12||tolerance>1e-2||unitMargin<1e-8||unitMargin>0.1)throw Error('Tolerance 1e-12–1e-2; unit margin 1e-8–0.1.');
 const modes=Array.from({length:modeCount},(_,i)=>i===0?modeMin:i===modeCount-1?modeMax:modeMin+(modeMax-modeMin)*i/(modeCount-1));
 if(modes.some((x,i)=>!Number.isFinite(x)||(i>0&&!(x>modes[i-1]))))throw Error('Mode spacing is unresolved; use a narrower numeric range or fewer modes.');
 return {modes,steps,tolerance,unitMargin};
}
function validateSpec(spec,settings){
 if(!obj(spec)||Object.keys(spec).some(k=>!['matrix','parameters','period','background','comparisonBackground'].includes(k))||!Array.isArray(spec.matrix)||!spec.matrix.length||spec.matrix.length>8||
   spec.matrix.some(r=>!Array.isArray(r)||r.length!==spec.matrix.length||r.some(v=>typeof v!=='string'||!v.trim()||v.length>512))||!obj(spec.parameters)||
   Object.entries(spec.parameters).some(([k,v])=>!nameRE.test(k)||typeof v!=='number'||!Number.isFinite(v))||typeof spec.period!=='number'||!(spec.period>0)||!Number.isFinite(spec.period))throw Error('Invalid square matrix, parameters or period.');
 if(spec.background!==undefined&&(!obj(spec.background)||Object.keys(spec.background).some(k=>!['names','rows'].includes(k))||
   !Array.isArray(spec.background.names)||!Array.isArray(spec.background.rows)||spec.background.names.some(x=>typeof x!=='string'||!nameRE.test(x))||
   spec.background.rows.some(r=>!Array.isArray(r)||r.length!==spec.background.names.length+1||r.some(v=>typeof v!=='number'||!Number.isFinite(v)))))throw Error('Invalid sampled background.');
 return spec.comparisonBackground?modeEngine.validateBackgroundComparison(spec,settings).spec:modeEngine.validateModeScan(spec,settings).spec;
}
function inputs(){
 const options=controlValues(),settings=validateControls(options);
 return {spec:validateSpec(parseSpec(),settings),controls:options,settings};
}
function printSpec(spec){
 $('matrix').value=spec.matrix.map(r=>r.join(',')).join('\n');
 $('parameters').value=Object.entries(spec.parameters).map(([k,v])=>k+'='+v).join('\n');
 $('period').value=String(spec.period);
 for(const id of ['background','comparisonBackground'])$(id).value=spec[id]?['t,'+spec[id].names.join(','),...spec[id].rows.map(r=>r.join(','))].join('\n'):'';
}
function writeInputs(spec,options){printSpec(spec);for(const id of controls)$(id).value=options[id]}
function busy(b){$('cancelRun').disabled=!b;$('run').disabled=b}
function clear(message='Inputs changed. Compute a new scan.'){
 if(activeWorker){activeWorker.terminate();activeWorker=null}revision++;current=null;busy(false);
 $('results').hidden=true;$('matrixDetail').hidden=true;
 for(const id of ['summary','legend','modeDetail','coefficientDetail','backgroundComparisonDetail','participationDetail','matrixStatus','status','error','portableStatus'])set(id,'');
 for(const id of ['plot','modeRows','inspectMode','matrixHead','matrixRows'])$(id).replaceChildren();
 set('status',message);
}
function demo(){
 clear('Synthetic example loaded. Compute to inspect sampled modes.');
 const chosen=presets[$('preset').value]??presets.constant;
 writeInputs(chosen.spec,{modeMin:'0',modeMax:'2',modeCount:'9',steps:'100',tolerance:'0.00001',unitMargin:'0.0001'});
 set('presetNote',chosen.note);
}
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e}
function row(values,header=false){const tr=el('tr');values.forEach((v,i)=>{const c=el(header||i===0?'th':'td',fmt(v));if(header)c.setAttribute('scope','col');else if(i===0)c.setAttribute('scope','row');tr.append(c)});return tr}
function svg(tag,attrs={},s){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(s!==undefined)e.textContent=s;return e}
function spectrum(r){
 const s=r.spectrum;const a=Array.isArray(s)?s:s?.eigenvalues??s?.multipliers??r.multipliers;
 return Array.isArray(a)?a:null;
}
function spectralText(r){
 const a=spectrum(r);return a?a.map(v=>Array.isArray(v)?'('+v.map(fmt).join(', ')+')':obj(v)?'('+fmt(v.real??v.re)+', '+fmt(v.imag??v.im)+')':fmt(v)).join('; '):'—';
}
function classification(r){return typeof r.classification==='string'?r.classification:r.classification?.status??'—'}
function periodicity(r){return r.periodicity?String(r.periodicity.status??'unknown')+(Number.isFinite(r.periodicity.maxMismatch)?' (max mismatch '+fmt(r.periodicity.maxMismatch)+')':''):'—'}
function chart(results){
 const plot=$('plot');plot.replaceChildren(svg('title',{},'Sampled spectral growth per unit time; gaps denote unresolved modes'));
 const valid=results.filter(r=>r.status==='resolved'&&Number.isFinite(r.growth));
 if(!valid.length){plot.append(svg('text',{x:380,y:180,'text-anchor':'middle',fill:'#334155','font-size':14},'No resolved spectral growth values'));set('legend','Every sampled mode remains in the table; no unavailable estimate is plotted as zero.');return}
 const xs=results.map(r=>r.mode);let lo=Math.min(...xs),hi=Math.max(...xs);
 if(lo===hi){const pad=Math.max(Math.abs(lo)*.05,1);lo-=pad;hi+=pad}
 let low=Math.min(0,...valid.map(r=>r.growth)),high=Math.max(0,...valid.map(r=>r.growth));
 if(low===high){low=-1;high=1}
 const x=v=>90+610*(v-lo)/(hi-lo),y=v=>325-275*(v-low)/(high-low);
 if(![lo,hi,low,high,hi-lo,high-low].every(Number.isFinite)){plot.append(svg('text',{x:380,y:180,'text-anchor':'middle',fill:'#334155'},'Plot scale unresolved. Use numerical table.'));return}
 for(let i=0;i<5;i++){
  const f=i/4,xx=90+610*f,yy=325-275*f;
  plot.append(svg('line',{x1:xx,x2:xx,y1:50,y2:325,stroke:'#dce4eb'}),svg('line',{x1:90,x2:700,y1:yy,y2:yy,stroke:'#dce4eb'}),
   svg('text',{x:xx,y:350,'text-anchor':'middle','font-size':11,fill:'#334155'},fmt(lo+(hi-lo)*f)),
   svg('text',{x:84,y:yy+4,'text-anchor':'end','font-size':11,fill:'#334155'},fmt(low+(high-low)*f)));
 }
 plot.append(svg('line',{x1:90,x2:700,y1:y(0),y2:y(0),stroke:'#64748b','stroke-dasharray':'5 4'}),svg('text',{x:395,y:378,'text-anchor':'middle','font-size':14,fill:'#334155'},'Mode k'),svg('text',{x:90,y:28,'font-size':14,fill:'#334155'},'Estimated spectral growth / time'));
 let segment=[];const flush=()=>{if(segment.length>1)plot.append(svg('polyline',{points:segment.join(' '),stroke:'#164c83','stroke-width':2,fill:'none'}));segment=[]};
 for(const r of results){
  if(r.status!=='resolved'||!Number.isFinite(r.growth)){flush();continue}
  const a=x(r.mode),b=y(r.growth);if(!Number.isFinite(a)||!Number.isFinite(b)){flush();continue}
  segment.push(a+','+b);const mark=svg('circle',{cx:a,cy:b,r:5,fill:'#164c83'});mark.append(svg('title',{},'k='+r.mode+', growth='+r.growth));plot.append(mark);
 }
 flush();set('legend','● Resolved sampled mode · dashed line: zero growth. Gaps indicate withheld or unresolved estimates. Connecting segments are a visual guide, not evidence between samples.');
}
function selected(){
 if(!current)return;const r=current.results[Number($('inspectMode').value)];if(!r)return;
 set('modeDetail','k = '+fmt(r.mode)+' · '+r.status+' · '+classification(r)+'. '+(r.reason??'')+' '+(r.periodicity?.reason??'')+' Eigenvalues are shown as (real, imaginary) pairs when available. '+(Number.isFinite(r.maxColumnAmplification)?'Largest coordinate-direction amplification: '+fmt(r.maxColumnAmplification)+'. ':'')+' Matrix steps: '+fmt(r.coarseSteps)+' coarse / '+fmt(r.fineSteps)+' refined.');
 const c=r.coefficientResolution;
 set('coefficientDetail',c?'Coefficient-range resolution: '+c.status+'. Refined maximum unseen-row contribution '+fmt(c.fine?.maxUnseenContribution)+'; accumulated unseen contribution '+fmt(c.fine?.sumUnseenContribution)+' (legacy box screen '+fmt(c.fine?.legacySumUnseenContribution)+'). Outward affine-path checks '+fmt(c.fine?.precisionRangeChecks)+', adaptive subdivisions '+fmt(c.fine?.precisionSubdivisions)+', legacy fallbacks '+fmt(c.fine?.precisionRangeFallbacks)+'. '+c.backgroundScope+' This is a screening estimate, not a certified integration error bound.':'Coefficient-range diagnostics unavailable.');
 const bc=r.backgroundComparison,meta=current.backgroundComparison;
 set('backgroundComparisonDetail',bc?'Background comparison: '+bc.status+'. Table rows '+meta.originalRows+' / '+meta.comparisonRows+'; exact common knots '+meta.exactMatchingKnots+'; shared-knot relative mismatch '+fmt(meta.sharedKnotRelativeMismatch)+'. Between-table relative map difference '+fmt(bc.betweenTableRelativeMatrixDifference)+'; individual RK refinements '+fmt(bc.originalStepRefinement)+' / '+fmt(bc.comparisonStepRefinement)+'. Growth estimates before joint screen '+fmt(bc.originalGrowth)+' / '+fmt(bc.comparisonGrowth)+'. '+bc.reason:'No second background table supplied; interpolation error relative to a generating trajectory is not estimated.');
 const leading=r.leadingModes??[];
 if(leading.length){set('participationDetail','Resolved simple leading right-eigenvector coordinate weights (squared normalized magnitudes, basis/unit dependent, not energy): '+leading.map(v=>'multiplier ('+v.eigenvalue.map(fmt).join(', ')+'), ['+v.squaredMagnitudes.map((w,i)=>'coordinate '+i+': '+fmt(w)).join('; ')+']').join(' · ')+'.')}
 else set('participationDetail','Leading simple eigenvector weights withheld or unavailable. Repeated or ill-conditioned modes are not assigned invented coordinate weights.');
 const m=r.fineMatrix??r.refinedMatrix;
 $('matrixDetail').hidden=!Array.isArray(m)||!m.length;
 $('matrixHead').replaceChildren();$('matrixRows').replaceChildren();
 if(Array.isArray(m)&&m.length){
  set('matrixStatus','Computed refined matrix, even if interpretation is withheld. Numerical entries are rounded in this table; complete JSON retains stored values.');
  $('matrixHead').append(row(['Row',...m[0].map((_,i)=>i+1)],true));$('matrixRows').replaceChildren(...m.map((v,i)=>row([i+1,...v])));
 }
}
function render(output){
 if(!obj(output)||!Array.isArray(output.results)||!output.results.length)throw Error('No mode results returned.');
 current=output;const r=output.results,counts={};r.forEach(x=>counts[x.status]=(counts[x.status]??0)+1);
 set('summary',r.length+' sampled modes'+(output.backgroundComparison?' (two-table comparison)':'')+' · '+Object.entries(counts).map(([k,v])=>v+' '+k).join(' · ')+'. These are numerical diagnostics; no unsampled mode is classified.');
 $('modeRows').replaceChildren(...r.map(x=>row([x.mode,x.status+' / '+classification(x),x.spectralRadius,x.growth,x.maxColumnAmplification,spectralText(x),x.relativeRefinementDifference,periodicity(x),x.reason??''])));
 $('inspectMode').replaceChildren();r.forEach((x,i)=>{const o=el('option','k = '+fmt(x.mode)+' · '+x.status);o.value=String(i);$('inspectMode').append(o)});$('inspectMode').value='0';
 chart(r);$('results').hidden=false;selected();
}
function run(){
 clear('Validating scan inputs…');
 try{
  const {spec,settings}=inputs(),token=revision;
  activeWorker=new Worker(new URL('./mode-resonance-worker.mjs?v=92',import.meta.url),{type:'module'});busy(true);set('status','Computing locally. Cancel at any time without losing settings.');
  activeWorker.onmessage=e=>{if(token!==revision)return;activeWorker?.terminate();activeWorker=null;busy(false);
   if(!e.data.ok){set('error',e.data.error);set('status','Calculation withheld.');return}
   try{render(e.data.output);set('status','Scan complete. Inspect the per-mode numerical limitations.')}catch(err){clear('Could not display scan.');set('error',err.message)}
  };
  activeWorker.onerror=e=>{if(token!==revision)return;clear('Calculation worker stopped.');set('error',e.message||'Module unavailable')};
  activeWorker.postMessage({spec,settings});
 }catch(e){clear('Input rejected.');set('error',e.message)}
}
function csvCell(v){if(v==null)return '';if(typeof v==='number')return Number.isFinite(v)?String(v):'';let s=String(v);if(/^\s*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
function csv(rows){return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'}
function download(name,body,type){const url=URL.createObjectURL(new Blob([body],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
function exportResult(){if(current)download('omrl-mode-resonance-results-'+stamp()+'.json',JSON.stringify({format:'omrl-mode-resonance-result',version:1,...current},null,2),'application/json')}
function exportCSV(){
 if(!current)return;const rows=[['mode','status','classification','spectral_radius','growth_per_time','max_coordinate_direction_amplification','terminal_eigenvalues_real_imaginary','relative_refinement_difference','periodicity_status','max_periodicity_mismatch','reason'],...current.results.map(r=>[r.mode,r.status,classification(r),r.spectralRadius,r.growth,r.maxColumnAmplification,spectralText(r),r.relativeRefinementDifference,r.periodicity?.status,r.periodicity?.maxMismatch,r.reason])];
 download('omrl-mode-resonance-scan-'+stamp()+'.csv',csv(rows),'text/csv;charset=utf-8')
}
async function saveWork(){
 const start=revision;try{
  const {spec,controls:options}=inputs(),raw=await seal({format:'omrl-experiment',version:1,module:'mode-resonance.html',state:{schema:1,spec,controls:options}});
  if(start===revision)download('omrl-mode-resonance-settings-'+stamp()+'.json',raw,'application/json');
 }catch(e){if(start===revision)set('portableStatus',e.message)}
}
function cancelPending(){fileRevision++;$('pending').hidden=true;try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname+location.hash)}catch{}}
async function restore(file,home=false){
 if(!file)return;const pick=++fileRevision,start=revision,active=()=>pick===fileRevision&&start===revision;
 try{
  if(file.size>2000000)throw Error('Select a mode resonance settings file up to 2 MB.');
  const {work,integrity}=await unseal(await file.text());if(!active())return;
  if(integrity!=='checksum-matched'||work.kind!=='experiment'||work.payload.module!=='mode-resonance.html')throw Error('Choose a checksummed Mode Resonance settings file.');
  const s=work.payload.state;if(!obj(s)||s.schema!==1||!obj(s.spec)||!obj(s.controls)||Object.keys(s).length!==3)throw Error('Unsupported mode resonance settings schema.');
  const settings=validateControls(s.controls);validateSpec(s.spec,settings);if(!active())return;
  clear();writeInputs(s.spec,s.controls);set('presetNote','Restored settings. Worked example interpretation does not apply.');set('status','Settings restored. Run a fresh scan.');set('portableStatus','Checksum matched; settings validated. No old numerical output was restored.');
  if(home)cancelPending();
 }catch(e){if(active())set('portableStatus',e.message+' Existing work unchanged.')}
}
for(const id of fields)$(id).oninput=()=>{clear();set('presetNote','Custom inputs. Worked example interpretation does not apply.')};
$('loadPreset').onclick=demo;$('run').onclick=run;$('cancelRun').onclick=()=>clear('Calculation cancelled. Settings retained.');
$('inspectMode').onchange=selected;$('exportResult').onclick=exportResult;$('exportCSV').onclick=exportCSV;$('saveWork').onclick=saveWork;
$('portableUpload').onclick=()=>$('portableLoad').click();$('portableLoad').onchange=()=>{const f=$('portableLoad').files[0];$('portableLoad').value='';return restore(f)};
demo();
if(new URLSearchParams(location.search).get('restore')==='1'){try{const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No work file ready.');$('pending').hidden=false;$('restorePending').onclick=()=>restore(new File([raw],'work.json'),true);$('cancelPending').onclick=cancelPending}catch(e){set('portableStatus',e.message)}}
