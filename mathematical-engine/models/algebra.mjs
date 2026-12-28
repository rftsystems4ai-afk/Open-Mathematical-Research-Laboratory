import {validate} from './grid.mjs';

// Vertex indices start at the north-east corner and increase anticlockwise.
// Code 4+j reflects across the horizontal axis first, then rotates j quarter turns.
export const squareGrid={firstOp:[0,7],secondOp:[0,7]};
const corners=[0,1,2,3];
const permutations=Array.from({length:8},(_,i)=>corners.map(j=>(i+(i<4?j:3-j))%4));
const composition=permutations.map(p=>permutations.map(q=>
  permutations.findIndex(w=>corners.every(j=>w[j]===q[p[j]]))));
export function symmetry(s){
  validate(s,squareGrid);
  const {firstOp:a,secondOp:b}=s;
  const result=composition[a][b],reverse=composition[b][a];
  let order=1,t=result;
  while(t!==0&&order<=4){t=composition[t][result];order++}
  if(t!==0||result<0||order>4)throw Error('Composition check failed.');
  return {permutations,composition,result,reverse,order,inverse:composition[result].indexOf(0)};
}
export const ringGrid={modulus:[2,12],left:[0,11],right:[0,11]};
export function residues(s){
  validate(s,ringGrid,{operation:['add','multiply']});
  const {modulus:n,operation}=s,a=s.left%n,b=s.right%n;
  const values=Array.from({length:n},(_,i)=>i);
  const rows=values.map(i=>{
    const products=values.map(j=>i*j%n),sums=values.map(j=>(i+j)%n);
    const inverse=products.indexOf(1),partner=i?products.indexOf(0,1):-1;
    return {i,products,sums,inverse,partner,negative:(n-i)%n};
  });
  const matrix=rows.map(r=>operation==='add'?r.sums:r.products);
  const units=values.filter(j=>rows[j].inverse!==-1);
  const divisors=values.filter(j=>rows[j].partner!==-1);
  return {a,b,matrix,rows,units,divisors,field:units.length===n-1,value:matrix[a][b]};
}
