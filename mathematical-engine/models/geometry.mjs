import {validate} from './grid.mjs';
export const grid=Object.fromEntries(['ax','ay','bx','by','cx','cy'].map(k=>[k,[0,10]]));
export function triangle(s){
  validate(s,grid,{construction:['medians','height','sides']});
  const pts=[[s.ax,s.ay],[s.bx,s.by],[s.cx,s.cy]];
  const dx=s.bx-s.ax,dy=s.by-s.ay,ux=s.cx-s.ax,uy=s.cy-s.ay;
  const det=dx*uy-dy*ux;
  const sides=pts.map((_,i)=>{
    const [x,y]=pts[(i+1)%3],[u,v]=pts[(i+2)%3];
    return {square:(x-u)**2+(y-v)**2,mid:[(x+u)/2,(y+v)/2]};
  });
  const lengths=sides.map(q=>Math.sqrt(q.square));
  const angles=det?pts.map(([x,y],i)=>{
    const [a,b]=pts[(i+1)%3],[c,d]=pts[(i+2)%3];
    return Math.atan2(Math.abs(det),(a-x)*(c-x)+(b-y)*(d-y))*180/Math.PI;
  }):null;
  const [a,b,c]=sides.map(q=>q.square).sort((a,b)=>a-b);
  const type=!det?(a===0?'Coincident vertices':'Collinear vertices'):
    (a+b===c?'Right':a+b>c?'Acute':'Obtuse')+(a===b||b===c?' isosceles':' scalene')+' triangle';
  const t=det?(ux*dx+uy*dy)/sides[2].square:null;
  return {pts,det,area:Math.abs(det)/2,type,angles,sides,lengths,
    perimeter:det?lengths.reduce((u,v)=>u+v,0):null,
    centroid:det?[(s.ax+s.bx+s.cx)/3,(s.ay+s.by+s.cy)/3]:null,
    foot:det?[s.ax+t*dx,s.ay+t*dy]:null,height:det?Math.abs(det)/lengths[2]:null};
}
