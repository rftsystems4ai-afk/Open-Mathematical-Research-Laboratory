import {searchCSV} from '../mathematical-engine/models/bounded-fit.mjs?v=87';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {labels} from '../mathematical-engine/parser/coordinates.mjs';
import {calculateFit,parseData,fitCSV,MAX_BYTES} from '../mathematical-engine/models/model-fit.mjs?v=87';
const ns='http://www.w3.org/2000/svg',fmt=v=>v===null?'Not defined':String(Number(v.toPrecision(10)));
const example='x,y\n0,2.1\n1,3.8\n2,6.2\n3,7.9\n4,10.1\n5,11.8\n6,14.2\n7,16\n8,18.1\n9,19.9';
export function mountModelFit(download){
 const $=id=>document.getElementById(id),panel=$('fit-panel');
 let active=false,result=null,revision=0;
 const exports=['fit-csv','fit-svg','fit-residual-svg','fit-search-csv','fit-search-svg'];
 function clear(message='Apply model fit to recalculate.'){
  result=null;revision++;for(const id of ['fit-curve','fit-residual','fit-tbody','fit-results','fit-formula','fit-search-plot','fit-search-note'])$(id).replaceChildren();
  $('fit-search-results').hidden=true;$('fit-status').textContent=message;$('fit-error').textContent='';
  for(const id of exports)$(id).disabled=true;
 }
 function custom(){ $('fit-custom').hidden=$('fit-model').value!=='custom';$('fit-bounded').hidden=$('fit-model').value!=='bounded';$('fit-search-results').hidden=true; }
 function reset(){
  active=false;clear('Enter or load data to start.');$('fit-data').value='';$('fit-model').value='linear';$('fit-bases').value='1\nx\nsin(x)';$('fit-holdout').value='0';$('fit-file').value='';$('fit-expression').value='exp(-p*x)';$('fit-p-lo').value='0';$('fit-p-hi').value='2';$('fit-samples').value='41';custom();
 }
 function add(svg,tag,attrs={},content){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(content!==undefined)el.textContent=content;svg.append(el);return el}
 function chart(svg,residual){
  svg.replaceChildren();add(svg,'title',{},residual?'Observed minus fitted values':'Data and sampled fitted model');
  const rows=result.rows,curve=result.curve,xs=rows.map(r=>r.x);
  let ys=residual?[0,...rows.filter(r=>r.residual!==null).map(r=>r.residual)]:[...rows.flatMap(r=>[r.y,r.predicted].filter(v=>v!==null)),...curve.filter(r=>r.y!==null).map(r=>r.y)];
  let lo=Math.min(...xs),hi=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys);
  if(lo===hi){const d=Math.abs(lo)*.1||1;lo-=d;hi+=d}if(bottom===top){const d=Math.abs(bottom)*.1||1;bottom-=d;top+=d}
  const X=x=>80+535*((x-lo)/(hi-lo)),Y=y=>305-275*((y-bottom)/(top-bottom));
  const xo=(hi-lo)<Math.abs(lo)*1e-5?lo:0,yo=(top-bottom)<Math.abs(bottom)*1e-5?bottom:0;
  const xt=labels(Array.from({length:5},(_,i)=>(lo-xo)+(hi-lo)*i/4)),yt=labels(Array.from({length:5},(_,i)=>(bottom-yo)+(top-bottom)*i/4));
  for(let i=0;i<=4;i++){const f=i/4,x=80+535*f,y=305-275*f;
   add(svg,'line',{x1:x,y1:30,x2:x,y2:305,stroke:'#dce4eb'});add(svg,'text',{x,y:324,'text-anchor':'middle','font-size':10,fill:'#334155'},xt[i]);
   add(svg,'line',{x1:80,y1:y,x2:615,y2:y,stroke:'#dce4eb'});add(svg,'text',{x:76,y:y+4,'text-anchor':'end','font-size':10,fill:'#334155'},yt[i]);
  }
  if(residual)add(svg,'line',{x1:80,y1:Y(0),x2:615,y2:Y(0),stroke:'#475569','stroke-dasharray':'5 4'});
  else {let d='',prev=false;for(const q of curve){if(q.y===null){prev=false;continue}d+=(prev&&q.safe?'L':'M')+X(q.x)+' '+Y(q.y)+' ';prev=true}add(svg,'path',{d,fill:'none',stroke:'#1765a5','stroke-width':2.4});}
  if(!residual)for(const r of rows.filter(r=>r.predicted!==null))add(svg,'rect',{x:X(r.x)-2,y:Y(r.predicted)-2,width:4,height:4,fill:'white',stroke:'#1765a5','stroke-width':1});
  for(const r of rows.filter(r=>!residual||r.residual!==null)){const attrs={cx:X(r.x),cy:Y(residual?r.residual:r.y),r:3.5,stroke:r.group==='holdout'?'#ae4c22':'#087c62',fill:r.group==='holdout'?'white':'#087c62','stroke-width':1.6};const pt=add(svg,'circle',attrs);const t=document.createElementNS(ns,'title');t.textContent='Row '+r.index+' · x='+r.x+' · '+(residual?'residual='+r.residual:'y='+r.y)+' · '+r.group;pt.append(t)}
  add(svg,'text',{x:347,y:348,'text-anchor':'middle','font-size':12,fill:'#334155'},xo?'x − ('+String(xo)+')':'x');
  add(svg,'text',{x:80,y:18,'font-size':12,fill:'#334155'},(residual?'Residual (y − fitted)':'Observed y and fitted curve')+(yo?' · axis offset '+String(yo):''));
 }
 function render(){
  const r=result;chart($('fit-curve'),false);chart($('fit-residual'),true);
  const terms=r.search?[]:r.state.bases.map((b,i)=>'('+String(r.coefficients[i])+') × ('+b+')');
  $('fit-formula').textContent=r.search?'ŷ = '+r.state.expression+'; selected p = '+String(r.search.parameter):'ŷ = '+terms.join(' + ')+(r.state.model==='custom'?'':'  where u = 2 × ((x − '+String(r.lo)+') / '+String(r.span)+') − 1');
  const stat=(name,m)=>m?name+': '+m.n+' rows · RMSE '+fmt(m.rmse)+' · MAE '+fmt(m.mae)+' · R² '+fmt(m.r2):name+': not selected.';
  $('fit-results').textContent=stat('Training',r.training)+'\n'+(r.holdoutUnresolved?'Holdout score withheld: '+r.holdoutUnresolved+' prediction(s) undefined.':stat('Holdout (every fifth input row)',r.holdout))+(r.search?'\nSampled/local search (not a globally certified optimum).':'\nScaled QR conditioning indicator: '+fmt(r.condition)+' (not an error bound).');
  const f=document.createDocumentFragment();for(const row of r.rows){const tr=document.createElement('tr');for(const value of [row.index,row.x,row.y,row.group,row.predicted,row.residual]){const td=document.createElement('td');td.textContent=value===null?'Unavailable':typeof value==='number'?fmt(value):value;tr.append(td)}f.append(tr)}$('fit-tbody').replaceChildren(f);
  $('fit-status').textContent=r.rows.length+' observations · '+r.coefficients.length+' fitted coefficients. '+(r.curve.some(q=>q.y===null)||r.curve.slice(1).some(q=>!q.safe)?'Curve has unresolved or screened segments. ':'')+(r.holdoutUnresolved?'Some holdout predictions are undefined.':'All data predictions are finite.');
  for(const id of exports)$(id).disabled=id.startsWith('fit-search')&&!r.search;
  $('fit-search-results').hidden=!r.search;if(r.search)searchChart(r);
 }
 function searchChart(r){
  const q=r.search,svg=$('fit-search-plot');svg.replaceChildren();add(svg,'title',{},'Training RMSE vs sampled p');
  const vals=q.candidates.filter(c=>c.rmse!==null).map(c=>c.rmse),max=Math.max(...vals,q.objective)||1;
  const X=p=>80+535*(p-r.state.pLo)/(r.state.pHi-r.state.pLo),Y=v=>305-275*v/max;
  for(let i=0;i<=4;i++){const f=i/4,x=80+535*f,y=305-275*f;add(svg,'line',{x1:x,y1:30,x2:x,y2:305,stroke:'#dce4eb'});add(svg,'line',{x1:80,y1:y,x2:615,y2:y,stroke:'#dce4eb'});add(svg,'text',{x,y:324,'text-anchor':'middle','font-size':10,fill:'#334155'},fmt(r.state.pLo+(r.state.pHi-r.state.pLo)*f));add(svg,'text',{x:76,y:y+4,'text-anchor':'end','font-size':10,fill:'#334155'},fmt(max*f));}
  for(const c of q.candidates)if(c.rmse!==null)add(svg,'circle',{cx:X(c.p),cy:Y(c.rmse),r:3,fill:'#1765a5'});
  add(svg,'circle',{cx:X(q.parameter),cy:Y(q.objective),r:6,stroke:'#ae4c22','stroke-width':2,fill:'white'});
  add(svg,'text',{x:347,y:348,'text-anchor':'middle','font-size':12,fill:'#334155'},'p (sampled positions)');
  add(svg,'text',{x:80,y:18,'font-size':12,fill:'#334155'},'Training RMSE');
  $('fit-search-note').textContent=q.refinement+' '+q.invalid+' undefined grid candidates omitted. '+q.evaluations+' objective evaluations. '+(q.boundary?'Selected bound: consider widening the interval. ':'')+(q.ties>1?q.ties+' grid samples are numerically tied with the best grid score; parameter may not be uniquely identified. ':'')+'Search cannot rule out better or multiple unsampled solutions.';
 }
 function apply(){
  active=true;clear('Calculating…');
  try{if($('fit-model').value==='bounded'&&!['fit-p-lo','fit-p-hi'].every(id=>representable($(id).value)))throw Error('Enter representable finite parameter bounds.');result=calculateFit({data:parseData($('fit-data').value),model:$('fit-model').value,bases:$('fit-bases').value.split(/\r?\n/).map(s=>s.trim()),holdout:Number($('fit-holdout').value),expression:$('fit-expression').value,pLo:Number($('fit-p-lo').value),pHi:Number($('fit-p-hi').value),samples:Number($('fit-samples').value)});render()}
  catch(e){clear('No current fit.');$('fit-error').textContent=e.message}
 }
 $('fit-model').onchange=()=>{active=true;custom();clear()};for(const id of ['fit-data','fit-bases','fit-holdout','fit-expression','fit-p-lo','fit-p-hi','fit-samples'])$(id).oninput=()=>{active=true;clear()};
 $('fit-example').onclick=()=>{reset();$('fit-data').value=example;$('fit-holdout').value='5';apply()};
 $('fit-reset').onclick=reset;$('fit-apply').onclick=apply;
 $('fit-open').onclick=()=> $('fit-file').click();
 $('fit-file').onchange=async()=>{const file=$('fit-file').files[0];if(!file)return;active=true;clear('Reading local file…');const current=revision;try{if(file.size>MAX_BYTES)throw Error('CSV must be 100 KB or smaller.');const raw=await file.text();if(current!==revision)return;parseData(raw);$('fit-data').value=raw;clear('File imported. Choose a model and apply.')}catch(e){if(current===revision){clear('File not imported.');$('fit-error').textContent=e.message}}finally{$('fit-file').value=''}};
 function svg(id){if(!result)return;const el=$(id).cloneNode(true);el.setAttribute('xmlns',ns);el.setAttribute('width',1280);el.setAttribute('height',720);download(new XMLSerializer().serializeToString(el),'image/svg+xml','svg')}
 $('fit-csv').onclick=()=>{if(result)download(fitCSV(result),'text/csv','csv')};$('fit-svg').onclick=()=>svg('fit-curve');$('fit-residual-svg').onclick=()=>svg('fit-residual');
 $('fit-search-csv').onclick=()=>{if(result?.search)download(searchCSV(result),'text/csv','csv')};$('fit-search-svg').onclick=()=>svg('fit-search-plot');
 $('fit-jump').onclick=()=>{panel.open=true};reset();
 return {snapshot(){if(!active)return undefined;if(!result)throw Error('Apply or reset the data fit before saving.');return result.state},restore(prepared){reset();if(prepared===undefined){panel.open=false;return}const s=prepared.state;$('fit-data').value='x,y\n'+s.data.map(r=>r.join(',')).join('\n');$('fit-model').value=s.model;$('fit-holdout').value=s.holdout;if(s.model==='custom')$('fit-bases').value=s.bases.join('\n');if(s.model==='bounded'){$('fit-expression').value=s.expression;$('fit-p-lo').value=s.pLo;$('fit-p-hi').value=s.pHi;$('fit-samples').value=s.samples}custom();active=true;result=prepared;panel.open=true;render()}};
}
