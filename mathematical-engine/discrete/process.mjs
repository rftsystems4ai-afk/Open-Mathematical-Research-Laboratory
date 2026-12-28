import {binomial,fraction} from './finite.mjs';
// Rows are current states and columns are next states. Every probability
// uses an integer numerator over the shared denominator 100^(t+1).
export function processLaw({mode,steps,ab,ba,start}){
  if(!['chain','walk'].includes(mode)||!Number.isInteger(steps)||steps<0||steps>60||
    ![ab,ba,start].every(x=>Number.isInteger(x)&&x>=0&&x<=100))throw Error('Use 0–60 whole steps and integer percentages from 0 to 100.');
  const p=BigInt(ab),q=BigInt(ba);
  if(mode==='walk'){
    const d=binomial({n:steps,k:0,p:ab,event:'eq'});
    const rows=d.rows.map(r=>({x:2*r.i-steps,mass:r.mass}));
    return {rows,mean:fraction(BigInt(steps)*(2n*p-100n),100n),
      variance:fraction(4n*BigInt(steps)*p*(100n-p),10000n),
      origin:steps%2?fraction(0n,1n):rows[steps/2].mass};
  }
  let a=BigInt(start),b=100n-a,den=100n;
  const rows=[];
  for(let x=0;x<=steps;x++){
    if(a+b!==den||a<0n||b<0n)throw Error('Transition mass check failed.');
    rows.push({x,mass:fraction(a,den),other:fraction(b,den)});
    [a,b]=[a*(100n-p)+b*q,a*p+b*(100n-q)];
    den*=100n;
  }
  return {rows,stationary:p+q?fraction(q,p+q):null,alternating:ab===100&&ba===100&&start!==50};
}
