import {get,element} from './experiment.mjs';
export function fraction([n,d]){return d===1n?String(n):n+'/'+d}
export function operationTable(labels,matrix,i,j,caption,choose){
  const table=get('operations');
  const header=element('tr','');
  header.append(element('th',caption));
  for(const t of labels)header.append(element('th',t));
  if(table.children.length!==labels.length+1){
    table.replaceChildren(header);
    labels.forEach((v,a)=>{
      const row=element('tr','');
      row.append(element('th',v));
      labels.forEach((_,b)=>{
        const td=element('td',''),button=element('button','');
        button.onclick=()=>choose(a,b);
        td.append(button);row.append(td);
      });
      table.append(row);
    });
  }
  table.children[0].children[0].textContent=caption;
  matrix.forEach((row,a)=>row.forEach((v,b)=>{
    const el=table.children[a+1].children[b+1].children[0];
    el.textContent=labels[v];
    el.setAttribute('aria-pressed',String(a===i&&b===j));
    el.setAttribute('aria-label','Row '+labels[a]+', column '+labels[b]+', result '+labels[v]);
  }));
}
