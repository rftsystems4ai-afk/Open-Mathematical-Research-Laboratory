import {calculateComparison,comparisonEngines,validateComparison,comparisonCSV,DEFAULT_COMPARISON,COLORS} from '../mathematical-engine/models/comparison.mjs?v=87';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {labels} from '../mathematical-engine/parser/coordinates.mjs';
const fmt=x=>x===null?'Undefined':String(Number(x.toPrecision(10)));
const ns='http://www.w3.org/2000/svg';
export function mountComparison(getSingle){
 const $=id=>document.getElementById(id);
 const panel=$('comparison-panel'),lineBox=$('cmp-lines'),paramsBox=$('cmp-parameters'),svg=$('cmp-graph');
 let lines=[],params={},result=null,active=false,dirty=false,page=0;
 const outputIds=['cmp-graph','cmp-legend','cmp-pairs','cmp-thead','cmp-tbody','cmp-page','cmp-inspect'];
 function clear(reason='Apply comparison to recalculate.'){
  result=null;dirty=true;page=0;for(const id of outputIds)$(id).replaceChildren();
  $('cmp-status').textContent=reason;for(const id of ['cmp-prev','cmp-next','cmp-csv','cmp-svg'])$(id).disabled=true;
 }
 function renderLines(){
  lineBox.replaceChildren();
  lines.forEach((line,i)=>{
   const row=document.createElement('div');row.className='cmp-line';
   const label=document.createElement('label');label.textContent='f'+(i+1)+'(x) = ';label.style.color=COLORS[i];
   const input=document.createElement('input');input.type='text';input.maxLength=512;input.value=line.expression;input.setAttribute('aria-label','Function '+(i+1)+' expression');
   input.oninput=()=>{line.expression=input.value;clear()};label.append(input);
   const show=document.createElement('label');show.className='cmp-show';const check=document.createElement('input');check.type='checkbox';check.checked=line.visible;check.setAttribute('aria-label','Show function '+(i+1)+' on graph');check.onchange=()=>{line.visible=check.checked;if(result)calculate(false);else clear()};show.append(check,'Plot');
   const del=document.createElement('button');del.type='button';del.textContent='Remove';del.setAttribute('aria-label','Remove function '+(i+1));del.disabled=lines.length<=2;
   del.onclick=()=>{lines.splice(i,1);renderLines();clear()};
   row.append(label,show,del);lineBox.append(row);
  });
  $('cmp-add').disabled=lines.length>=4;
 }
 function renderParams(names){
  const old=params;params=Object.fromEntries(names.map(n=>[n,Object.hasOwn(old,n)?old[n]:1]));paramsBox.replaceChildren();
  names.forEach(n=>{
   const row=document.createElement('div');row.className='cmp-parameter';
   const label=document.createElement('label');label.textContent=n;label.htmlFor='cmp-param-'+n;
   const slider=document.createElement('input');slider.type='range';slider.min=-10;slider.max=10;slider.step=.01;slider.value=params[n];slider.setAttribute('aria-label',n+' shared parameter slider');
   const exact=document.createElement('input');exact.type='number';exact.id='cmp-param-'+n;exact.min=-10;exact.max=10;exact.step=.01;exact.value=params[n];exact.setAttribute('aria-label',n+' shared parameter');
   exact.oninput=()=>{const v=Number(exact.value);
    if(!representable(exact.value)||Math.abs(v)>10||Math.round(v*100)/100!==v){exact.setCustomValidity('Use steps of 0.01 within ±10');clear('Invalid parameter.');$('cmp-error').textContent='Use steps of 0.01 within ±10.';return}
    exact.setCustomValidity('');params[n]=v;slider.value=v;calculate(false)};
   slider.oninput=()=>{params[n]=Number(slider.value);exact.value=slider.value;exact.setCustomValidity('');calculate(false)};
   row.append(label,slider,exact);paramsBox.append(row);
  });
 }
 function state(){
  if(!representable($('cmp-lo').value)||!representable($('cmp-hi').value))throw Error('Enter representable finite decimal domain endpoints.');
  if(paramsBox.querySelector('input:invalid'))throw Error('Correct invalid parameter values.');
  return {expressions:lines.map(l=>l.expression),visible:lines.map(l=>l.visible),parameters:params,lo:Number($('cmp-lo').value),hi:Number($('cmp-hi').value),intervals:Number($('cmp-intervals').value)};
 }
 function calculate(rebuild=true){
  active=true;clear('Calculating…');$('cmp-error').textContent='';
  try{
   if(rebuild){const {names}=comparisonEngines(lines.map(l=>l.expression));renderParams(names)}
   result=calculateComparison(state());dirty=false;page=0;draw();drawPairs();drawTable();$('cmp-status').textContent=result.rows.length+' shared x values · '+result.state.expressions.length+' functions. Undefined samples are left blank in CSV.';
   $('cmp-csv').disabled=false;$('cmp-svg').disabled=!result.state.visible.some(Boolean);
  }catch(e){clear('No current results.');$('cmp-error').textContent=e.message}
 }
 function addSvg(tag,attrs={},text){
  const node=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,String(v)));
  if(text!==undefined)node.textContent=text;svg.append(node);return node;
 }
 let scaleY=null;
 function draw(){
  svg.replaceChildren();$('cmp-legend').replaceChildren();$('cmp-inspect').textContent='Tap within the graph to inspect its nearest sampled x value.';
  const {rows,safe,state:s,pairs}=result;
  for(let j=0;j<s.expressions.length;j++){
   const t=document.createElement('span');t.style.borderColor=COLORS[j];t.textContent='f'+(j+1)+': '+s.expressions[j]+(s.visible[j]?'':' (hidden)');$('cmp-legend').append(t);
  }
  const ys=rows.flatMap(row=>row.slice(1).filter((v,j)=>s.visible[j]&&v!==null));
  if(!ys.length){addSvg('text',{x:320,y:180,'text-anchor':'middle',fill:'#475569'},'No visible finite samples');scaleY=null;return}
  const scale=Math.max(1,...ys.map(Math.abs));let lo=Math.min(...ys)/scale,hi=Math.max(...ys)/scale;
  if(lo===hi){if(lo===0){lo=-.5;hi=.5}else{lo=Math.min(0,lo);hi=Math.max(0,hi)}}
  const X=i=>62+i*548/s.intervals,Y=v=>322-292*((v/scale-lo)/(hi-lo));
  scaleY=Y;
  const xt=labels(Array.from({length:5},(_,i)=>rows[i*s.intervals/4][0]));
  const yt=labels(Array.from({length:5},(_,i)=>(hi-(hi-lo)*i/4)*scale));
  for(let i=0;i<=4;i++){
   const x=62+i*137,y=30+i*73;
   addSvg('line',{x1:x,y1:30,x2:x,y2:322,stroke:'#d4dce5'});
   addSvg('line',{x1:62,y1:y,x2:610,y2:y,stroke:'#d4dce5'});
   addSvg('text',{x,y:346,'font-size':11,'text-anchor':'middle',fill:'#183047'},xt[i]);
   addSvg('text',{x:58,y:y+3,'font-size':10,'text-anchor':'end',fill:'#183047'},yt[i]);
  }
  if(lo<=0&&hi>=0)addSvg('line',{x1:62,y1:Y(0),x2:610,y2:Y(0),stroke:'#8597a7','stroke-width':1.2});
  if(s.lo<=0&&s.hi>=0){const x=62+548*(0-s.lo)/(s.hi-s.lo);addSvg('line',{x1:x,x2:x,y1:30,y2:322,stroke:'#8597a7','stroke-width':1.2})}
  for(let j=0;j<s.expressions.length;j++)if(s.visible[j]){
   let path='',last=null;
   for(let i=0;i<rows.length;i++){const v=rows[i][j+1];if(v===null){last=null;continue}const y=Y(v);
    path+=(last===null||!safe[i][j]||Math.abs(y-last)>175?'M':'L')+X(i)+' '+y+' ';last=y}
   addSvg('path',{d:path,fill:'none',stroke:COLORS[j],'stroke-width':2.3});
  }
  for(const pair of pairs)if(s.visible[pair.j]&&s.visible[pair.k])for(const q of pair.candidates){
   const x=62+548*(q.x-s.lo)/(s.hi-s.lo),y=Y(q.y);if(Number.isFinite(x)&&Number.isFinite(y)&&y>=30&&y<=322)addSvg('circle',{cx:x,cy:y,r:4,fill:'#fff',stroke:'#182638','stroke-width':1.6});
  }
 }
 function cell(parent,tag,value){const x=document.createElement(tag);x.textContent=value;parent.append(x);return x}
 function drawPairs(){
  const box=$('cmp-pairs');box.replaceChildren();
  for(const pair of result.pairs){
   const title=document.createElement('h4');title.textContent='f'+(pair.j+1)+' and f'+(pair.k+1);box.append(title);
   const status=document.createElement('p');let explanation=pair.coincident?'Same or numerically indistinguishable on available samples; no isolated crossing claimed.':pair.candidates.length?pair.candidates.length+' numerical candidate(s).':'No candidate detected in the sampled domain.';
   if(!pair.nFinite)explanation='No shared finite samples.';
   if(pair.screenedGaps||pair.unresolved)explanation+=' '+pair.screenedGaps+' screened sign changes, '+pair.unresolved+' unresolved checks.';
   if(pair.limit)explanation+=' Candidate display capped at 80 for this pair.';status.textContent=explanation;box.append(status);
   if(pair.candidates.length){const wrap=document.createElement('div');wrap.className='cmp-table-wrap';const t=document.createElement('table'),head=t.createTHead().insertRow();['x estimate','f'+(pair.j+1)+'(x)','f'+(pair.k+1)+'(x)','Candidate type','Final bracket width'].forEach(x=>cell(head,'th',x));const body=t.createTBody();
    for(const q of pair.candidates){const tr=body.insertRow();[fmt(q.x),fmt(q.y),fmt(q.other),q.mode,q.mode==='sampled equality'?'Not bracketed':fmt(q.hi-q.lo)].forEach(x=>cell(tr,'td',x))}
    wrap.append(t);box.append(wrap)}
  }
 }
 function drawTable(){
  const {rows,state:s}=result,h=$('cmp-thead'),b=$('cmp-tbody');h.replaceChildren();b.replaceChildren();
  const tr=h.insertRow();['x',...s.expressions.map((_,i)=>'f'+(i+1)+'(x)')].forEach(v=>cell(tr,'th',v));
  const start=page*25,stop=Math.min(rows.length,start+25);
  for(const row of rows.slice(start,stop)){const r=b.insertRow();row.forEach(v=>cell(r,'td',fmt(v)))}
  $('cmp-page').textContent='Rows '+(start+1)+'–'+stop+' of '+rows.length;$('cmp-prev').disabled=start===0;$('cmp-next').disabled=stop===rows.length;
 }
 function download(data,type,ext){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download='omrl-comparison-'+crypto.randomUUID()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
 }
 $('cmp-apply').onclick=()=>calculate(true);$('cmp-reset').onclick=()=>{set(DEFAULT_COMPARISON);calculate(true)};$('cmp-add').onclick=()=>{if(lines.length<4){lines.push({expression:'0',visible:true});renderLines();clear()}};
 $('cmp-copy').onclick=()=>{try{const s=getSingle();if(!s)throw Error('Apply a valid single expression first.');lines[0]={expression:s.expression,visible:true};params={...params,...s.parameters};$('cmp-lo').value=s.lo;$('cmp-hi').value=s.hi;renderLines();calculate(true)}catch(e){$('cmp-error').textContent=e.message}};
 $('cmp-lo').onchange=$('cmp-hi').onchange=$('cmp-intervals').onchange=()=>{if(!dirty)calculate(false);else clear()};
 for(const id of ['cmp-lo','cmp-hi'])$(id).oninput=()=>clear('Apply comparison to use edited domain.');
 $('cmp-next').onclick=()=>{if(result){page++;drawTable()}};$('cmp-prev').onclick=()=>{if(result&&page){page--;drawTable()}};
 $('cmp-csv').onclick=()=>{if(result)download(comparisonCSV(result),'text/csv','csv')};
 $('cmp-svg').onclick=()=>{if(result){const copy=svg.cloneNode(true);copy.setAttribute('xmlns',ns);copy.setAttribute('width','1280');copy.setAttribute('height','720');download(new XMLSerializer().serializeToString(copy),'image/svg+xml','svg')}};
 svg.onclick=e=>{if(!result||!scaleY)return;const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const m=svg.getScreenCTM();if(!m)return;const q=p.matrixTransform(m.inverse());if(q.x<62||q.x>610||q.y<30||q.y>322)return;const i=Math.round((q.x-62)*result.state.intervals/548),row=result.rows[i];$('cmp-inspect').textContent='x = '+fmt(row[0])+'; '+row.slice(1).map((v,j)=>'f'+(j+1)+' = '+fmt(v)).join('; ')};
 function set(s){lines=s.expressions.map((expression,i)=>({expression,visible:s.visible[i]}));params={...s.parameters};$('cmp-lo').value=s.lo;$('cmp-hi').value=s.hi;$('cmp-intervals').value=s.intervals;renderLines()}
 set(DEFAULT_COMPARISON);$('cmp-jump').onclick=()=>{panel.open=true};panel.addEventListener('toggle',()=>{if(panel.open&&!active)calculate(true)});
 return {snapshot(){if(!active)return undefined;if(dirty||!result)throw Error('Apply a valid comparison or reset it before saving.');return validateComparison(result.state)},restore(s){if(s===undefined){active=false;dirty=false;result=null;panel.open=false;set(DEFAULT_COMPARISON);clear();dirty=false;$('cmp-error').textContent='';return}const v=validateComparison(s);set(v);panel.open=true;calculate(true)},reset(){active=false;dirty=false;result=null;panel.open=false;set(DEFAULT_COMPARISON);clear();dirty=false}};
}
