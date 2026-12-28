// Canonical rational pairs, with a bound on each reduced component.
const bound = 1n << 16384n;
function guard(a) {
  if (a >= bound || a <= -bound) throw Error('Exact arithmetic size limit');
  return a;
}
export function rat(a, b=1n) {
  if (!b) throw Error('Division by zero');
  if (b<0n) { a=-a; b=-b; }
  if (b===1n) return [guard(a),1n];
  let g=a<0n?-a:a, t=b;
  while (t) [g,t]=[t,g%t];
  return [guard(a/g),guard(b/g)];
}
export function decimal(s) {
  if (typeof s!=='string'||s.length>512||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))
    throw Error('Expected decimal');
  const [m,e='0']=s.toLowerCase().split('e'), p=Number(e);
  if (!Number.isSafeInteger(p)||Math.abs(p)>2000) throw Error('Decimal exponent limit');
  const [a,b='']=m.split('.'), n=BigInt(a+b), k=p-b.length;
  return k>=0 ? rat(n*10n**BigInt(k)) : rat(n,10n**BigInt(-k));
}
function power(base,k) {
  let r=1n;
  while(k) {
    if(k&1n) r=guard(r*base);
    k >>= 1n;
    if(k) base=guard(base*base);
  }
  return r;
}
export function op(sign,[a,b],[c,d]) {
  switch(sign) {
    case '+': return rat(a*d+c*b,b*d);
    case '-': return rat(a*d-c*b,b*d);
    case '*': return rat(a*c,b*d);
    case '/': return rat(a*d,b*c);
    case '^': {
      if(d!==1n||c>2000n||c< -2000n) throw Error('Exact power requires bounded integer exponent');
      if(a===0n&&c===0n) throw Error('0^0 requires convention');
      const k=c<0n?-c:c;
      return c<0n?rat(power(b,k),power(a,k)):rat(power(a,k),power(b,k));
    }
    default: throw Error('Unknown operation');
  }
}
// Round once to binary64, including halfway cases and subnormal spacing.
// Rounding the numerator and denominator separately can give infinity/infinity.
export function number([a,b]) {
  const sign=a<0n?-1:1;
  if(a<0n) a=-a;
  if(a<=9007199254740991n && b<=9007199254740991n) return sign*Number(a)/Number(b);
  if(!a) return 0;
  let e=a.toString(2).length-b.toString(2).length;
  if((e>=0?a<(b<<BigInt(e)):(a<<BigInt(-e))<b)) --e;
  if(e>1023||e< -1075) throw Error('Numerical overflow or underflow');
  const shift=Math.max(-1074,e-52);
  if(shift<0) a <<= BigInt(-shift);
  else b <<= BigInt(shift);
  let q=a/b;
  const twice=2n*(a%b);
  if(twice>b || (twice===b && (q&1n))) ++q;
  const v=Number(q)*2**shift;
  if(!Number.isFinite(v)||!v) throw Error('Numerical overflow or underflow');
  return sign*v;
}

// Reject conversions that quietly alter an entered decimal (including
// underflow to zero). Trailing zeroes and equivalent exponents are allowed.
export function representable(text) {
  try {
    const x=Number(text);
    if(!Number.isFinite(x))return false;
    const [a,b]=decimal(text),[c,d]=decimal(String(x));
    return a===c&&b===d;
  } catch {return false}
}
