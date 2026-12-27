export const identity3=()=>[1,0,0,0,1,0,0,0,1];
export function transform3(m,v){return [0,3,6].map(i=>m[i]*v[0]+m[i+1]*v[1]+m[i+2]*v[2])}
export function determinant3(m){const [a,b,c,d,e,f,g,h,i]=m;return a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g)}
export function inverse3(m){const [a,b,c,d,e,f,g,h,i]=m,D=determinant3(m);return D===0?null:[e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d].map(v=>v/D)}
