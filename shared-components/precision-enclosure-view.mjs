import {precisionEnclosure} from '../mathematical-engine/parser/precision-enclosure.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=92';
const $=id=>document.getElementById(id),set=(id,v)=>{$(id).textContent=String(v)};
const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/,identifier=/^[A-Za-z][A-Za-z0-9_]*$/;
const kinds=['point','partials','box','line'],bits=[96,192,320,512];
const examples={
 cancellation:{expression:'exp(x)-1',kind:'point',bits:320,bindings:{x:'1e-30'}},
 derivative:{expression:'exp(x)-1-y',kind:'partials',bits:320,bindings:{x:'1e-20',y:'1e-20'}},
 box:{expression:'exp(x)/(1+x^2)',kind:'box',bits:192,bindings:{x:['-1','1']}},
 line:{expression:'exp(x-y)-1',kind:'line',bits:192,bindings:{x:['0','5'],y:['0','5']}},
 pole:{expression:'1/(exp(x)-1)',kind:'box',bits:192,bindings:{x:['-1','1']}},
 unsupported:{expression:'sin(x)',kind:'point',bits:192,bindings:{x:'1'}}
};
let revision=0,pick=0,current=null;
function kindHelp(){const k=$('kind').value;set('bindingHelp',k==='point'||k==='partials'?'Enter name,value per line, for example x,1e-30.':'Enter name,start,end per line, for example x,0,2. '+(k==='box'?'Lower endpoint must not exceed upper endpoint.':'Endpoints may move in either direction; all bindings share the same interpolation parameter.'))}
function clear(){revision++;current=null;$('results').hidden=true;$('rows').replaceChildren();set('error','');set('status','');set('portableStatus','');kindHelp()}
function validate(spec){
 if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).length!==4||!['expression','kind','bits','bindings'].every(k=>Object.hasOwn(spec,k))||typeof spec.expression!=='string'||!spec.expression.trim()||spec.expression.length>512||!kinds.includes(spec.kind)||!bits.includes(spec.bits)||!spec.bindings||typeof spec.bindings!=='object'||Array.isArray(spec.bindings))throw Error('Invalid precision settings.');
 const pair=spec.kind==='box'||spec.kind==='line';const b=Object.create(null);
 for(const [k,v] of Object.entries(spec.bindings)){
  if(!identifier.test(k))throw Error('Invalid binding name.');
  const a=pair?v:[v];if(!Array.isArray(a)||a.length!==(pair?2:1)||Array.from(a).some(x=>typeof x!=='string'||x.length>512||!decimal.test(x)))throw Error('Each binding requires exact decimal strings.');
  b[k]=pair?[...a]:a[0];
 }
 if(Object.entries(b).map(([k,v])=>[k,...(pair?v:[v])].join(',')).join('\n').length>16000)throw Error('Binding input exceeds size limit.');
 return {...spec,bindings:b};
}
function input(){
 const kind=$('kind').value,pair=kind==='box'||kind==='line',b=Object.create(null);
 for(const line of $('bindings').value.split(/\r?\n/).filter(v=>v.trim())){
  const [k,...v]=line.split(',').map(x=>x.trim());
  if(!k||Object.hasOwn(b,k)||v.length!==(pair?2:1))throw Error('Malformed or duplicate binding.');
  b[k]=pair?v:v[0];
 }
 return validate({expression:$('expression').value.trim(),kind,bits:Number($('bits').value),bindings:b});
}
function write(s){$('expression').value=s.expression;$('kind').value=s.kind;$('bits').value=String(s.bits);$('bindings').value=Object.entries(s.bindings).map(([k,v])=>[k,...(Array.isArray(v)?v:[v])].join(',')).join('\n');kindHelp()}
const fmt=x=>x==null?'Withheld':String(x);
function render(spec,out){
 current={spec,result:out};$('rows').replaceChildren();$('results').hidden=false;
 if(!out.ok){set('resultSummary','Enclosure withheld: '+out.reason);set('status','No mathematical bound asserted.');return}
 const r=out.result,entries=out.kind==='partials'?[['Value',r.value],...Object.entries(r.partials).map(([k,v])=>['Partial '+k,v])]:out.kind==='line'?[['Range along line',r],['Second derivative along line',r.secondDerivative],['Absolute linear deviation bound',r.linearDeviation]]:[['Value or range',r]];
 for(const [name,a] of entries){
  const tr=document.createElement('tr');
  for(const [j,v] of [name,a.lowerNumerator+'/'+a.denominator,a.upperNumerator+'/'+a.denominator,fmt(a.lower),fmt(a.upper),fmt(a.rounded),a.sign].entries()){
   const cell=document.createElement(j===0?'th':'td');if(j===0)cell.setAttribute('scope','row');cell.textContent=v;tr.append(cell)
  }$('rows').append(tr)
 }
 set('resultSummary','Closed outward enclosure calculated at '+out.bits+' fractional bits. A withheld rounded value does not invalidate the exact interval.');set('status','Calculation complete.');
}
function run(){clear();try{const s=input();render(s,precisionEnclosure(s))}catch(e){set('error',e.message);set('status','Input rejected.')}}
function loadExample(){clear();write(examples[$('example').value]??examples.cancellation);set('status','Synthetic example loaded. Compute to inspect the enclosure.')}
function download(name,data){const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('export').onclick=()=>{if(current)download('omrl-precision-result.json',JSON.stringify({format:'omrl-precision-result',version:1,...current},null,2))};
$('save').onclick=async()=>{const token=revision;try{const spec=input(),raw=await seal({format:'omrl-experiment',version:1,module:'precision-enclosure.html',state:{schema:1,spec}});if(token===revision)download('omrl-precision-settings.json',raw)}catch(e){if(token===revision)set('portableStatus',e.message)}};
function cancelPending(){pick++;$('pending').hidden=true;try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname+location.hash)}catch{}}
async function restore(file,home=false){
 if(!file)return;const id=++pick,token=revision,active=()=>id===pick&&token===revision;
 try{if(file.size>100000)throw Error('Select a precision work file up to 100 KB.');
  const {work,integrity}=await unseal(await file.text());if(!active())return;
  if(integrity!=='checksum-matched'||work.kind!=='experiment'||work.payload.module!=='precision-enclosure.html'||work.payload.state.schema!==1||Object.keys(work.payload.state).length!==2)throw Error('Choose a checksummed precision settings file.');
  const s=validate(work.payload.state.spec);if(!active())return;clear();write(s);set('portableStatus','Checksum matched. Settings restored; run a fresh calculation.');if(home)cancelPending();
 }catch(e){if(active())set('portableStatus',e.message+' Existing work unchanged.')}
}
$('restore').onclick=()=>$('file').click();$('file').onchange=()=>{const f=$('file').files[0];$('file').value='';return restore(f)};
$('run').onclick=run;$('loadExample').onclick=loadExample;
for(const id of ['expression','kind','bits','bindings'])$(id).oninput=clear;
loadExample();
if(new URLSearchParams(location.search).get('restore')==='1'){try{const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)throw Error('No work file ready.');$('pending').hidden=false;$('restorePending').onclick=()=>restore(new File([raw],'work.json'),true);$('cancelPending').onclick=cancelPending}catch(e){set('portableStatus',e.message)}}
