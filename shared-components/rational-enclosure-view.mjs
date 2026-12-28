import {encloseRationalBox} from '../mathematical-engine/models/rational-enclosure.mjs?v=92';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=92';

const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
const set=(id,text)=>{$(id).textContent=String(text)};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const identifier=/^[A-Za-z][A-Za-z0-9_]*$/;
const examples={
 cancellation:{expression:'x+1e16-1e16',bindings:{x:['0.10000000000000001','0.10000000000000002']},note:'Exact decimal cancellation keeps both input endpoints distinct, even though ordinary rounded arithmetic can lose small differences.'},
 dependency:{expression:'x-x',bindings:{x:['1','2']},note:'The expression is identically zero by ordinary algebra, but interval arithmetic treats occurrences separately and returns a wider containing interval. A wider enclosure does not establish sign changes.'},
 pole:{expression:'1/x',bindings:{x:['-1','1']},note:'The denominator can be zero. No finite whole-box rational enclosure is certified by the procedure.'},
 positive:{expression:'1/(x^2+1)',bindings:{x:['-1','1']},note:'The denominator stays positive, so the exact interval proves strict positivity over this box.'},
 negative:{expression:'-abs(x)-1',bindings:{x:['-2','3']},note:'The interval proves strict negativity; the exact upper bound is below zero.'},
 zero:{expression:'0*x',bindings:{x:['-2','3']},note:'The exact enclosure collapses to zero, proving every value is zero on the stated box.'},
 fraction:{expression:'0.1+0.2',bindings:{},note:'The rational result is exactly 3/10. Its two outward binary64 bounds need not coincide.'},
 unsupported:{expression:'sin(x)',bindings:{x:['-1','1']},note:'This method does not prove bounds for transcendental functions, so the result is withheld rather than approximated.'}
};
const conclusions={
 'strictly-positive':'Strictly positive: all expression values on the stated box are greater than zero.',
 'strictly-negative':'Strictly negative: all expression values on the stated box are less than zero.',
 zero:'Exactly zero: all expression values on the stated box equal zero.',
 nonnegative:'Nonnegative: no expression value is below zero. This enclosure does not establish that zero is attained.',
 nonpositive:'Nonpositive: no expression value is above zero. This enclosure does not establish that zero is attained.',
 undetermined:'Sign undetermined: the enclosure spans both sides of zero. Neither a sign change nor the existence of a zero is established.'
};
let current=null,revision=0,fileRevision=0;
function validateSpec(spec){
 if(!obj(spec)||Object.keys(spec).some(k=>!['expression','bindings'].includes(k))||typeof spec.expression!=='string'||!spec.expression.trim()||spec.expression.length>512||!obj(spec.bindings))throw Error('Enter an expression of 1–512 characters and closed intervals for its variables.');
 const bindings=Object.create(null);
 for(const [name,pair] of Object.entries(spec.bindings)){
  if(!identifier.test(name)||!Array.isArray(pair)||pair.length!==2||pair.some(s=>typeof s!=='string'||s.length>512||!decimal.test(s)))throw Error('Each named interval needs two exact decimal strings.');
  bindings[name]=[...pair];
 }
 if(bindingText(bindings).length>16000)throw Error('Box input exceeds 16,000 characters.');
 return {expression:spec.expression,bindings};
}
function parseBindings(raw){
 if(typeof raw!=='string'||raw.length>16000)throw Error('Box input exceeds 16,000 characters.');
 const bindings=Object.create(null);
 for(const [i,line] of raw.split(/\r?\n/).entries()){
  if(!line.trim())continue;
  const [name,lower,upper,...extra]=line.split(',').map(s=>s.trim());
  if(extra.length||!identifier.test(name)||typeof lower!=='string'||typeof upper!=='string'||!decimal.test(lower)||!decimal.test(upper))
   throw Error('Interval line '+(i+1)+': expected variable, exact decimal lower, exact decimal upper.');
  if(Object.hasOwn(bindings,name))throw Error('Duplicate variable on interval line '+(i+1)+'.');
  bindings[name]=[lower,upper];
 }
 return bindings;
}
function bindingText(bindings){return Object.entries(bindings).map(([name,[lo,hi]])=>[name,lo,hi].join(',')).join('\n')}
function writeInputs(spec){$('expression').value=spec.expression;$('bindings').value=bindingText(spec.bindings)}
function readInputs(){return validateSpec({expression:$('expression').value.trim(),bindings:parseBindings($('bindings').value)})}
function clear(message='Inputs changed. Compute a new enclosure.'){
 current=null;revision++;$('results').hidden=true;$('success').hidden=true;$('withheld').hidden=true;
 for(const id of ['status','error','portableStatus','resultStatus','reason','exactLower','exactUpper','sign','numericLower','numericUpper','legend','boxNote'])set(id,'');
 $('box').replaceChildren();$('plot').replaceChildren();set('status',message);
}
function loadExample(){
 clear('Worked example loaded. Compute to inspect its enclosure.');
 const sample=examples[$('example').value]??examples.cancellation;writeInputs(sample);set('exampleNote',sample.note);
}
function svg(tag,attrs={},text){
 const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=String(text);return e;
}
function chart(r){
 const plot=$('plot');plot.replaceChildren(svg('title',{},'Exact sign classification shown schematically, not to scale.'));const zero=380;
 plot.append(svg('line',{x1:64,x2:696,y1:147,y2:147,stroke:'#64748b','stroke-width':1.7}),
  svg('line',{x1:zero,x2:zero,y1:43,y2:177,stroke:'#334155','stroke-dasharray':'5 3','stroke-width':2}),
  svg('text',{x:zero,y:197,'text-anchor':'middle',fill:'#334155','font-size':14},'0'),
  svg('text',{x:190,y:197,'text-anchor':'middle',fill:'#334155','font-size':14},'Negative'),
  svg('text',{x:570,y:197,'text-anchor':'middle',fill:'#334155','font-size':14},'Positive'));
 const bounds={
  'strictly-positive':[448,665],'strictly-negative':[95,312],zero:[zero,zero],nonnegative:[zero,665],nonpositive:[95,zero],undetermined:[95,665]
 };
 let [lo,hi]=bounds[r.sign];
 if(r.exactLower===r.exactUpper){lo=hi=(lo+hi)/2}
 if(lo===hi){
  plot.append(svg('circle',{cx:lo,cy:95,r:8,fill:'#164c83'}),svg('text',{x:lo,y:74,'text-anchor':'middle','font-size':14,fill:'#164c83'},'L = U'));
 }else{
  plot.append(svg('line',{x1:lo,x2:hi,y1:95,y2:95,stroke:'#164c83','stroke-width':8}),
   svg('circle',{cx:lo,cy:95,r:8,fill:'#164c83'}),svg('circle',{cx:hi,cy:95,r:8,fill:'#164c83'}),
   svg('text',{x:lo,y:74,'text-anchor':'middle',fill:'#164c83','font-size':14},'L'),svg('text',{x:hi,y:74,'text-anchor':'middle',fill:'#164c83','font-size':14},'U'));
 }
 plot.append(svg('text',{x:380,y:24,'text-anchor':'middle',fill:'#334155','font-size':15},'Containing interval relative to zero (schematic)'));
 set('legend','L and U denote the inclusive exact lower and upper enclosure bounds above. Closed markers describe the enclosure, not necessarily attained function extrema. Diagram not to scale.');
}
function boxRow(name,[lo,hi]){
 const row=document.createElement('tr');for(const [i,v] of [name,lo,hi].entries()){
  const cell=document.createElement(i===0?'th':'td');if(i===0)cell.setAttribute('scope','row');
  cell.textContent=v;row.append(cell)
 }return row;
}
function render(){
 if(!current)return;const r=current.result;
 $('results').hidden=false;$('success').hidden=!r.ok;$('withheld').hidden=r.ok;
 if(!r.ok){set('resultStatus','No enclosure established for these inputs.');set('reason',r.reason??'The procedure withheld this enclosure.');return}
 set('resultStatus','Exact rational containment established under the supported expression semantics.');
 set('exactLower',r.exactLower);set('exactUpper',r.exactUpper);set('sign',conclusions[r.sign]);set('numericLower',r.lower);set('numericUpper',r.upper);
 $('box').replaceChildren(...Object.entries(r.box).map(([name,interval])=>boxRow(name,interval)));
 set('boxNote',Object.keys(r.box).length?'Input decimal strings converted exactly to rational numbers.':'Constant expression: no variable intervals required.');
 chart(r);
}
function calculate(spec){
 const validated=validateSpec(spec);return {spec:validated,result:encloseRationalBox(validated)};
}
function run(){
 clear('Computing exact interval…');
 try{current=calculate(readInputs());render();set('status',current.result.ok?'Calculation complete.':'Enclosure withheld; see the stated reason.')}
 catch(e){clear('Inputs not accepted.');set('error',e.message)}
}
function saveFile(name,data){
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function saveWork(){
 if(!current)return;const start=revision;
 try{
  const state={schema:1,spec:current.spec,result:current.result};
  const raw=await seal({format:'omrl-experiment',version:1,module:'rational-enclosure.html',state});
  if(start===revision)saveFile('omrl-rational-enclosure-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json',raw);
 }catch(e){if(start===revision)set('portableStatus',e.message)}
}
function cancelPending(){
 fileRevision++;$('pending').hidden=true;
 try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname+location.hash)}catch{}
}
async function restore(file,home=false){
 if(!file)return;const pick=++fileRevision,start=revision,active=()=>pick===fileRevision&&start===revision;
 try{
  if(file.size>1000000)throw Error('Select a rational enclosure work file up to 1 MB.');
  const {work,integrity}=await unseal(await file.text());if(!active())return;
  if(integrity!=='checksum-matched'||work.kind!=='experiment'||work.payload.module!=='rational-enclosure.html')throw Error('Choose a checksummed Exact Rational Enclosure work file.');
  const state=work.payload.state;if(!obj(state)||state.schema!==1||!obj(state.spec)||!obj(state.result))throw Error('Unsupported enclosure work schema.');
  const next=calculate(state.spec);if(!active())return;
  clear();writeInputs(next.spec);set('exampleNote','Restored investigation; worked example notes do not apply.');
  current=next;render();set('status','Work restored by recalculation.');set('portableStatus','Checksum matched. Stored result was not trusted; the displayed result and any withheld reason were recalculated.');
  if(home)cancelPending();
 }catch(e){if(active())set('portableStatus',e.message+' Existing work unchanged.')}
}
for(const id of ['expression','bindings'])$(id).oninput=()=>{clear();set('exampleNote','Custom inputs. Worked example interpretation does not apply.')};
$('loadExample').onclick=loadExample;$('run').onclick=run;$('portableSave').onclick=saveWork;
$('portableUpload').onclick=()=>$('portableLoad').click();$('portableLoad').onchange=()=>{const file=$('portableLoad').files[0];$('portableLoad').value='';return restore(file)};
loadExample();
if(new URLSearchParams(location.search).get('restore')==='1'){
 try{const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No work file ready.');
  $('pending').hidden=false;$('restorePending').onclick=()=>restore(new File([raw],'work.json'),true);$('cancelPending').onclick=cancelPending;
 }catch(e){set('portableStatus',e.message)}
}
