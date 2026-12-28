import {get} from './experiment.mjs';
import {fmt,blue,green} from './model-view.mjs';
export const pair=p=>'('+p.map(x=>fmt(x)).join(', ')+')';
export function arrow(g,x,y,u,v,colour=blue,width=2){
  if(!u&&!v)return g.dot(x,y,colour,3);
  const d=Math.hypot(u,v),q=Math.min(.32,9/(g.X(d)-g.X(0)));
  return g.line(x,y,x+u,y+v,colour,width)+g.path([
    [x+u-q*(u-.48*v),y+v-q*(v+.48*u)],[x+u,y+v],
    [x+u-q*(u+.48*v),y+v-q*(v-.48*u)]],colour,width);
}
export function selectPoint(g,draw){
  get('plot').onclick=e=>{
    const [x,y]=g.pointer('plot',e);
    if(Math.abs(x)<=3.05&&Math.abs(y)<=3.05){
      for(const [k,v] of [['x',x],['y',y]])get(k).value=Math.max(-30,Math.min(30,Math.round(10*v)))/10;
      draw('point');
    }
  };
}
export const circle=(g,x,y,r,colour=green)=>'<circle cx="'+g.X(x)+'" cy="'+g.Y(y)+'" r="'+(g.X(r)-g.X(0))+'" stroke="'+colour+'" fill="none" stroke-width="2.5"/>';
