// All counts and probability weights are integers. Only the picture and
// the explicitly approximate decimal readouts use binary floating point.
import {rat,number} from '../parser/arithmetic.mjs';

function integer(x,max){
  if(!Number.isSafeInteger(x)||x<0||x>max)throw Error('Expected an integer from 0 to '+max);
}
function choice(value,choices){
  if(!choices.includes(value))throw Error('Unknown selection');
}
export function counts(n,k){
  integer(n,60); integer(k,n);
  let arrangements=1n,factorial=1n;
  for(let i=1;i<=k;i++){
    arrangements*=BigInt(n-i+1);
    factorial*=BigInt(i);
  }
  return {ordered:arrangements,unordered:arrangements/factorial,factorial};
}
// One-based rank in numeric lexicographic order, without materialising
// the list of all samples. In a combination each prefix is increasing.
export function selection({n,k,mode,position}){
  const totals=counts(n,k);
  choice(mode,['ordered','unordered']);
  if(typeof position!=='string'||!/^[1-9][0-9]{0,81}$/.test(position)||BigInt(position)>totals[mode])
    throw Error('Enter a position from 1 to '+totals[mode]);
  let offset=BigInt(position)-1n;
  const pool=Array.from({length:n},(_,i)=>i+1),items=[];
  for(let left=k-1;left>=0;left--){
    if(mode==='ordered'){
      const block=counts(pool.length-1,left).ordered;
      items.push(pool.splice(Number(offset/block),1)[0]);
      offset%=block;
    }else{
      while(true){
        const next=pool.shift(),block=counts(pool.length,left).unordered;
        if(offset<block){items.push(next);break}
        offset-=block;
      }
    }
  }
  return {...totals,items,total:totals[mode]};
}
export function fraction(a,b){
  if(b===0n)return null;
  const [num,den]=rat(a,b);
  return {num,den,exact:den===1n?String(num):num+'/'+den,value:number([num,den])};
}
export function display(f){
  if(!f)return 'Undefined (empty conditioning group)';
  if(f.den===1n)return f.exact;
  const short=x=>String(Number(x.toPrecision(7)));
  // Round the complement independently so a rare failure stays visible.
  const d=f.num<f.den&&Number(f.value.toPrecision(7))===1
    ?'1 − '+short(number([f.den-f.num,f.den])):short(f.value);
  return f.exact+' ≈ '+d;
}
export function binomial({n,k,p,event}){
  integer(n,60);integer(k,n);integer(p,100);
  choice(event,['eq','le','ge']);
  const a=BigInt(p),b=100n-a,den=100n**BigInt(n);
  // An exponent of zero counts the empty product, also at p=0 or 100.
  let total=0n,selected=0n;
  const rows=Array.from({length:n+1},(_,i)=>{
    const weight=counts(n,i).unordered*a**BigInt(i)*b**BigInt(n-i);
    const included=event==='le'?i<=k:event==='ge'?i>=k:i===k;
    total+=weight;
    if(included)selected+=weight;
    return {i,included,weight,mass:fraction(weight,den),cdf:fraction(total,den)};
  });
  if(total!==den)throw Error('Probability mass check failed');
  return {rows,probability:fraction(selected,den),other:fraction(den-selected,den),
    mean:fraction(BigInt(n)*a,100n),variance:fraction(BigInt(n)*a*b,10000n)};
}
// Cells in row-major order, with A on the rows and B on the columns.
export function conditional({a,b,c,d,given}){
  for(const v of [a,b,c,d])integer(v,1000);
  choice(given,['B','notB','A','notA']);
  const total=a+b+c+d;
  if(!total)throw Error('Add at least one observation. The population is empty.');
  const ratio=(x,y)=>fraction(BigInt(x),BigInt(y));
  const groups={B:[a,c],notB:[b,d],A:[a,b],notA:[c,d]};
  const [yes,no]=groups[given];
  const probabilities=Object.fromEntries(Object.entries(groups).map(([name,[y,n]])=>[name,ratio(y,y+n)]));
  return {total,yes,no,probabilities,probability:probabilities[given],
    pa:ratio(a+b,total),pb:ratio(a+c,total),both:ratio(a,total),
    independent:BigInt(a)*BigInt(d)===BigInt(b)*BigInt(c)};
}
