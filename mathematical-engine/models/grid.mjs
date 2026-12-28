// Each lattice is [minimum, maximum, number of ticks per unit].
export function onGrid(value,[min,max,scale=1]){
  return typeof value==='number'&&value>=min&&value<=max&&Math.round(value*scale)/scale===value;
}
export function validate(state,grid,choices={}){
  for(const [key,rule] of Object.entries(grid)){
    if(!onGrid(state[key],rule))throw Error('Unsupported value for '+key);
  }
  for(const [key,values] of Object.entries(choices)){
    if(!values.includes(state[key]))throw Error('Unsupported selection for '+key);
  }
}
