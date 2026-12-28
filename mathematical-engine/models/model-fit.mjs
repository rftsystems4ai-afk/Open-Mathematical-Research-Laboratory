// Bounded, unweighted least squares. No external runtime or arbitrary code execution.
import {compile} from '../parser/expression.mjs?v=87';
import {sum} from '../parser/sampling.mjs';
import {grid} from '../parser/coordinates.mjs';
import {boundedSettings,boundedSearch} from './bounded-fit.mjs?v=87';
import {representable} from '../parser/arithmetic.mjs';
export const MAX_ROWS=1000, MAX_BYTES=100000;
const num=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const validNumber=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e100&&(v===0||Math.abs(v)>=1e-100);
const norm=a=>Math.sqrt(sum(a.map(v=>v*v)));
const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
export function parseData(text){
 if(typeof text!=='string'||text.length>MAX_BYTES)throw Error('Use at most 100 KB of plain numeric CSV.');
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(/^\s*x\s*,\s*y\s*$/i.test(lines[0]))lines.shift();
 if(lines.length<2||lines.length>MAX_ROWS)throw Error('Enter 2–1000 data rows.');
 return lines.map((line,i)=>{
  const a=line.split(',').map(v=>v.trim());
  if(a.length!==2||a.some(v=>!num.test(v)||!validNumber(Number(v))||!representable(v)))throw Error('Invalid numeric x,y pair at data row '+(i+1)+'.');
  return a.map(Number);
 });
}
export function validateFit(s){
 if(!s||!Array.isArray(s.data)||s.data.length<2||s.data.length>MAX_ROWS||s.data.some(r=>!Array.isArray(r)||r.length!==2||!r.every(validNumber)))throw Error('Invalid x,y data.');
 if(!['linear','quadratic','cubic','custom','bounded'].includes(s.model)||![0,5].includes(s.holdout))throw Error('Invalid model or holdout selection.');
 if(s.model==='bounded')return {data:s.data.map(r=>[...r]),model:s.model,holdout:s.holdout,...boundedSettings(s)};
 const bases=s.model==='custom'?s.bases:Array.from({length:{linear:2,quadratic:3,cubic:4}[s.model]},(_,i)=>i===0?'1':i===1?'u':'u^'+i);
 if(!Array.isArray(bases)||bases.length<1||bases.length>4||bases.some(b=>typeof b!=='string'||!b.trim()||b.length>256))throw Error('Use 1–4 basis expressions of at most 256 characters each.');
 if(s.model==='custom')for(const b of bases){if(compile(b).variables.some(v=>v!=='x'))throw Error('Custom bases may contain x only; coefficients are fitted separately.');}
 return {data:s.data.map(r=>[...r]),model:s.model,bases:[...bases],holdout:s.holdout};
}
function qr(A,b){
 const n=A.length,p=A[0].length;
 // Scale each column before QR, then use Householder reflections on the augmented system.
 const scales=Array.from({length:p},(_,j)=>Math.max(...A.map(r=>Math.abs(r[j]))));
 if(scales.some(v=>!(v>0)))throw Error('A training basis column is zero; choose independent basis functions.');
 const R=A.map(r=>r.map((v,j)=>v/scales[j])),z=[...b];
 for(let j=0;j<p;j++){
  const v=R.slice(j).map(r=>r[j]),h=norm(v);
  if(!(h>1e-12))throw Error('Training design is rank deficient or numerically unresolved.');
  v[0]+=(v[0]>=0?1:-1)*h;
  const vn=norm(v);for(let i=0;i<v.length;i++)v[i]/=vn;
  for(let k=j;k<p;k++){const t=2*dot(v,R.slice(j).map(r=>r[k]));for(let i=j;i<n;i++)R[i][k]-=t*v[i-j];}
  const t=2*dot(v,z.slice(j));for(let i=j;i<n;i++)z[i]-=t*v[i-j];
  for(let i=j+1;i<n;i++)R[i][j]=0;
 }
 function solve(rhs){const c=Array(p).fill(0);for(let i=p-1;i>=0;i--)c[i]=(rhs[i]-sum(R[i].slice(i+1,p).map((v,j)=>v*c[i+j+1])))/R[i][i];return c;}
 const inv=Array.from({length:p},(_,j)=>solve(Array.from({length:p},(_,i)=>Number(i===j))));
 const rNorm=Math.max(...R.slice(0,p).map(r=>sum(r.map(Math.abs))));
 const invNorm=Math.max(...Array.from({length:p},(_,i)=>sum(inv.map(c=>Math.abs(c[i])))));
 const condition=rNorm*invNorm;
 if(!Number.isFinite(condition)||condition>1e7)throw Error('Training design is too ill-conditioned (scaled QR condition indicator > 10^7). Change the basis or data.');
 return {weights:solve(z).map((v,j)=>v/scales[j]),condition};
}
function metrics(rows){
 if(!rows.length)return null;
 const scale=Math.max(...rows.map(r=>Math.abs(r.residual)))||1,e=rows.map(r=>r.residual/scale);
 const rmse=scale*Math.sqrt(dot(e,e)/rows.length),mae=scale*sum(e.map(Math.abs))/rows.length;
 const delta=rows.map(r=>r.y-rows[0].y),yscale=Math.max(...delta.map(Math.abs));
 const ys=yscale?delta.map(y=>y/yscale):null,mean=ys?sum(ys)/ys.length:0;
 const sd=ys?yscale*Math.sqrt(sum(ys.map(y=>(y-mean)**2))/ys.length):0;
 let r2=sd>0?1-(rmse/sd)**2:null;if(!Number.isFinite(r2))r2=null;
 return {n:rows.length,rmse,mae,r2};
}
export function calculateFit(input){
 const state=validateFit(input),xs=state.data.map(r=>r[0]),lo=Math.min(...xs),hi=Math.max(...xs),span=hi-lo;
 if(state.model==='bounded'){
  const all=state.data.map(([x,y],i)=>({x,y,index:i+1,group:state.holdout&&(i+1)%state.holdout===0?'holdout':'training'}));
  if(state.holdout&&!all.some(r=>r.group==='holdout'))throw Error('Holdout requires at least five rows.');
  const q=boundedSearch(state,all.filter(r=>r.group==='training'));
  const rows=all.map(r=>{try{const y=q.predict(r.x);return {...r,predicted:y,residual:r.y-y}}catch{if(r.group==='training')throw Error('Training prediction unresolved.');return {...r,predicted:null,residual:null}}});
  const at=hi===lo?null:grid(lo,hi,200),points=at?Array.from({length:201},(_,i)=>at(i)):[lo];
  const curve=points.map((x,i)=>{try{return {x,y:q.predict(x),safe:i>0&&x>points[i-1]&&q.screen(points[i-1],x)}}catch{return {x,y:null,safe:false}}});
  const hold=rows.filter(r=>r.group==='holdout');
  return {state,lo,hi,span,coefficients:[q.info.parameter],condition:null,search:q.info,training:metrics(rows.filter(r=>r.group==='training')),holdout:hold.some(r=>r.predicted===null)?null:metrics(hold),holdoutUnresolved:hold.filter(r=>r.predicted===null).length,rows,curve};
 }
 const custom=state.model==='custom',engines=custom?state.bases.map(compile):null;
 function basis(x){
  const u=span?2*((x-lo)/span)-1:0;
  const vals=custom?engines.map(e=>e.evaluate({x})):state.bases.map((_,i)=>u**i);
  if(vals.some(v=>!Number.isFinite(v)||Math.abs(v)>1e100||(v!==0&&Math.abs(v)<1e-100)))throw Error('Basis evaluation is outside the supported numeric range.');
  return vals;
 }
 const all=state.data.map(([x,y],i)=>{
  try{return {x,y,index:i+1,group:state.holdout&&(i+1)%state.holdout===0?'holdout':'training',a:basis(x)}}
  catch(e){throw Error('Basis not evaluable at data row '+(i+1)+': '+e.message)}
 });
 const train=all.filter(r=>r.group==='training'),p=state.bases.length;
 if(train.length<p)throw Error('Need at least as many training rows as coefficients.');
 if(state.holdout&&!all.some(r=>r.group==='holdout'))throw Error('Holdout requires at least five rows.');
 const yScale=Math.max(...train.map(r=>Math.abs(r.y)))||1;
 const q=qr(train.map(r=>r.a),train.map(r=>r.y/yScale)),coefficients=q.weights.map(v=>v*yScale);
 if(coefficients.some(v=>!Number.isFinite(v)))throw Error('Coefficients exceed the numerical range.');
 const predicted=a=>{const y=dot(a,q.weights)*yScale;if(!Number.isFinite(y)||Math.abs(y)>1e200)throw Error('Prediction exceeds the numerical range.');return y};
 const rows=all.map(({a,...r})=>{const y=predicted(a);return {...r,predicted:y,residual:r.y-y}});
 const at=hi===lo?null:grid(lo,hi,200);
 const points=at?Array.from({length:201},(_,i)=>at(i)):[lo];
 const curve=points.map((x,i)=>{try{
  const y=predicted(basis(x)),safe=i>0&&x>points[i-1]&&(!custom||engines.every(e=>e.screen({x:[points[i-1],x]})));
  return {x,y,safe};
 }catch{return {x,y:null,safe:false}}});
 return {state,lo,hi,span,coefficients,condition:q.condition,training:metrics(rows.filter(r=>r.group==='training')),holdout:metrics(rows.filter(r=>r.group==='holdout')),rows,curve};
}
export function fitCSV(result){
 return ['row,x,y,partition,predicted,residual',...result.rows.map(r=>[r.index,r.x,r.y,r.group,r.predicted??'',r.residual??''].join(','))].join('\n')+'\n';
}
