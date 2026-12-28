import {decimalDot,eliminate,inverseAndDeterminant} from './elimination.mjs';
export const identity3=()=>[1,0,0,0,1,0,0,0,1];
export function transform3(m,v){return [0,3,6].map(i=>decimalDot(m.slice(i,i+3),v))}
function rows(m){
  if(m.length!==9) throw Error('Expected nine entries');
  return [0,3,6].map(i=>m.slice(i,i+3));
}
export const determinant3=m=>inverseAndDeterminant(rows(m)).det;
export const inverse3=m=>inverseAndDeterminant(rows(m)).inverse;
export function vector3(u,v){const dot=decimalDot(u,v),cross=[0,1,2].map(i=>{
  const j=(i+1)%3,k=(i+2)%3;
  return decimalDot([u[j],-u[k]],[v[k],v[j]]);
}),nu=Math.hypot(...u),nv=Math.hypot(...v);return {dot,cross,area:Math.hypot(...cross),angle:nu&&nv?Math.atan2(Math.hypot(...cross),dot)*180/Math.PI:null}}
export const solve3=(m,v)=>eliminate(rows(m),v);
