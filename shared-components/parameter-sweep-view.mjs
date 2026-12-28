import {calculateSweep,validateSweep,sweepNames,sweepCSV,scenarioCSV} from '../mathematical-engine/models/parameter-sweep.mjs?v=87';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {labels} from '../mathematical-engine/parser/coordinates.mjs';
const ns='http://www.w3.org/2000/svg',fmt=v=>v===null||!Number.isFinite(v)?'Unresolved':String(Number(v.toPrecision(10)));
const colors=['#475569','#ae4c22','#5c449b','#087c62','#1765a5'];
export function mountParameterSweep(getSingle){
 const $=id=>document.getElementById(id),panel=$('sweep-panel'),select=$('sweep-selected');
 let source=null,result=null,active=false,dirty=false,selected=10;
 function clear(message='Apply sweep to recalculate.'){
  result=null;dirty=true;for(const id of ['sweep-response','sweep-curves','sweep-legend','sweep-tbody','sweep-selected-details'])$(id).replaceChildren();
  $('sweep-status').textContent=message;select.disabled=true;
  for(const id of ['sweep-export','sweep-export-curve','sweep-export-graph','sweep-export-response'])$(id).disabled=true;
 }
 function showSource(){
  $('sweep-source').textContent=source?'Model f(x) = '+source.expression+' · Baseline: '+Object.entries(source.parameters).map(([k,v])=>k+' = '+v).join(', '):'No parameterised function copied yet.';
 }
 function rangeFor(n){const v=source.parameters[n],span=Math.max(1,Math.abs(v));$('sweep-p-lo').value=v-span;$('sweep-p-hi').value=v+span;$('sweep-spacing').value='linear'}
 function set(s){
  source={expression:s.expression,parameters:{...s.parameters}};showSource();
  const names=sweepNames(source.expression);$('sweep-parameter').replaceChildren();
  for(const n of names){const o=document.createElement('option');o.value=n;o.textContent=n;$('sweep-parameter').append(o)}
  $('sweep-parameter').value=s.parameter;$('sweep-lo').value=s.lo;$('sweep-hi').value=s.hi;$('sweep-probe').value=s.probe;
  $('sweep-p-lo').value=s.pLo;$('sweep-p-hi').value=s.pHi;$('sweep-spacing').value=s.spacing;
  $('sweep-p-intervals').value=s.pIntervals;$('sweep-x-intervals').value=s.xIntervals;selected=s.selected;
 }
 function copy(){
  active=true;try{
   const s=getSingle();if(!s)throw Error('Apply a valid parameterised expression above, such as a*x+b.');
   const names=sweepNames(s.expression),n=names[0],v=s.parameters[n],span=Math.max(1,Math.abs(v));
   set({...s,parameter:n,probe:s.lo+(s.hi-s.lo)/2,pLo:v-span,pHi:v+span,spacing:'linear',pIntervals:20,xIntervals:100,selected:10});calculate();
  }catch(e){clear('No current results.');$('sweep-error').textContent=e.message}
 }
 function state(){
  if(!source)throw Error('Copy a valid parameterised function first.');
  for(const id of ['sweep-lo','sweep-hi','sweep-probe','sweep-p-lo','sweep-p-hi'])if(!representable($(id).value))throw Error('Enter representable finite decimal values.');
  const pIntervals=Number($('sweep-p-intervals').value);if(selected>pIntervals)selected=pIntervals/2;
  return {...source,parameter:$('sweep-parameter').value,lo:Number($('sweep-lo').value),hi:Number($('sweep-hi').value),probe:Number($('sweep-probe').value),pLo:Number($('sweep-p-lo').value),pHi:Number($('sweep-p-hi').value),spacing:$('sweep-spacing').value,pIntervals,xIntervals:Number($('sweep-x-intervals').value),selected};
 }
 function calculate(){
  active=true;clear('Calculating…');$('sweep-error').textContent='';
  try{
   result=calculateSweep(state());dirty=false;select.replaceChildren();
   result.scenarios.forEach((q,i)=>{const o=document.createElement('option');o.value=i;o.textContent=result.state.parameter+' = '+String(q.p);select.append(o)});
   select.value=selected;select.disabled=false;render();
   $('sweep-status').textContent=result.scenarios.length+' scenarios · '+result.xs.length+' common x samples per scenario · '+result.state.spacing+' parameter spacing.';
   for(const id of ['sweep-export','sweep-export-curve','sweep-export-graph','sweep-export-response'])$(id).disabled=false;
  }catch(e){clear('No current results.');$('sweep-error').textContent=e.message}
 }
 function add(svg,tag,attrs={},content){const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(content!==undefined)e.textContent=content;svg.append(e);return e}
 function chart(svg,xs,series,title,desc,markerIndex=null){
  svg.replaceChildren();add(svg,'title',{},title);add(svg,'desc',{},desc);
  const ys=series.flatMap(s=>s.ys.filter(v=>v!==null));
  if(!ys.length){add(svg,'text',{x:320,y:180,'text-anchor':'middle',fill:'#475569'},'No finite samples');return}
  const scale=Math.max(1,...ys.map(Math.abs));let lo=Math.min(...ys)/scale,hi=Math.max(...ys)/scale;
  if(lo===hi){lo=Math.min(lo,0);hi=Math.max(hi,0);if(lo===hi){lo=-.5;hi=.5}}
  const X=i=>62+548*i/(xs.length-1),Y=v=>322-292*((v/scale-lo)/(hi-lo));
  const tickIndices=Array.from({length:5},(_,i)=>Math.round(i*(xs.length-1)/4)),xt=labels(tickIndices.map(i=>xs[i])),yt=labels(Array.from({length:5},(_,i)=>(hi-(hi-lo)*i/4)*scale));
  for(let i=0;i<=4;i++){const x=X(tickIndices[i]),y=30+i*73;add(svg,'line',{x1:x,y1:30,x2:x,y2:322,stroke:'#d4dce5'});add(svg,'line',{x1:62,y1:y,x2:610,y2:y,stroke:'#d4dce5'});add(svg,'text',{x,y:346,'font-size':11,'text-anchor':'middle'},xt[i]);add(svg,'text',{x:58,y:y+3,'font-size':10,'text-anchor':'end'},yt[i])}
  if(lo<=0&&hi>=0)add(svg,'line',{x1:62,y1:Y(0),x2:610,y2:Y(0),stroke:'#8597a7'});
  for(const s of series){let path='',last=null;
   s.ys.forEach((v,i)=>{if(v===null){last=null;return}const y=Y(v);path+=(last===null||!s.safe[i]||Math.abs(y-last)>175?'M':'L')+X(i)+' '+y+' ';last=y});
   const attrs={d:path,fill:'none',stroke:s.color,'stroke-width':s.width||2.1};if(s.dashed)attrs['stroke-dasharray']='6 4';add(svg,'path',attrs);
  }
  if(markerIndex!==null&&series[0].ys[markerIndex]!==null)add(svg,'circle',{cx:X(markerIndex),cy:Y(series[0].ys[markerIndex]),r:5,fill:'white',stroke:'#1765a5','stroke-width':2});
 }
 function render(){
  const {scenarios,baseline,xs,state:s}=result,q=scenarios[selected];
  const fixed='f('+fmt(s.probe)+', '+s.parameter+')';
  chart($('sweep-response'),scenarios.map(q=>q.p),[{ys:scenarios.map(q=>q.probe),safe:scenarios.map(q=>q.probeSafe),color:'#1765a5'}],'Parameter response of '+s.expression,fixed+' against '+s.parameter+' using '+s.spacing+' spacing; marker indicates chosen scenario.',selected);
  const indices=[0,Math.floor(s.pIntervals/2),s.pIntervals].filter(i=>i!==selected),series=[{...baseline,color:colors[0],label:'Baseline '+s.parameter+' = '+fmt(s.parameters[s.parameter]),dashed:true,width:2.4},...indices.map((i,j)=>({...scenarios[i],color:colors[1+j],label:s.parameter+' = '+fmt(scenarios[i].p)})),{...q,color:colors[4],label:'Selected '+s.parameter+' = '+fmt(q.p),width:3}];
  chart($('sweep-curves'),xs,series,'Scenario curves for '+s.expression,series.map(q=>q.label).join('; '));
  const legend=$('sweep-legend');legend.replaceChildren();series.forEach(v=>{const e=document.createElement('span');e.style.borderColor=v.color;e.textContent=v.label;legend.append(e)});
  $('sweep-selected-details').textContent='Selected '+s.parameter+' = '+fmt(q.p)+' · f('+fmt(s.probe)+') = '+fmt(q.probe)+' · RMS difference from baseline = '+fmt(q.rms)+' · finite samples '+q.valid+'/'+xs.length+'.';
  const b=$('sweep-tbody');b.replaceChildren();
  for(const [i,row] of scenarios.entries()){
   const tr=b.insertRow();tr.dataset.selected=String(i===selected);
   [fmt(row.p),fmt(row.probe),fmt(row.sensitivity.value),fmt(row.sensitivity.difference),fmt(row.min),fmt(row.max),row.valid+'/'+xs.length,String(row.screenedGaps),fmt(row.rms)].forEach(v=>{const td=tr.insertCell();td.textContent=v})
  }
 }
 function download(data,type,ext){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download='omrl-parameter-sweep-'+crypto.randomUUID()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
 }
 function exportGraph(id){if(!result)return;const svg=$(id).cloneNode(true);svg.setAttribute('xmlns',ns);svg.setAttribute('width','1280');svg.setAttribute('height','720');download(new XMLSerializer().serializeToString(svg),'image/svg+xml','svg')}
 $('sweep-copy').onclick=copy;$('sweep-apply').onclick=calculate;$('sweep-reset').onclick=()=>{active=false;source=null;clear();dirty=false;showSource();$('sweep-error').textContent='';panel.open=false};
 $('sweep-parameter').onchange=()=>{if(source)rangeFor($('sweep-parameter').value);clear()};
 for(const id of ['sweep-lo','sweep-hi','sweep-probe','sweep-p-lo','sweep-p-hi','sweep-spacing','sweep-p-intervals','sweep-x-intervals'])$(id).oninput=()=>{active=true;clear()};
 select.onchange=()=>{if(result){selected=Number(select.value);result.state.selected=selected;render()}};
 $('sweep-export').onclick=()=>{if(result)download(sweepCSV(result),'text/csv','csv')};$('sweep-export-curve').onclick=()=>{if(result)download(scenarioCSV(result),'text/csv','csv')};
 $('sweep-export-graph').onclick=()=>exportGraph('sweep-curves');$('sweep-export-response').onclick=()=>exportGraph('sweep-response');
 $('sweep-jump').onclick=()=>{panel.open=true};panel.addEventListener('toggle',()=>{if(panel.open&&!active)copy()});
 return {snapshot(){if(!active)return undefined;if(dirty||!result)throw Error('Apply or reset the parameter sweep before saving.');return validateSweep(result.state)},restore(s){if(s===undefined){active=false;source=null;clear();dirty=false;showSource();panel.open=false;return}set(validateSweep(s));panel.open=true;calculate()}};
}
