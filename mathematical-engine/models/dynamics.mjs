import {validate} from './grid.mjs';
export const odeGrid={initial:[0,10,10],rate:[0,1,10],duration:[1,6],steps:[6,120]};
export function ode(s){
  validate(s,odeGrid,{model:['growth','decay','logistic','relax']});
  const {model,initial:y0,rate:r,duration:T,steps:n}=s;
  const [formula,f,exact]={
    growth:['y′ = r y',y=>r*y,t=>y0*Math.exp(r*t)],
    decay:['y′ = −r y',y=>-r*y,t=>y0*Math.exp(-r*t)],
    logistic:['y′ = r y (1 − y/10)',y=>r*y*(1-y/10),t=>10*y0/(y0+(10-y0)*Math.exp(-r*t))],
    relax:['y′ = r (5 − y)',y=>r*(5-y),t=>y0+(y0-5)*Math.expm1(-r*t)]
  }[model];
  const h=T/n,rows=[];
  let euler=y0,rk=y0;
  for(let i=0;i<=n;i++){
    const t=T*i/n,reference=i===0||!r?y0:exact(t);
    rows.push({t,reference,euler,rk,errEuler:Math.abs(reference-euler),errRK:Math.abs(reference-rk)});
    if(i===n)break;
    const a=f(rk),b=f(rk+h*a/2),c=f(rk+h*b/2),d=f(rk+h*c);
    rk+=h*(a+2*b+2*c+d)/6;euler+=h*f(euler);
  }
  return {formula,rows,h,curve:Array.from({length:241},(_,i)=>[T*i/240,i===0||!r?y0:exact(T*i/240)])};
}
export const phaseGrid={x:[-3,3,10],v:[-3,3,10],k:[1,4],c:[0,6,10],time:[0,10,10]};
export function phase(s){
  validate(s,phaseGrid);
  const {k,c,x,v,time}=s,a=c/2;
  // Integer discriminant in hundredths distinguishes critical damping.
  const disc=Math.round(10*c)**2-400*k,w=Math.sqrt(Math.abs(disc))/20;
  const regime=c===0?'Undamped centre':disc===0?'Critically damped node':disc<0?'Damped spiral':'Overdamped node';
  // Resolve each exponential separately. A pure fast mode must not leave
  // a spurious slow component when nearly equal terms cancel.
  const root=Math.sqrt(Math.abs(disc)),ci=Math.round(c*10),xi=Math.round(x*10),vi=Math.round(v*10);
  const slow=(-ci+root)/20,fast=(-ci-root)/20;
  const A=disc>0?(20*vi+(ci+root)*xi)/(20*root):0;
  const B=disc>0?(-20*vi+(root-ci)*xi)/(20*root):0;
  const rows=Array.from({length:501},(_,i)=>{
    const t=i/50;
    let X=x,V=v;
    if(i&&disc>0){
      const u=A*Math.exp(slow*t),z=B*Math.exp(fast*t);
      X=u+z;V=slow*u+fast*z;
    }else if(i){
      const decay=Math.exp(-a*t);
      const C=decay*Math.cos(w*t),S=decay*(w?Math.sin(w*t)/w:t);
      X=x*C+(20*vi+ci*xi)/200*S;
      V=v*C-(20*k*xi+ci*vi)/200*S;
    }
    return {t,x:X,v:V,energy:(k*X*X+V*V)/2};
  });
  return {regime,rows,index:Math.round(10*time)*5};
}
export const chaosGrid={rate:[0,4,100],seed:[0,1,100],steps:[1,200]};
export function orbit(s){
  validate(s,chaosGrid);
  const {rate:r,seed,steps}=s;
  let x=seed,y=seed===1?seed-1e-6:seed+1e-6;
  const rows=[];
  for(let i=0;i<=steps;i++){
    rows.push({i,x,y,gap:Math.abs(y-x)});
    x=r*x*(1-x);y=r*y*(1-y);
  }
  return rows;
}
// A fixed seed makes columns comparable when the selected orbit changes.
export function bifurcation(){
  const points=[];
  for(let i=0;i<=400;i++){
    const r=i/100;
    let x=.317;
    for(let k=0;k<300;k++)x=r*x*(1-x);
    for(let k=0;k<48;k++){x=r*x*(1-x);points.push([r,x])}
  }
  return points;
}
