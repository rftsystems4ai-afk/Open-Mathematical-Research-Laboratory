// A right-handed camera. Positive elevation looks down from above the xy plane.
// The third coordinate increases towards the viewer and is used for depth sorting.
function trig(degrees){
  const t=degrees*Math.PI/180;
  if(degrees%90===0){
    const i=((degrees/90)%4+4)%4;
    return [[1,0],[0,1],[-1,0],[0,-1]][i];
  }
  return [Math.cos(t),Math.sin(t)];
}
export function camera(az,el,scale,cx,cy) {
  const [ca,sa]=trig(az),[ce,se]=trig(el);
  return ([x,y,z])=>{
    const u=ca*x-sa*y,v=sa*x+ca*y;
    return [cx+scale*u,cy-scale*(se*v+ce*z),se*z-ce*v];
  };
}
// Coordinates of grid nodes in the height map, with positive y upwards.
export const heatPoint=(i,j,n)=>[600*i/n,600*(n-j)/n];
export function heatCell(i,j,n){
  const [x,y]=heatPoint(i,j,n),h=300/n;
  const l=Math.max(0,x-h),t=Math.max(0,y-h);
  return [l,t,Math.min(600,x+h)-l,Math.min(600,y+h)-t];
}
// Ambiguous marching squares cell. The bilinear interpolant's determinant
// distinguishes the two connectivities. At the saddle the branches cross.
export function contourPairs(z) {
  const a=z[0]*z[2],b=z[1]*z[3];
  if(Math.abs(a-b)<=8*Number.EPSILON*(Math.abs(a)+Math.abs(b)))return [[0,2],[1,3]];
  return a>b?[[0,1],[2,3]]:[[0,3],[1,2]];
}
