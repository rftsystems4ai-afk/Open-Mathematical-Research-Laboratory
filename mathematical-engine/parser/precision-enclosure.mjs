// Outward fixed-point interval arithmetic for the restricted decimal/rational,
// integer-power, exp subset. All arithmetic endpoints are exact BigInts; no
// Math.exp, floating point domain test or tolerance is used in the enclosure.
import {decimal,number} from './arithmetic.mjs';
import {numericEnclosure} from './exact-range.mjs';
const allowedBits=new Set([96,192,320,512]);
const min=(...a)=>a.reduce((x,y)=>x<y?x:y),max=(...a)=>a.reduce((x,y)=>x>y?x:y);
const floor=(a,b)=>{if(b<0n){a=-a;b=-b}if(!b)throw Error('Division by zero');const q=a/b;return a<0n&&a%b!==0n?q-1n:q};
const ceil=(a,b)=>-floor(-a,b);
const reject=s=>{throw Error(s)};
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x)&&[null,Object.prototype].includes(Object.getPrototypeOf(x));
const decimals=x=>{
 if(typeof x==='string')return decimal(x);
 if(typeof x==='number'&&Number.isFinite(x))return decimal(String(x));
 // internal rational endpoints, not accepted from public JSON controls
 if(dense(x)&&x.length===2&&typeof x[0]==='bigint'&&typeof x[1]==='bigint'&&x[1]>0n)return x;
 throw Error('Expected finite decimal endpoint.');
};
function compare(a,b){return a[0]*b[1]-b[0]*a[1]}
function context(bits){
 if(!allowedBits.has(bits))reject('Precision must be 96, 192, 320 or 512 binary fractional bits.');
 const S=1n<<BigInt(bits),bound=S<<400n,Z=[0n,0n],O=[S,S],T=[2n*S,2n*S];
 const ck=x=>{if(x[0]>x[1]||x[0]<=-bound||x[1]>=bound)reject('Precision interval magnitude limit (2^400).');return x};
 const from=(a,b=a)=>{a=decimals(a);b=decimals(b);if(compare(a,b)>0n)reject('Reversed exact decimal interval.');return ck([floor(a[0]*S,a[1]),ceil(b[0]*S,b[1])])};
 const neg=a=>[-a[1],-a[0]],add=(a,b)=>ck([a[0]+b[0],a[1]+b[1]]),sub=(a,b)=>add(a,neg(b));
 const mul=(a,b)=>{const q=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return ck([floor(min(...q),S),ceil(max(...q),S)])};
 const div=(a,b)=>{if(b[0]<=0n&&b[1]>=0n)reject('Possible zero denominator.');const q=a.flatMap(x=>b.map(y=>[floor(x*S,y),ceil(x*S,y)]));return ck([min(...q.map(x=>x[0])),max(...q.map(x=>x[1]))])};
 const abs=a=>a[0]>=0n?a:a[1]<=0n?neg(a):[0n,max(-a[0],a[1])];
 function pow(a,n){
  if(!Number.isSafeInteger(n)||Math.abs(n)>128)reject('Use fixed integer powers from -128 to 128.');
  if(n===0){if(a[0]<=0n&&a[1]>=0n)reject('Possible zero to zero power.');return O;}
  if(n<0)return div(O,pow(a,-n));
  if(n===1)return a;
  // Power of each endpoint with outward rounding; use monotonicity and 0 for
  // even positive powers crossing zero (not repeated dependency products).
  const endpoint=x=>{let k=n,r=O,b=[x,x];while(k>0){if(k%2)r=mul(r,b);k=Math.floor(k/2);if(k)b=mul(b,b)}return r};
  const l=endpoint(a[0]),h=endpoint(a[1]);return ck([n%2?l[0]:(a[0]<=0n&&a[1]>=0n?0n:min(l[0],h[0])),max(l[1],h[1])]);
 }
 // exp of one nonnegative fixed-point endpoint. Range reduction to x/2^m
 // <= 1/8. Taylor sum through term j includes the remainder in [0,2*next].
 // Since every later ratio <=1/8, the geometric tail bound is valid.
 const cache=new Map();
 function expPoint(x){
  const old=cache.get(x);if(old)return old;
  if(x< -64n*S||x>64n*S)reject('Validated exponential argument outside [-64,64].');
  if(x===0n)return O;
  if(x<0n)return div(O,expPoint(-x));
  let m=0,q=1n;while(x*8n>S*q){q*=2n;m++}
  const r=[floor(x,q),ceil(x,q)];
  let term=O,sum=O,done=false;
  for(let j=1;j<=512;j++){
   term=mul(term,r);term=[floor(term[0],BigInt(j)),ceil(term[1],BigInt(j))];
   sum=add(sum,term);
   const next=mul(term,r),upper=ceil(next[1],BigInt(j+1));
   if(upper<=2n){sum=ck([sum[0],sum[1]+2n*upper]);done=true;break;}
  }
  if(!done)reject('Exponential series work limit.');
  for(let j=0;j<m;j++)sum=mul(sum,sum);
  if(cache.size>=128)cache.clear();cache.set(x,sum);return sum;
 }
 function exp(a){const lo=expPoint(a[0]),hi=expPoint(a[1]);return ck([lo[0],hi[1]])}
 function rounded(a){
  const l=number([a[0],S]),h=number([a[1],S]);
  if(l!==h||(l===0&&(a[0]!==0n||a[1]!==0n)))reject('Interval does not determine one non-underflowing binary64 value.');
  return l===0?0:l;
 }
 const report=a=>{let numeric=null;try{numeric=numericEnclosure([[a[0],S],[a[1],S]])}catch{}let value=null;try{value=rounded(a)}catch{}
  return {lowerNumerator:String(a[0]),upperNumerator:String(a[1]),denominator:String(S),lower:numeric?.[0]??null,upper:numeric?.[1]??null,rounded:value,sign:a[0]>0n?'strictly-positive':a[1]<0n?'strictly-negative':a[0]===0n&&a[1]===0n?'zero':'undetermined-or-nonstrict'}};
 return {S,Z,O,T,from,ck,neg,add,sub,mul,div,abs,pow,exp,rounded,report};
}
const contexts=new Map();
const precisionContext=bits=>{if(!contexts.has(bits))contexts.set(bits,context(bits));return contexts.get(bits)};
const precedence={'+':1,'-':1,'*':2,'/':2,'^':4};
function parse(source){
 if(typeof source!=='string'||!source.trim()||source.length>512)reject('Expected expression up to 512 characters.');
 const tokens=[];for(let pos=0;pos<source.length;){if(/\s/.test(source[pos])){pos++;continue}
  const m=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|^[A-Za-z][A-Za-z0-9_]*|^[+\-*/^()]/.exec(source.slice(pos));if(!m)reject('Invalid precision expression token at '+pos);tokens.push(m[0]);pos+=m[0].length}
 if(tokens.length>256)reject('Precision token limit.');
 let i=0;const names=new Set();
 const group=()=>{const a=expr(0);if(tokens[i++]!==')')reject('Expected )');return a};
 function atom(){
  const t=tokens[i++];if(t==='(')return group();if(t==='+'||t==='-'){const a=expr(3);return t==='+'?a:{op:'neg',a}}
  if(t&&/^[0-9.]/.test(t))return {op:'literal',value:decimal(t)};
  if(!t||!/^[A-Za-z]/.test(t))reject('Expected decimal, variable or supported function.');
  if(t==='exp'||t==='abs'){if(tokens[i++]!=='(')reject('Expected function argument');return {op:t,a:group()}}
  if(/^(?:pi|e|sin|cos|tan|log|sqrt|cbrt|asin|acos|atan|sinh|cosh|tanh|nan|infinity)$/i.test(t))reject('Unsupported validated precision function or constant: '+t);
  names.add(t);return {op:'var',name:t};
 }
 function expr(m){let a=atom();while(Object.hasOwn(precedence,tokens[i])&&precedence[tokens[i]]>=m){const op=tokens[i++],b=expr(precedence[op]+(op==='^'?0:1));a={op,a,b}}return a}
 const ast=expr(0);if(i!==tokens.length)reject('Unexpected token: '+tokens[i]);
 function expInt(b){if(b.op==='neg')return -expInt(b.a);if(b.op!=='literal'||b.value[1]!==1n||b.value[0]< -128n||b.value[0]>128n)reject('Only fixed literal integer exponents are supported.');return Number(b.value[0])}
 function validate(x){if(x.op==='^')x.n=expInt(x.b);if(x.a)validate(x.a);if(x.b)validate(x.b)}
 validate(ast);return {ast,names:[...names].sort()};
}
export function compilePrecision(source){
 const {ast,names}=parse(source);
 function evalJet(node,c,bindings,order){
  const {Z,O,T,mul,div,add,sub,neg,pow,exp,abs}=c;
    const scale=(x,n)=>mul(x,c.from(n));
  const compose=(a,v,d,dd)=>[v,order?mul(d,a[1]):Z,order===2?add(mul(dd,pow(a[1],2)),mul(d,a[2])):Z];
  const prod=(a,b)=>[mul(a[0],b[0]),order?add(mul(a[1],b[0]),mul(a[0],b[1])):Z,order===2?add(add(mul(a[2],b[0]),scale(mul(a[1],b[1]),2)),mul(a[0],b[2])):Z];
  const inv=a=>{const v=div(O,a[0]);if(!order)return [v,Z,Z];return compose(a,v,neg(pow(v,2)),order===2?scale(pow(v,3),2):Z)};
  if(node.op==='literal')return [c.from(node.value),Z,Z];
  if(node.op==='var')return bindings[node.name];
  const a=evalJet(node.a,c,bindings,order),x=a[0];
  if(node.op==='neg')return a.map(neg);
  if(node.op==='exp'){const v=exp(x);return compose(a,v,v,v)}
  if(node.op==='abs'){if(order&&x[0]<=0n&&x[1]>=0n)reject('Absolute value may not be differentiable.');return [abs(x),x[1]<0n?neg(a[1]):a[1],x[1]<0n?neg(a[2]):a[2]]}
  if(node.op==='^'){
   const n=node.n,v=pow(x,n);if(!order||n===0)return [v,Z,Z];if(n===1)return a;
   return compose(a,v,scale(pow(x,n-1),n),order===2?(n===2?T:scale(pow(x,n-2),n*(n-1))):Z);
  }
  const b=evalJet(node.b,c,bindings,order);
  if(node.op==='+')return a.map((v,i)=>add(v,b[i]));if(node.op==='-')return a.map((v,i)=>sub(v,b[i]));
  if(node.op==='*')return prod(a,b);if(node.op==='/')return prod(a,inv(b));reject('Unsupported operation.');
 }
 function vars(v){if(!record(v)||Object.keys(v).length!==names.length||names.some(n=>!Object.hasOwn(v,n)))reject('Supply exactly the named bindings: '+names.join(', '));}
 const build=(c,v,kind,key)=>{vars(v);const b=Object.create(null);
  for(const name of names){
   const x=v[name];
   if(kind==='line'||kind==='box'){if(!dense(x)||x.length!==2)reject('Expected two decimal endpoints for '+name);const [l,h]=x;
    if(kind==='box')b[name]=[c.from(l,h),c.Z,c.Z];
    else {const a=c.from(l),d=c.from(h);b[name]=[c.ck([min(a[0],d[0]),max(a[1],d[1])]),c.sub(d,a),c.Z];}
   }else b[name]=[c.from(x),name===key?c.O:c.Z,c.Z];
  }return b};
 return {variables:names,
  box(v,bits=320){const c=precisionContext(bits),r=evalJet(ast,c,build(c,v,'box'),0)[0];return c.report(r)},
  point(v,bits=320){const c=precisionContext(bits);return c.report(evalJet(ast,c,build(c,v,'point'),0)[0])},
  partials(v,keys=names,bits=320){if(!dense(keys)||keys.length>32||keys.some(k=>typeof k!=='string')||new Set(keys).size!==keys.length)reject('Invalid derivative keys.');
   const c=precisionContext(bits),base=evalJet(ast,c,build(c,v,'point'),0)[0],partials=Object.create(null);
   for(const k of keys)partials[k]=names.includes(k)?c.report(evalJet(ast,c,build(c,v,'point',k),1)[1]):c.report(c.Z);
   return {value:c.report(base),partials};
  },
  line(v,bits=96){
   // All bindings share one affine parameter s in [0,1]. Bound f''(s) on
   // the entire path; |f(s)-linear interpolant| <= sup|f''|/8.
   const c=precisionContext(bits),b=build(c,v,'line'),jet=evalJet(ast,c,b,2),v0=Object.fromEntries(names.map(n=>[n,v[n][0]])),v1=Object.fromEntries(names.map(n=>[n,v[n][1]]));
   const a=evalJet(ast,c,build(c,v0,'point'),0)[0],z=evalJet(ast,c,build(c,v1,'point'),0)[0];
   const delta=ceil(max(-jet[2][0],jet[2][1]),8n);
   const bound=c.ck([max(jet[0][0],min(a[0],z[0])-delta),min(jet[0][1],max(a[1],z[1])+delta)]);
   return {...c.report(bound),secondDerivative:c.report(jet[2]),linearDeviation:c.report([0n,delta])};
  }
 };
}
// Public safe JSON interface: decimal strings preserve quantities which
// cannot be faithfully entered as a binary64 number.
export function precisionEnclosure(spec){
 try{
  if(!record(spec)||Object.keys(spec).some(k=>!['expression','bindings','kind','bits','keys'].includes(k)))reject('Invalid precision enclosure settings.');
  const e=compilePrecision(spec.expression),bits=spec.bits??320,kind=spec.kind??'point';
  if(!record(spec.bindings))reject('Expected binding object.');
  const valid=x=>typeof x==='string'||typeof x==='number'&&Number.isFinite(x);
  if(Object.values(spec.bindings).some(v=>kind==='box'||kind==='line'?!dense(v)||v.length!==2||!v.every(valid):!valid(v)))reject('Invalid decimal bindings.');
  let result;
  if(kind==='point')result=e.point(spec.bindings,bits);else if(kind==='box')result=e.box(spec.bindings,bits);else if(kind==='line')result=e.line(spec.bindings,bits);else if(kind==='partials')result=e.partials(spec.bindings,spec.keys??e.variables,bits);else reject('Unknown precision calculation kind.');
  return {ok:true,kind,bits,result};
 }catch(err){return {ok:false,reason:String(err?.message||err)}}
}
