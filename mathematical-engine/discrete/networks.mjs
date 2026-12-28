// Simple undirected graph, one-based labels. Neighbours are visited in
// ascending order so ties are reproducible regardless of input order.
export function network({order,edges,source,target}){
  if(![order,edges,source,target].every(x=>typeof x==='string'&&!/[\r\n]/.test(x))||
     !/^([1-9]|10)$/.test(order)||edges.length>500)throw Error('Use 1 to 10 vertices and up to 500 characters of edges.');
  const n=Number(order);
  function vertex(s){
    if(!/^([1-9]|10)$/.test(s)||+s>n)throw Error('Vertex labels must be integers from 1 to '+n+'.');
    return +s;
  }
  const start=vertex(source),end=vertex(target);
  const nodes=Array.from({length:n},(_,i)=>i+1),adj=Array.from({length:n+1},()=>[]),pairs=[];
  for(const token of edges.trim()?edges.split(','):[]){
    const m=token.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if(!m)throw Error('Separate edges with commas, for example 1-2, 2-3.');
    const a=vertex(m[1]),b=vertex(m[2]);
    if(a===b)throw Error('Self-loops are outside this model.');
    if(adj[a].includes(b))throw Error('Each undirected edge must appear only once.');
    adj[a].push(b);adj[b].push(a);pairs.push([Math.min(a,b),Math.max(a,b)]);
  }
  adj.forEach(r=>r.sort((a,b)=>a-b));
  const colour=[],distance=Array(n+1).fill(null),parent=[],components=[];
  let bipartite=true;
  for(const root of [start,...nodes]){
    if(colour[root]!==undefined)continue;
    const queue=[root];colour[root]=0;
    if(root===start)distance[root]=0;
    for(let i=0;i<queue.length;i++){
      const a=queue[i];
      for(const b of adj[a]){
        if(colour[b]===undefined){
          colour[b]=1-colour[a];queue.push(b);
          if(root===start){distance[b]=distance[a]+1;parent[b]=a}
        }else if(colour[b]===colour[a])bipartite=false;
      }
    }
    components.push(queue);
  }
  const path=[];
  if(distance[end]!==null)for(let v=end;v!==undefined;v=parent[v])path.unshift(v);
  if(nodes.reduce((s,i)=>s+adj[i].length,0)!==2*pairs.length)throw Error('Degree check failed');
  return {nodes,adj,pairs,path,distance,components,bipartite,cycle:pairs.length>n-components.length,
    tree:components.length===1&&pairs.length===n-1};
}
