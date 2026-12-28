import {get,element} from './experiment.mjs';
export const blue='#205892',green='#00735f',amber='#b94f0d',light='#b9d5e9';
export function fmt(v,digits=7){
  if(!Number.isFinite(v))throw Error('Nonfinite value withheld.');
  return String(Number(v.toPrecision(digits)));
}
export function csv(state,cols,rows){
  const settings=Object.keys(state);
  return [[...settings,...cols],...rows.map(row=>[...Object.values(state),...row])].map(row=>row.join(',')).join('\n');
}
export function table(id,rows){
  get(id).replaceChildren(...rows.map(row=>{
    const tr=element('tr','');
    for(const v of row)tr.append(element('td',v));
    return tr;
  }));
}
export function frame(xmin,xmax,ymin,ymax,square=false){
  if(!(xmax>xmin&&ymax>ymin))throw Error('Invalid plot range.');
  const W=square?520:720,H=square?520:344,L=76,R=W-36,T=25,B=H-48;
  const bottom=square?T+R-L:B;
  const X=x=>L+(x-xmin)*(R-L)/(xmax-xmin),Y=y=>bottom-(y-ymin)*(bottom-T)/(ymax-ymin);
  const line=(x,y,u,v,col=blue,width=2)=>'<line x1="'+X(x)+'" y1="'+Y(y)+'" x2="'+X(u)+'" y2="'+Y(v)+'" stroke="'+col+'" stroke-width="'+width+'"/>';
  const dot=(x,y,col=amber,r=5)=>'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="'+r+'" fill="'+col+'" stroke="white" stroke-width="1.5"/>';
  const path=(points,col=blue,width=3)=>'<path d="'+points.map((p,i)=>p?(i&&points[i-1]?'L':'M')+X(p[0])+' '+Y(p[1]):'').join('')+'" stroke="'+col+'" stroke-width="'+width+'" stroke-linejoin="round" fill="none"/>';
  let axes='';
  for(let i=0;i<=4;i++){
    const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;
    axes+=line(x,ymin,x,ymax,'#d7e2eb',1)+line(xmin,y,xmax,y,'#d7e2eb',1);
    axes+='<text x="'+X(x)+'" y="'+(bottom+28)+'" text-anchor="middle">'+fmt(x,4)+'</text>'+
      '<text x="'+(L-8)+'" y="'+(Y(y)+6)+'" text-anchor="end">'+fmt(y,3)+'</text>';
  }
  if(xmin<=0&&xmax>=0)axes+=line(0,ymin,0,ymax,'#617990',1.4);
  if(ymin<=0&&ymax>=0)axes+=line(xmin,0,xmax,0,'#617990',1.4);
  const plot=(id,content)=>{
    if(/NaN|Infinity|undefined/.test(content))throw Error('Plot coordinates unavailable.');
    const el=get(id);el.setAttribute('viewBox','0 0 '+W+' '+H);el.innerHTML=axes+content;
  };
  const pointer=(id,event)=>{
    const svg=get(id),p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
    const v=p.matrixTransform(svg.getScreenCTM().inverse());
    return [xmin+(v.x-L)*(xmax-xmin)/(R-L),ymin+(bottom-v.y)*(ymax-ymin)/(bottom-T)];
  };
  return {X,Y,dot,line,path,plot,pointer};
}
export function presets(load,defaults,examples){
  for(const [key,options] of Object.entries(examples))get(key).onclick=()=>load({...defaults,...options});
}
export function stepper(key,draw,delta){
  const el=get(key),range=get(key+'Range');
  const step=dir=>{
    if(get('results').hidden)return;
    el.value=String(+Math.min(+range.max,Math.max(+range.min,+el.value+dir*delta)).toFixed(6));draw(key);
  };
  get('less').onclick=()=>step(-1);get('more').onclick=()=>step(1);
}
