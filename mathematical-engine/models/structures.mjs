import {validate} from './grid.mjs';
export const integersGrid={n:[1,120],divisor:[1,12]};
export function integers(s){
  validate(s,integersGrid);
  const {n,divisor:d}=s;
  const rows=Array.from({length:120},(_,i)=>{
    const v=i+1;
    let count=0;
    for(let j=1;j<=v;j++)if(v%j===0)count++;
    return {v,count,prime:count===2,divides:n%v===0,q:Math.floor(v/d),r:v%d};
  });
  return {rows,selected:rows[n-1],divisors:rows.filter(v=>v.divides).map(v=>v.v),
    primes:rows.filter(v=>v.prime&&v.v<=n).length};
}
// A,B,C occupy bits 0,1,2. The family has one bit per proper nonempty subset.
export const topologyGrid={family:[0,63],subset:[0,7]};
export const label=i=>i?'{'+[...'ABC'].filter((_,b)=>i&(1<<b)).join(', ')+'}':'∅';
export function topology(s){
  validate(s,topologyGrid);
  const input=Array.from({length:8},(_,i)=>i).filter(i=>i===0||i===7||s.family&(1<<(i-1)));
  const open=new Set(input);
  let witness=null;
  // Set iterators include newly inserted elements. Iterate to the fixed point.
  for(;;){
    const before=open.size;
    for(const i of open)for(const j of open){
      for(const k of [i|j,i&j])if(!open.has(k)){
        if(!witness)witness=[i,j,k=== (i|j)?'∪':'∩',k];
        open.add(k);
      }
    }
    if(before===open.size)break;
  }
  const interior=i=>[...open].reduce((m,u)=>(u&i)===u?m|u:m,0);
  const rows=Array.from({length:8},(_,i)=>{
    const inside=interior(i),closure=7^interior(7^i);
    return {i,chosen:input.includes(i),open:open.has(i),closed:open.has(7^i),inside,closure,boundary:closure&~inside};
  });
  return {rows,witness,selected:rows[s.subset],size:open.size,
    connected:!rows.slice(1,7).some(r=>r.open&&r.closed)};
}
