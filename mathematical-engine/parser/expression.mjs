// Rational subexpressions use decimal literals and the round-trip decimal
// spelling of each numeric binding. Functions and non-integer powers are approximate.
import {decimal, op, number} from './arithmetic.mjs';

import {range} from './screen.mjs';
import {exactRange,rationalBounds,numericEnclosure,compareRationals,rationalText} from './exact-range.mjs';
const prec={'+':1,'-':1,'*':2,'/':2,'^':4};
// Preserve rational multiples of pi until a function or a mixed sum needs a number.
const isPi=x=>x!==null&&typeof x==='object'&&Object.hasOwn(x,'pi');
function approx(x){
  if(isPi(x))return number(x.pi)*Math.PI;
  return Array.isArray(x)?number(x):x;
}
function negate(x){
  if(isPi(x))return {pi:negate(x.pi)};
  return Array.isArray(x)?[-x[0],x[1]]:-x;
}
function checked(x) {
  if(!Number.isFinite(approx(x))) throw Error('Nonfinite intermediate or outside real domain');
  return x;
}
function trig(name,x) {
  // Argument rounding grows with |x|. Withhold unresolved zeroes and poles.
  const uncertainty=8*Number.EPSILON*Math.abs(x);
  if(uncertainty>=0.25 || (name!=='cos'&&x!==0&&Math.abs(Math.sin(x))<=uncertainty)
      || (name!=='sin'&&Math.abs(Math.cos(x))<=uncertainty))
    throw Error('Trigonometric value unresolved near a zero or pole');
  return Math[name](x);
}
const funcs=new Set(['sin','cos','tan','exp','log','sqrt','cbrt','abs','asin','acos','atan','sinh','cosh','tanh']);
function call(name,arg) {
  if(isPi(arg)&&['sin','cos','tan'].includes(name)){
    const [a,b]=arg.pi;
    if((2n*a)%b===0n){
      const k=Number(((2n*a/b)%4n+4n)%4n);
      if(name==='tan'&&k%2)throw Error('Tangent pole');
      return [BigInt(name==='sin'?[0,1,0,-1][k]:name==='cos'?[1,0,-1,0][k]:0),1n];
    }
  }
  if(name==='abs'&&Array.isArray(arg)) return [arg[0]<0n?-arg[0]:arg[0],arg[1]];
  const x=approx(arg);
  if(['sin','cos','tan'].includes(name)) return trig(name,x);
  if(Array.isArray(arg)) {
    const [a,b]=arg;
    if((name==='acos'||name==='asin')&&(a>b||a< -b)) throw Error('Outside real domain');
    if((name==='log'||name==='acos')&&x===1&&a!==b) throw Error('Argument too close to one');
  }
  const y=checked(Math[name](x));
  if(name==='sqrt'&&Array.isArray(arg)&&Number.isSafeInteger(y)&&BigInt(y)**2n*arg[1]===arg[0])return [BigInt(y),1n];
  if(name==='exp'&&y===0) throw Error('Exponential underflow');
  return y;
}
function binary(sign,a,b) {
  const rational=Array.isArray(b);
  if(isPi(a)&&isPi(b)){
    if(sign==='/')return checked(op('/',a.pi,b.pi));
    if(sign==='+'||sign==='-')return checked({pi:op(sign,a.pi,b.pi)});
  }
  if(isPi(a)&&rational&&(sign==='*'||sign==='/'))return checked({pi:op(sign,a.pi,b)});
  if(isPi(b)&&Array.isArray(a)&&sign==='*')return checked({pi:op('*',a,b.pi)});
  if(Array.isArray(a)&&rational&&(sign!=='^'||b[1]===1n))
    return checked(op(sign,a,b));
  const x=approx(a), y=approx(b);
  if(sign==='^') {
    if(x===0&&y===0) throw Error('0^0 requires convention');
    if(x<0&&((rational&&b[1]!==1n)||!Number.isSafeInteger(y))) throw Error('Unresolved real power');
  }
  const z=checked(sign==='+'?x+y:sign==='-'?x-y:sign==='*'?x*y:sign==='/'?x/y:x**y);
  if((sign==='+'||sign==='-')&&x!==0&&y!==0&&
     Math.abs(z)<=1e-9*Math.max(Math.abs(x),Math.abs(y)))
    throw Error('Unresolved cancellation in approximate arithmetic');
  if(z===0&&x!==0&&(sign==='/'||sign==='^'||(sign==='*'&&y!==0))) throw Error('Numerical underflow');
  return z;
}
// Numeric chain-rule helpers. Neither transcendental point values nor these
// derivatives are interval certificates. Refuse unresolved cancellation and
// nonzero products/quotients that disappear in binary64.
const finiteDerivative=x=>{if(!Number.isFinite(x))throw Error('Nonfinite smooth derivative intermediate.');return x};
function dmul(a,b){const r=finiteDerivative(a*b);if(r===0&&a!==0&&b!==0)throw Error('Smooth derivative product underflow.');return r;}
function ddiv(a,b){if(b===0)throw Error('Smooth derivative division by zero.');const r=finiteDerivative(a/b);if(r===0&&a!==0)throw Error('Smooth derivative quotient underflow.');return r;}
function dadd(a,b){const r=finiteDerivative(a+b);if(a!==0&&b!==0&&Math.sign(a)!==Math.sign(b)&&Math.abs(r)<=1e-9*Math.max(Math.abs(a),Math.abs(b)))throw Error('Unresolved cancellation in smooth derivative.');return r;}
function dpow(a,b){const r=finiteDerivative(a**b);if(r===0&&a!==0)throw Error('Smooth derivative power underflow.');return r;}
function checkedTrigChain(raw,value){
 if(Array.isArray(value))return;
 const x=approx(raw),v=approx(value);
 if(x!==0&&Math.abs(v)<=1e4*Number.EPSILON*Math.abs(x))throw Error('Trigonometric chain value unresolved near zero.');
}
function unaryDerivative(name,raw,value,da){
 const x=approx(raw);let f;
 if(['sin','cos','tan'].includes(name))checkedTrigChain(raw,value);
 switch(name){
  case 'neg':return -da;
  case 'abs':if(x===0)throw Error('Absolute value at zero: differentiability not established.');return x<0?-da:da;
  case 'exp':f=approx(value);break;
  case 'sin':{const c=call('cos',raw);checkedTrigChain(raw,c);f=approx(c);break;}
  case 'cos':{const c=call('sin',raw);checkedTrigChain(raw,c);f=-approx(c);break;}
  case 'tan':{const c=approx(call('cos',raw));f=ddiv(1,dmul(c,c));break;}
  case 'sinh':f=approx(call('cosh',raw));break;
  case 'cosh':f=approx(call('sinh',raw));break;
  case 'tanh':{const q=Math.exp(-2*Math.abs(x));if(q===0)throw Error('Tanh derivative underflow.');f=ddiv(4*q,(1+q)**2);break;}
  case 'log':if(!(x>0))throw Error('Log derivative requires positive argument.');if(Math.abs(x-1)<=1e-8&&(!Array.isArray(raw)||raw[0]!==raw[1]))throw Error('Log chain value unresolved near unit argument.');f=ddiv(1,x);break;
  case 'sqrt':if(!(x>0))throw Error('Square root derivative requires strictly positive argument.');f=ddiv(0.5,Math.sqrt(x));break;
  case 'cbrt':if(x===0)throw Error('Cube root derivative at zero is unresolved.');f=ddiv(1,dmul(3,dmul(Math.cbrt(x),Math.cbrt(x))));break;
  case 'asin':case 'acos':if(!(Math.abs(x)<1))throw Error('Inverse trig derivative requires argument strictly between -1 and 1.');if(1-Math.abs(x)<=1e-8)throw Error('Inverse trig chain derivative unresolved near endpoint.');f=ddiv(name==='asin'?1:-1,Math.sqrt((1-x)*(1+x)));break;
  case 'atan':if(Math.abs(x)>1){const q=ddiv(1,x);f=ddiv(dmul(q,q),1+q*q);}else f=ddiv(1,1+x*x);break;
  default:throw Error('Unsupported smooth derivative operation.');
 }
 return dmul(f,da);
}
function binaryDerivative(name,rawA,rawB,value,da,db,fixedExponent){
 const a=approx(rawA),b=approx(rawB),y=approx(value);
 switch(name){
  case '+':return dadd(da,db);
  case '-':return dadd(da,-db);
  case '*':return dadd(dmul(da,b),dmul(a,db));
  case '/':if(b===0)throw Error('Quotient derivative outside domain.');return ddiv(dadd(da,-dmul(y,db)),b);
  case '^':{
   // A variable or noninteger exponent requires a positive base on an open neighborhood.
   const integer=fixedExponent&&Array.isArray(rawB)&&rawB[1]===1n&&Number.isSafeInteger(b);
   if(integer){
    if(b===0){if(a===0)throw Error('Zero to zero power has no established derivative.');return 0;}
    if(b===1)return da;
    if(a===0){if(b<=0)throw Error('Nonpositive power at zero.');return 0;}
    // Use the evaluated power to avoid forming exponent n-1 at resource limits.
    return dmul(dmul(b,ddiv(y,a)),da);
   }
   if(!(a>0))throw Error('General real power derivative requires a strictly positive base.');
   if(db!==0&&Math.abs(a-1)<=1e-8&&(!Array.isArray(rawA)||rawA[0]!==rawA[1]))throw Error('General exponent derivative unresolved near unit base.');
   const left=dmul(db,Math.log(a)),right=dmul(b,ddiv(da,a));return dmul(y,dadd(left,right));
  }
  default:throw Error('Unsupported smooth derivative operation.');
 }
}
const zeroR=[0n,1n],oneR=[1n,1n];
const fixed=(value,rationalProof=Array.isArray(value))=>Object.assign(()=>value,{fixed:true,rationalProof,dependencies:new Set(),smoothDual:()=>[value,0],...(rationalProof&&Array.isArray(value)?{exactDual:()=>[value,zeroR]}:{}),bounds:()=>Array.isArray(value)?numericEnclosure([value,value]):[approx(value),approx(value)],...(Array.isArray(value)?{exactBounds:()=>[value,value]}:{})});
function combine(name,f,...args) {
  const run=v=>f(...args.map(a=>a(v)));
  const rationalOp=['neg','abs','+','-','*','/'].includes(name)
    ||(name==='^'&&args[1].fixed&&Array.isArray(args[1]())&&args[1]()[1]===1n);
  const rationalProof=rationalOp&&args.every(a=>a.rationalProof);
  if(args.every(a=>a.fixed))return fixed(run(),rationalProof);
  run.rationalProof=rationalProof;
  run.dependencies=new Set(args.flatMap(a=>[...a.dependencies]));
  if(rationalProof&&args.every(a=>a.exactDual))run.exactDual=(v,key,structural=false)=>{
    if(structural&&!run.dependencies.has(key))return [run(v),zeroR];
    const children=args.map(a=>a.exactDual(v,key,structural)),[a,da]=children[0], [b,db]=children[1]??[null,null];
    const val=run(v);
    if(!Array.isArray(val))throw Error('A nonrational derivative operation is unresolved.');
    let derivative;
    switch(name){
      case 'neg':derivative=negate(da);break;
      case 'abs':if(a[0]===0n)throw Error('Absolute value at zero: differentiability not established.');derivative=a[0]<0n?negate(da):da;break;
      case '+':case '-':derivative=op(name,da,db);break;
      case '*':derivative=op('+',op('*',da,b),op('*',a,db));break;
      case '/':derivative=op('/',op('-',op('*',da,b),op('*',a,db)),op('*',b,b));break;
      case '^':if(b[1]!==1n||db[0]!==0n)throw Error('Nonconstant integer exponent is unresolved.');
        if(b[0]===0n)derivative=zeroR;
        else if(b[0]===1n)derivative=da;
        else derivative=op('*',op('*',b,op('^',a,[b[0]-1n,1n])),da);
        break;
      default:throw Error('Unsupported exact derivative operation.');
    }
    return [val,derivative];
  };
  // Evaluate each supported rational subtree exactly before crossing into a
  // numeric chain. Avoid silently replacing exact cancellations by floating error.
  run.smoothDual=(v,key)=>{
    // Structural independence means the function is constant in this coordinate,
    // even when a chain factor (e.g. cos derivative at a time-only argument)
    // would be numerically unresolved. Still evaluate the subtree value/domain.
    if(!run.dependencies.has(key))return [run(v),0];
    if(run.exactDual){const [a,d]=run.exactDual(v,key,true);return [a,number(d)];}
    const children=args.map(a=>a.smoothDual(v,key)),[a,da]=children[0], [b,db]=children[1]??[null,null];
    const val=f(...children.map(c=>c[0]));
    const d=args.length===1?unaryDerivative(name,a,val,da):binaryDerivative(name,a,b,val,da,db,!!args[1].fixed);
    return [val,finiteDerivative(d)];
  };
  if(rationalOp&&args.every(a=>a.exactBounds)){
    run.exactBounds=v=>{
      const r=exactRange(name,...args.map(a=>a.exactBounds(v)));
      // Do not hide a possible unrepresentable intermediate by later cancellation.
      if(r){number(r[0]);number(r[1]);}
      return r;
    };
    run.bounds=v=>numericEnclosure(run.exactBounds(v));
  }else run.bounds=v=>range(name,...args.map(a=>a.bounds(v)));
  return run;
}
export function compile(source) {
  if(typeof source!=='string'||source.length>512) throw Error('Expression exceeds input limit');
  const tokens=[], vars=new Set();
  for(let pos=0;pos<source.length;) {
    if(/\s/.test(source[pos])) {pos++;continue}
    const m=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|^[A-Za-z][A-Za-z0-9_]*|^[+\-*/^()]/.exec(source.slice(pos));
    if(!m) throw Error('Invalid token at '+pos);
    tokens.push(m[0]); pos+=m[0].length;
  }
  if(tokens.length>256) throw Error('Too many tokens');
  let i=0;
  function group() {
    const a=expr(0);
    if(tokens[i++]!==')') throw Error('Expected )');
    return a;
  }
  function atom() {
    const t=tokens[i++];
    if(t==='(') return group();
    if(t==='+'||t==='-') {
      const a=expr(3);
      return t==='+'?a:combine('neg',negate,a);
    }
    if(t&&/^[0-9.]/.test(t)) return fixed(checked(decimal(t)));
    if(!t||!/^[A-Za-z]/.test(t)) throw Error('Expected expression');
    if(t==='pi'||t==='e') return fixed(t==='pi'?{pi:[1n,1n]}:Math.E);
    if(funcs.has(t)) {
      if(tokens[i++]!=='(') throw Error('Expected function argument');
      return combine(t,x=>call(t,x),group());
    }
    if(/^(infinity|nan)$/i.test(t)) throw Error('Nonfinite constant');
    vars.add(t);
    return Object.assign(v=>v[t],{rationalProof:true,dependencies:new Set([t]),exactDual:(v,key)=>[v[t],key===t?oneR:zeroR],smoothDual:(v,key)=>[v[t],key===t?1:0],bounds:v=>Object.hasOwn(v,t)?numericEnclosure(rationalBounds(v[t])):null,exactBounds:v=>Object.hasOwn(v,t)?rationalBounds(v[t]):null});
  }
  function expr(min) {
    let a=atom();
    while(Object.hasOwn(prec,tokens[i])&&prec[tokens[i]]>=min) {
      const sign=tokens[i++], b=expr(prec[sign]+(sign==='^'?0:1));
      a=combine(sign,(x,y)=>binary(sign,x,y),a,b);
    }
    return a;
  }
  const fn=expr(0);
  if(i!==tokens.length) throw Error('Unexpected token: '+tokens[i]);
  const names=[...vars].sort(), value=fn.fixed?fn():null;
  return {variables:[...names],exactValue:Array.isArray(value)?value[1]===1n?String(value[0]):value.join('/'):null,
    screen(v) {
      try{return names.every(k=>Object.hasOwn(v,k)&&Array.isArray(v[k])&&v[k].length===2&&v[k].every(Number.isFinite)&&v[k][0]<=v[k][1])&&fn.bounds(v)!==null}catch{return false}
    },
    // Numeric range estimate for resolution guards, not a certified mixed
    // transcendental interval. Fully rational syntax uses exact endpoints
    // internally and directed binary64 conversion.
    rangeEstimate(v={}) {
      try{
        if(!v||typeof v!=='object'||!names.every(k=>Object.hasOwn(v,k)&&Array.isArray(v[k])&&v[k].length===2&&Array.from(v[k]).every(Number.isFinite)&&v[k][0]<=v[k][1]))throw Error('Invalid numeric interval bindings.');
        const f=fn.bounds(v);
        if(!f||f.length!==2||!f.every(Number.isFinite)||f[0]>f[1])throw Error('A finite range could not be established by the screening method.');
        return {ok:true,lower:f[0],upper:f[1],exactRational:!!(fn.rationalProof&&fn.exactBounds)};
      }catch(e){return {ok:false,reason:String(e?.message||e)}}
    },

    // Unlike screen(), this is an exact-arithmetic mathematical enclosure
    // over a closed real box, never a result of floating-point range screening.
    // Syntax containing any approximate/transcendental operation is excluded,
    // even if special-case constant evaluation happens to yield a rational.
    exactEnclosure(v={}) {
      if(!fn.rationalProof||!fn.exactBounds)return {ok:false,reason:'Only rational expressions with fixed integer powers and abs are supported.'};
      try {
        if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==names.length)
          throw Error('Supply exactly one closed interval for every named variable.');
        const bindings=Object.create(null);
        const box=Object.create(null);
        for(const name of names){
          const xs=v[name];
          if(!Object.hasOwn(v,name)||!Array.isArray(xs)||xs.length!==2||!Object.hasOwn(xs,0)||!Object.hasOwn(xs,1))
            throw Error('Missing two endpoints for '+name+'.');
          const text=xs.map(x=>{
            if(typeof x==='number'&&Number.isFinite(x))return String(x);
            if(typeof x==='string')return x;
            throw Error('Endpoints must be finite numbers or exact decimal strings.');
          });
          const r=rationalBounds(text);
          if(compareRationals(r[0],r[1])>0)throw Error('Reversed interval for '+name+'.');
          if(!numericEnclosure(r))throw Error('Box endpoint cannot be enclosed by finite binary64 values.');
          bindings[name]=text;
          box[name]=r.map(rationalText);
        }
        const r=fn.exactBounds(bindings);
        if(!r)return {ok:false,reason:'Domain could not be established on the whole box (possible zero denominator or zero base with nonpositive power; interval dependency can overestimate).'};
        const f=numericEnclosure(r);
        if(!f)return {ok:false,reason:'Exact interval cannot be enclosed by finite binary64 endpoints.'};
        const [a,b]=r.map(q=>q[0]<0n?-1:q[0]>0n?1:0);
        const sign=a>0?'strictly-positive':b<0?'strictly-negative':a===0&&b===0?'zero':a===0?'nonnegative':b===0?'nonpositive':'undetermined';
        return {ok:true,exactLower:rationalText(r[0]),exactUpper:rationalText(r[1]),lower:f[0],upper:f[1],sign,box};
      } catch(e) {return {ok:false,reason:'Enclosure withheld: '+String(e?.message||e)}}
    },
    // Exact forward differentiation of supported rational syntax at decimal
    // rational bindings. This returns internal rational pairs for graph Jacobian
    // assembly; no general symbolic or transcendental derivative is claimed.
    exactPartials(v={},keys=names) {
      if(!fn.rationalProof||!fn.exactDual)return {ok:false,unsupported:true,reason:'Exact derivative requires supported rational syntax.'};
      try{
        if(!Array.isArray(keys)||keys.length<1||keys.length>32||Array.from(keys).some(k=>typeof k!=='string')||new Set(keys).size!==keys.length)throw Error('Invalid derivative coordinate list.');
        const bindings=Object.create(null);
        for(const name of names){if(!Object.hasOwn(v,name)||!Number.isFinite(v[name]))throw Error('Missing finite variable: '+name);bindings[name]=decimal(String(v[name]));}
        const partials=Object.create(null);
        for(const key of keys){const [,d]=fn.exactDual(bindings,key);partials[key]=d;}
        return {ok:true,partials};
      }catch(e){return {ok:false,reason:String(e?.message||e)};}
    },
    // Point derivative only. Exact rational operations retain an outward binary64
    // enclosure; transcendental operations are local numerical chain-rule results.
    smoothPartials(v={},keys=names) {
      try{
        if(!Array.isArray(keys)||keys.length<1||keys.length>32||Array.from(keys).some(k=>typeof k!=='string')||new Set(keys).size!==keys.length)throw Error('Invalid derivative coordinate list.');
        const bindings=Object.create(null);
        for(const name of names){if(!Object.hasOwn(v,name)||!Number.isFinite(v[name]))throw Error('Missing finite variable: '+name);bindings[name]=decimal(String(v[name]));}
        const partials=Object.create(null),lower=Object.create(null),upper=Object.create(null);
        let value;
        const exact=fn.rationalProof&&fn.exactDual;
        for(const key of keys){
          if(exact){const [a,d]=fn.dependencies.has(key)?fn.exactDual(bindings,key,true):[fn(bindings),zeroR],enclosure=numericEnclosure([d,d]);if(!enclosure)throw Error('Derivative is outside finite numeric enclosure.');value=approx(a);partials[key]=number(d);[lower[key],upper[key]]=enclosure;}
          else {const [a,d]=fn.smoothDual(bindings,key);value=approx(a);partials[key]=finiteDerivative(d);}
        }
        return exact?{ok:true,partials,value,method:'exact-rational',lower,upper}:{ok:true,partials,value,method:'numeric-chain-rule'};
      }catch(e){return {ok:false,reason:String(e?.message||e)};}
    },
    evaluate(v={}) {
      if(fn.fixed) return approx(value);
      const bindings=Object.create(null);
      for(const name of names) {
        if(!Object.hasOwn(v,name)||!Number.isFinite(v[name])) throw Error('Missing finite variable: '+name);
        bindings[name]=decimal(String(v[name]));
      }
      return approx(fn(bindings));
    }};
}
