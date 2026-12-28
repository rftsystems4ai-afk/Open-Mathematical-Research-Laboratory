import {analyseFunction,validateAnalysis} from '../mathematical-engine/models/function-analysis.mjs?v=87';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {labels} from '../mathematical-engine/parser/coordinates.mjs';
const ns='http://www.w3.org/2000/svg';
const fmt=v=>v===null||!Number.isFinite(v)?'Unresolved':String(Number(v.toPrecision(10)));
export function mountFunctionAnalysis(getSingle){
 const $=id=>document.getElementById(id),panel=$('analysis-panel'),svg=$('analysis-plot');
 let source=null,result=null,active=false,dirty=false;
 const output=['analysis-roots','analysis-turns','analysis-tangent','analysis-integral'];
 function clear(text='Apply analysis to recalculate.'){
  result=null;dirty=true;svg.replaceChildren();output.forEach(id=>$(id).replaceChildren());$('analysis-status').textContent=text;$('analysis-export').disabled=true
 }
 function showSource(){if(!source){$('analysis-source').textContent='No function copied yet.';return}
  const p=Object.entries(source.parameters).map(([k,v])=>k+' = '+v).join(', ');
  $('analysis-source').textContent='Analysing f(x) = '+source.expression+(p?' · '+p:' · No adjustable parameters');
 }
 function set(s){source={expression:s.expression,parameters:{...s.parameters}};showSource();$('analysis-lo').value=s.lo;$('analysis-hi').value=s.hi;$('analysis-point').value=s.point;$('analysis-intervals').value=s.intervals}
 function copy(){
  active=true;try{
   const s=getSingle();if(!s)throw Error('Apply a valid single function and domain above before copying it.');
   set({...s,point:s.lo+(s.hi-s.lo)/2,intervals:200});calculate();
  }catch(e){clear('No current result.');$('analysis-error').textContent=e.message}
 }
 function input(){
  if(!source)throw Error('Copy a valid single function first.');
  for(const id of ['analysis-lo','analysis-hi','analysis-point'])if(!representable($(id).value))throw Error('Enter representable finite decimal values.');
  return {...source,lo:Number($('analysis-lo').value),hi:Number($('analysis-hi').value),point:Number($('analysis-point').value),intervals:Number($('analysis-intervals').value)}
 }
 function calculate(){
  active=true;clear('Calculating…');$('analysis-error').textContent='';
  try{result=analyseFunction(input());dirty=false;render();$('analysis-status').textContent=result.rows.length+' sampled values on the refined grid. Results are numerical estimates.';$('analysis-export').disabled=false}
  catch(e){clear('No current results.');$('analysis-error').textContent=e.message}
 }
 const text=(box,v)=>{const p=document.createElement('p');p.textContent=v;box.append(p)};
 function table(box,headers,rows){
  if(!rows.length)return;
  const wrap=document.createElement('div');wrap.className='analysis-table';const t=document.createElement('table');
  const head=t.createTHead().insertRow();headers.forEach(v=>{const h=document.createElement('th');h.scope='col';h.textContent=v;head.append(h)});
  const body=t.createTBody();rows.forEach(row=>{const tr=body.insertRow();row.forEach(v=>{const td=tr.insertCell();td.textContent=v})});
  wrap.append(t);box.append(wrap)
 }
 function render(){
  const {roots,turns,tangent,integral,state:s}=result;
  const rb=$('analysis-roots'),tb=$('analysis-turns'),mb=$('analysis-tangent'),ib=$('analysis-integral');
  text(rb,!roots.nFinite?'No finite common samples.':roots.coincident?'Numerically zero on available samples; no isolated roots claimed.':roots.candidates.length+' numerical root candidate(s).');
  if(roots.unresolved||roots.screenedGaps||roots.limit)text(rb,roots.screenedGaps+' screened sign changes; '+roots.unresolved+' unresolved checks.'+(roots.limit?' Candidate cap reached.':''));
  table(rb,['x estimate','f(x)','Type','Bracket width'],roots.candidates.map(q=>[fmt(q.x),fmt(q.y),q.mode,q.mode==='sampled equality'?'Not bracketed':fmt(q.hi-q.lo)]));
  text(tb,turns.candidates.length+' local turning-point candidate(s).');
  if(turns.unresolved||turns.limited)text(tb,turns.unresolved+' unresolved neighbourhoods.'+(turns.limited?' Candidate cap reached.':''));
  table(tb,['Type','x estimate','f(x)','Search width'],turns.candidates.map(q=>[q.kind,fmt(q.x),fmt(q.y),fmt(q.hi-q.lo)]));
  if(tangent.ok){text(mb,'Point: ('+fmt(tangent.x)+', '+fmt(tangent.y)+')');text(mb,'Slope ≈ '+fmt(tangent.slope));text(mb,'Tangent estimate: y = '+fmt(tangent.y)+' + ('+fmt(tangent.slope)+')(x − '+fmt(tangent.x)+')');text(mb,'Fine step: '+fmt(tangent.step)+'; two-resolution slope difference: '+fmt(tangent.difference)+'.')}
  else text(mb,tangent.reason);
  if(integral.ok){text(ib,'Signed integral on ['+fmt(s.lo)+', '+fmt(s.hi)+'] ≈ '+fmt(integral.fine));text(ib,'Coarse '+integral.coarseIntervals+' intervals: '+fmt(integral.coarse));text(ib,'Refined '+integral.fineIntervals+' intervals: '+fmt(integral.fine));text(ib,'Absolute refinement difference: '+fmt(integral.difference)+' (not a certified error bound).')}
  else text(ib,integral.reason);
  draw();
 }
 function add(tag,attrs={},content,container=svg){
  const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(content!==undefined)e.textContent=content;container.append(e);return e;
 }
 function draw(){
  const {rows,safe,state:s,roots,turns,integral,tangent}=result;svg.replaceChildren();
  add('title',{},'Numerical analysis of '+s.expression);
  add('desc',{},'Blue sampled function, filled approximate signed-area illustration, outlined circles roots, purple squares turning points, orange dashed tangent.');
  const ys=rows.map(r=>r[1]).filter(v=>v!==null);if(!ys.length){add('text',{x:320,y:180,'text-anchor':'middle'},'No finite samples');return}
  const scale=Math.max(1,...ys.map(Math.abs));let lo=Math.min(0,...ys)/scale,hi=Math.max(0,...ys)/scale;
  if(lo===hi){lo=-.5;hi=.5}
  const X=x=>62+548*(x-s.lo)/(s.hi-s.lo),Y=y=>322-292*((y/scale-lo)/(hi-lo)),Ynormalized=y=>322-292*((y-lo)/(hi-lo)),baseline=Y(0);
  const defs=add('defs'),clip=add('clipPath',{id:'analysis-clip'},undefined,defs);add('rect',{x:62,y:30,width:548,height:292},undefined,clip);
  const xt=labels(Array.from({length:5},(_,i)=>rows[i*(rows.length-1)/4][0])),yt=labels(Array.from({length:5},(_,i)=>(hi-(hi-lo)*i/4)*scale));
  for(let i=0;i<=4;i++){const x=62+i*137,y=30+i*73;add('line',{x1:x,y1:30,x2:x,y2:322,stroke:'#d4dce5'});add('line',{x1:62,y1:y,x2:610,y2:y,stroke:'#d4dce5'});add('text',{x,y:346,'font-size':11,'text-anchor':'middle'},xt[i]);add('text',{x:58,y:y+3,'font-size':10,'text-anchor':'end'},yt[i])}
  const group=add('g',{'clip-path':'url(#analysis-clip)'});
  if(integral.ok){let area='';for(let i=1;i<rows.length;i++){const [x0,y0]=rows[i-1],[x1,y1]=rows[i];if(y0===null||y1===null||!safe[i])continue;area+='M'+X(x0)+' '+baseline+'L'+X(x0)+' '+Y(y0)+'L'+X(x1)+' '+Y(y1)+'L'+X(x1)+' '+baseline+'Z'}add('path',{d:area,fill:'#cfe4f3',stroke:'none'},undefined,group)}
  add('line',{x1:62,y1:baseline,x2:610,y2:baseline,stroke:'#8597a7'},undefined,group);
  let path='',last=null;
  rows.forEach(([x,y],i)=>{if(y===null){last=null;return}const py=Y(y);path+=(last===null||!safe[i]||Math.abs(py-last)>175?'M':'L')+X(x)+' '+py+' ';last=py});
  add('path',{d:path,fill:'none',stroke:'#1765a5','stroke-width':2.2},undefined,group);
  if(tangent.ok){
   const m=tangent.slope/scale,t=tangent.y/scale;
   let a=s.lo,b=s.hi;if(m!==0){const x1=tangent.x+(lo-t)/m,x2=tangent.x+(hi-t)/m;a=Math.max(a,Math.min(x1,x2));b=Math.min(b,Math.max(x1,x2))}
   const y1=t+m*(a-tangent.x),y2=t+m*(b-tangent.x);
   if(a<=b&&Number.isFinite(y1)&&Number.isFinite(y2))add('line',{x1:X(a),y1:Ynormalized(y1),x2:X(b),y2:Ynormalized(y2),stroke:'#ae4c22','stroke-width':2,'stroke-dasharray':'6 4'},undefined,group);
   if(Number.isFinite(Y(tangent.y)))add('circle',{cx:X(tangent.x),cy:Y(tangent.y),r:3,fill:'#ae4c22'},undefined,group);
  }
  for(const q of roots.candidates)add('circle',{cx:X(q.x),cy:Y(q.y),r:4,fill:'white',stroke:'#182638','stroke-width':1.5},undefined,group);
  for(const q of turns.candidates)add('rect',{x:X(q.x)-4,y:Y(q.y)-4,width:8,height:8,fill:'white',stroke:'#5c449b','stroke-width':2},undefined,group);
 }
 $('analysis-copy').onclick=copy;$('analysis-apply').onclick=calculate;
 $('analysis-reset').onclick=()=>{active=false;dirty=false;source=null;clear();dirty=false;showSource();$('analysis-error').textContent='';panel.open=false};
 for(const id of ['analysis-lo','analysis-hi','analysis-point','analysis-intervals'])$(id).oninput=()=>{active=true;clear()};
 $('analysis-export').onclick=()=>{if(!result)return;const copy=svg.cloneNode(true);copy.setAttribute('xmlns',ns);copy.setAttribute('width','1280');copy.setAttribute('height','720');const a=document.createElement('a'),u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));a.href=u;a.download='omrl-function-analysis-'+crypto.randomUUID()+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
 $('analysis-jump').onclick=()=>{panel.open=true};panel.addEventListener('toggle',()=>{if(panel.open&&!active)copy()});
 return {snapshot(){if(!active)return undefined;if(dirty||!result)throw Error('Apply or reset the function analysis before saving.');return validateAnalysis(result.state)},restore(s){if(s===undefined){active=false;source=null;panel.open=false;clear();dirty=false;showSource();return}set(validateAnalysis(s));panel.open=true;calculate()}};
}
