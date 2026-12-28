// A region mask uses bit 0 for A and bit 1 for B.
export const regions={
  union:[1,2,3],intersection:[3],onlyA:[1],onlyB:[2],exclusive:[1,2],
  notA:[0,2],notB:[0,1],outside:[0],A:[1,3],B:[2,3]
};
function labels(raw){
  if(typeof raw!=='string'||raw.length>512||/[\r\n]/.test(raw))throw Error('Use one line of up to 512 characters per set.');
  const items=raw.trim()?raw.split(',').map(s=>s.trim()):[];
  if(items.some(x=>!(/^[a-zA-Z0-9]{1,12}$/.test(x))))throw Error('Use comma-separated labels of 1 to 12 letters or digits.');
  const set=new Set(items);
  if(set.size>24)throw Error('Use up to 24 distinct elements.');
  return {set,repeats:items.length-set.size};
}
export function sets({universe,a,b,operation}){
  if(typeof operation!=='string'||!Object.hasOwn(regions,operation))throw Error('Unknown set operation.');
  const [u,x,y]=[universe,a,b].map(labels);
  for(const key of [...x.set,...y.set])if(!u.set.has(key))throw Error(key+' is outside the universe. Include it in U first.');
  const groups=[[],[],[],[]],result=[],rows=[];
  for(const item of u.set){
    const mask=Number(x.set.has(item))+2*Number(y.set.has(item));
    const included=regions[operation].includes(mask);
    groups[mask].push(item);
    if(included)result.push(item);
    rows.push({item,mask,included});
  }
  return {groups,result,rows,active:regions[operation],a:x.set.size,b:y.set.size,
    repeats:u.repeats+x.repeats+y.repeats};
}
