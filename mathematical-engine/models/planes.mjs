import {validate} from './grid.mjs';
const coordinate=[-3,3,10],coefficient=[-3,3];
export const fieldGrid={a:coefficient,b:coefficient,c:coefficient,d:coefficient,x:coordinate,y:coordinate,radius:[1,3]};
export function field(s){
  validate(s,fieldGrid);
  const {a,b,c,d,x,y,radius:r}=s;
  const at=(i,j)=>[(a*i+b*j)/10,(c*i+d*j)/10];
  const vectors=[];
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)vectors.push([i,j,...at(i*10,j*10)]);
  const selected=at(Math.round(x*10),Math.round(y*10));
  return {vectors,selected,div:a+d,curl:c-b,flux:(a+d)*r*r,circulation:(c-b)*r*r};
}
export const complexGrid={x:coordinate,y:coordinate};
export function complex(s){
  validate(s,complexGrid,{map:['square','inverse','conjugate','rotate']});
  const {x,y,map}=s,i=Math.round(x*10),j=Math.round(y*10),q=i*i+j*j;
  if(!q&&map==='inverse')throw Error('1/z is undefined at zero. Move either coordinate away from zero.');
  const [formula,image,derivative,degree]={
    square:['z²',[(i*i-j*j)/100,i*j/50],[i/5,j/5],2],
    inverse:['1/z',q?[10*i/q,-10*j/q]:null,q?[100*(j*j-i*i)/(q*q),200*i*j/(q*q)]:null,-1],
    conjugate:['conjugate of z',[x,-y],null,-1],
    rotate:['iz',[-y,x],[0,1],1]
  }[map];
  const modulus=Math.sqrt(q)/10,theta=q?Math.atan2(j||0,i):null;
  const outputRadius=Math.hypot(...image);
  const angle=map==='rotate'?Math.PI/2:0;
  const rows=Array.from({length:361},(_,n)=>{
    const u=n*Math.PI/180,t=u*degree+angle;
    return [n,modulus*Math.cos(u),modulus*Math.sin(u),outputRadius*Math.cos(t),outputRadius*Math.sin(t)];
  });
  return {formula,image,derivative,modulus,theta,outputRadius,degree,rows};
}
export const curvatureGrid={a:[1,4],b:[1,4],angle:[0,360]};
function trig(degree){
  if(degree%90===0)return [[1,0],[0,1],[-1,0],[0,-1]][degree/90%4];
  const t=degree*Math.PI/180;
  return [Math.cos(t),Math.sin(t)];
}
export function curvature(s){
  validate(s,curvatureGrid);
  const {a,b,angle}=s;
  const rows=Array.from({length:361},(_,i)=>{
    const [u,v]=trig(i),x=a*u,y=b*v;
    const speed=a===b?a:Math.hypot(a*v,b*u),T=[-a*v/speed,b*u/speed],N=[-T[1],T[0]];
    const radius=speed**3/(a*b);
    const centre=[(a*a-b*b)*u**3/a,(b*b-a*a)*v**3/b];
    return {i,x,y,speed,T,N,radius,kappa:1/radius,centre};
  });
  return {rows,p:rows[angle]};
}
