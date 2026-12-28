import {validate} from './grid.mjs';
import {rat,number} from '../parser/arithmetic.mjs';
export const heatGrid={mode:[1,7],ratio:[.1,.5,10],steps:[0,100]};
export function heat(s){
  validate(s,heatGrid,{mesh:['8','16','32','64']});
  const {mode:k,ratio:r,steps:m}=s,n=Number(s.mesh),dt=r/(n*n),time=m*dt;
  const wave=(i,d)=>i*k%d===0?0:Math.sin(Math.PI*(i*k%(2*d))/d);
  const initial=Array.from({length:n+1},(_,i)=>wave(i,n));
  let u=initial.slice();
  for(let t=0;t<m;t++){
    u=u.map((v,i)=>!i||i===n?0:(1-2*r)*v+r*(u[i-1]+u[i+1]));
  }
  const factor=Math.exp(-((Math.PI*k)**2)*time);
  const rows=u.map((v,i)=>{
    const exact=initial[i]*factor;
    return {x:i/n,initial:initial[i],v,exact,error:Math.abs(v-exact)};
  });
  const curve=Array.from({length:513},(_,j)=>[j/512,wave(j,512)*factor]);
  const error=Math.max(...rows.map(p=>p.error));
  if(!Number.isFinite(error)||u.some(v=>Math.abs(v)>1+1e-12))throw Error('Heat step outside the expected range.');
  return {n,dt,time,rows,curve,error};
}

export const descentGrid={a:[1,3],b:[1,3],x:[-3,3],y:[-3,3],rate:[.1,1,10],steps:[0,12]};
export function descent(s){
  validate(s,descentGrid);
  const {a,b,x,y,rate,steps}=s;
  // Along x+y and x−y the iteration multiplies by 1−rate*a and 1−rate*b.
  const t=Math.round(10*rate),f=10-t*a,g=10-t*b;
  let U=BigInt(x+y),V=BigInt(x-y),D=1n;
  const rows=[];
  for(let i=0;i<=steps;i++){
    const X=rat(U+V,2n*D),Y=rat(U-V,2n*D);
    const value=rat(BigInt(a)*U*U+BigInt(b)*V*V,4n*D*D);
    rows.push({i,x:number(X),y:number(Y),loss:number(value),X,Y,value});
    U*=BigInt(f);V*=BigInt(g);D*=10n;
  }
  const active=Math.max(x+y?Math.abs(f):0,x-y?Math.abs(g):0);
  const behaviour=!x&&!y?'Starts at the minimum':active===0?'Reaches the minimum in one update':
    active<10?'Converges to the minimum':active===10?'Persistent oscillation':'Diverges';
  return {rows,behaviour,f:f/10,g:g/10,all:Math.max(Math.abs(f),Math.abs(g))<10};
}

export const monteGrid={seed:[1,100],batches:[1,40]};
export function monte(s){
  validate(s,monteGrid);
  // Park–Miller states and the circle comparison use integers.
  const m=2147483647n,limit=m*m;
  let state=BigInt(s.seed),hits=0;
  const next=()=>state=state*16807n%m;
  const rows=[],trace=[];
  for(let i=1;i<=100*s.batches;i++){
    const u=next(),v=next(),inside=u*u+v*v<=limit;
    if(inside)hits++;
    const estimate=4*hits/i;
    rows.push({i,x:Number(u)/Number(m),y:Number(v)/Number(m),u,v,inside,hits,estimate});
    if(i%10===0)trace.push([i,estimate]);
  }
  return {rows,hits,trace,estimate:rows.at(-1).estimate};
}
