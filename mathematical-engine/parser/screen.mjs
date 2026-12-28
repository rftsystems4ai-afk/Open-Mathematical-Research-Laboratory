// Conservative domain screening for drawing and quadrature. Floating-point
// ranges can overestimate dependencies. This is not certified interval arithmetic.
const hull=values=>values.every(Number.isFinite)?[Math.min(...values),Math.max(...values)]:null;
const contains=(lo,hi,origin,period)=>Math.ceil((lo-origin)/period)<=Math.floor((hi-origin)/period);
export function range(name,a,b) {
  if(!a||b===null) return null;
  const [l,h]=a;
  if(!b) {
    if(name==='neg') return [-h,-l];
    if(name==='abs') return hull([Math.abs(l),Math.abs(h),l<=0&&h>=0?0:Math.abs(l)]);
    if(name==='tan'&&contains(l,h,Math.PI/2,Math.PI)) return null;
    if(name==='sin'||name==='cos'){
      const t=name==='sin'?Math.PI/2:0;
      const v=[Math[name](l),Math[name](h)];
      if(contains(l,h,t,2*Math.PI))v.push(1);
      if(contains(l,h,t+Math.PI,2*Math.PI))v.push(-1);
      return hull(v);
    }
    return hull([Math[name](l),Math[name](h),name==='cosh'&&l<=0&&h>=0?1:Math[name](l)]);
  }
  const [p,q]=b;
  if(name==='+') return hull([l+p,h+q]);
  if(name==='-') return hull([l-q,h-p]);
  if(name==='*') return hull([l*p,l*q,h*p,h*q]);
  if(name==='/') return p<=0&&q>=0?null:hull([l/p,l/q,h/p,h/q]);
  if(l<0&&(p!==q||!Number.isInteger(p))) return null;
  if(l<=0&&h>=0&&p<=0)return null;
  const v=[l**p,h**p,l**q,h**q];
  if(l<=0&&h>=0)v.push(0);
  return hull(v);
}
