import {validate} from './grid.mjs';
export const grid={terms:[1,20],cycles:[1,3],amplitude:[0,3,10],phase:[0,360]};
const N=1440,pi=Math.PI;
export function fourier(s){
  validate(s,grid,{wave:['square','saw','triangle']});
  const {wave,terms,amplitude:A,phase,cycles}=s;
  const harmonics=Array.from({length:terms},(_,j)=>{
    const n=wave==='saw'?j+1:2*j+1;
    const b=wave==='square'?4/(pi*n):wave==='saw'?(-1)**j*2/(pi*n):(-1)**j*8/(pi*n)**2;
    return [n,b*A];
  });
  const rows=Array.from({length:N+1},(_,i)=>{
    const tick=(i*cycles+phase*4)%N;
    const jump=wave==='square'?(tick===0||tick===N/2):wave==='saw'&&tick===N/2;
    const target=jump?0:wave==='square'?(tick<N/2?A:-A):
      wave==='saw'?A*2*(tick>N/2?tick-N:tick)/N:
      A*(tick<=N/4?4*tick/N:tick<=3*N/4?2-4*tick/N:4*tick/N-4);
    let sum=0;
    for(const [n,b] of harmonics){
      const k=tick*n%N;
      if(k%(N/2))sum+=b*Math.sin(2*pi*k/N);
    }
    return {t:i/N,target,sum,jump};
  });
  const rms=Math.sqrt(rows.slice(0,N).reduce((z,q)=>z+(q.sum-q.target)**2,0)/N);
  return {harmonics,rows,rms};
}
