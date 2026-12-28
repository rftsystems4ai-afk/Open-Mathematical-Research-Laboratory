// Deterministic single-control sweeps. Actual page handlers and plotted
// coordinates, with a DOM double. Browser range sanitisation is a separate test.
import assert from 'node:assert/strict';
import {load,get,apply,download,upload} from './page-fixture.mjs';
import {unseal} from '../mathematical-engine/storage/integrity.mjs';
const full=process.env.OMRL_FULL==='1';
const count={};
function close(a,b,tol=1e-8){
  assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
}
function move(e,x){
  if(typeof e==='string')e=get(e);
  e.value=x;
  e.oninput({target:e});
}
function sweep(key,e,min,max,den,check){
  if(typeof e==='string')e=get(e);
  assert.equal(+e.min,min/den,key);
  assert.equal(+e.max,max/den,key);
  assert.equal(+(e.step||1),1/den,key);
  const positions=full?Array.from({length:max-min+1},(_,i)=>min+i):
    [...new Set([min,min+1,-1,0,1,Math.floor((min+max)/2),max-1,max])].filter(i=>i>=min&&i<=max);
  for(const i of positions){
    const v=i/den;move(e,v);
    assert.equal(+e.value,v,key);
    check(v);
  }
  count[key]=positions.length;
}
function coordinates(path){
  assert.ok(path&&!/NaN|Infinity/.test(path));
  return [...path.matchAll(/[ML]([^ ]+) ([^ML ]+)/g)].map(m=>[+m[1],+m[2]]);
}
async function saved(id='portableSave'){
  const raw=await download(id);
  return [raw,(await unseal(raw)).work.payload.state];
}
async function restore(raw){
  get('file').files=[new File([raw],'test.json')];
  await get('file').onchange();
  assert.match(get('status').textContent,/restored|loaded/i);
}
await load('explorer');
const inputs=get('controls').children.map(l=>l.children[1]);
get('derivative').checked=true;
for(const [i,e] of inputs.entries()){
  sweep('abc'[i],e,-50,50,10,v=>{
    const [a,b,c]=inputs.map(r=>+r.value);
    assert.equal(+e.exact.value,v);assert.equal(+e.out.value,v);
    const curve=coordinates(get('curve').d),line=coordinates(get('slope').d);
    const f=x=>a*x*x+b*x+c,g=x=>2*a*x+b;
    const scale=Math.max(1,...curve.flatMap((_,k)=>[Math.abs(f((k-200)/40)),Math.abs(g((k-200)/40))]));
    assert.equal(curve.length,401);assert.equal(line.length,401);
    for(let k=0;k<=400;k++){
      const x=(k-200)/40;
      close(curve[k][0],1.5*k);
      close(curve[k][1],180-165*f(x)/scale);
      close(line[k][1],180-165*g(x)/scale);
    }
  });
  move(e,[1,0,0][i]);
}
inputs.forEach((e,i)=>move(e,[.1,.6,.9][i]));
const polyRows=(await download('save')).split('\n').slice(1);
assert.deepEqual(polyRows[80].split(',').slice(0,3).map(Number),[-3,0,0]);
get('animCoeff').value='c';
const [polyRaw]=await saved();
move(inputs[0],2);get('animCoeff').value='b';await upload(polyRaw);
assert.equal(get('animCoeff').value,'c');assert.equal(+inputs[0].value,.1);
await load('linear');
const vector=()=>[...get('graph').innerHTML.matchAll(/x2="([^"]+)" y2="([^"]+)" stroke="#83e59b"/g)][0].slice(1).map(Number);
for(let i=0;i<4;i++){
  sweep('matrix '+i,'r'+i,-1000,1000,100,v=>{
    assert.equal(+get('n'+i).value,v);
    const [a,b,c,d]=[0,1,2,3].map(k=>+get('r'+k).value);
    const [x,y]=vector(),s=300/+get('width').value;
    close(x,300+s*(a+b));close(y,300-s*(c+d));
    const r=get('result').textContent;
    close(+r.match(/Determinant: (\S+)/)[1],a*d-b*c);
    close(+r.match(/Trace: (\S+)/)[1],a+d);
  });
  move('r'+i,[1,0,0,1][i]);
}
move('n0',.123);assert.equal(+get('r0').value,.123);
move('n0','');assert.equal(get('graph').innerHTML,'');
move('r0',1);move('r1',1);
for(const order of ['AB','BA']){
  move('order',order);
  sweep('progress '+order,'progress',0,100,100,t=>{
    assert.equal(+get('progressLabel').textContent,t);
    const pts=get('composition').innerHTML.match(/polygon points="([^"]+)"/)[1].split(' ').map(pt=>pt.split(',').map(Number));
    const s=300/+get('width').value;
    close(pts[1][0],300+s*(1+t));
    close(pts[3][0],300+s*t*(order==='AB'?1:2));
    close(pts[3][1],300-s);
  });
}
for(const [id,limit] of [['az3',180],['el3',85]]){
  sweep(id,id,-limit,limit,1,v=>{
    assert.equal(get(id+'Label').textContent,v+'°');
    const az=+get('az3').value*Math.PI/180,el=+get('el3').value*Math.PI/180;
    const xyz=[...get('graph3').innerHTML.matchAll(/x2="([^"]+)" y2="([^"]+)"/g)].slice(0,3);
    close(+xyz[0][1],300+280*Math.cos(az));
    close(+xyz[0][2],300-280*Math.sin(el)*Math.sin(az));
    close(+xyz[1][2],300-280*Math.sin(el)*Math.cos(az));
    close(+xyz[2][2],300-280*Math.cos(el));
  });
}
get('runN').click();
const stepRows=(await download('csvN')).split('\n').slice(1).map(r=>r.split(',').map(Number));
const max=stepRows.at(-1)[0];
sweep('elimination','stepN',1,max,1,n=>{
  const lines=get('resultN').textContent.split('\n');
  assert.ok(lines[0].startsWith('Step '+n+' / '+max+':'));
  for(const [,row,...entries] of stepRows.filter(r=>r[0]===n))
    lines[row].trim().split(/ +/).forEach((v,i)=>close(+v,entries[i],5e-6));
});
move('stepN',2);move('n0',.123);move('progress',.37);
move('powerN',7);move('timeN',-1.5);move('pcaCount',2);
const [linRaw]=await saved('save');
move('powerN',2);move('timeN',1);move('pcaCount',1);
move('N0_0',0);assert.ok(get('stepN').disabled);assert.equal(+get('stepN').max,1);
move('r0',1);move('progress',1);await restore(linRaw);
assert.deepEqual(['powerN','timeN','pcaCount'].map(k=>+get(k).value),[7,-1.5,2]);
assert.equal(+get('stepN').value,2);assert.equal(+get('r0').value,.123);assert.equal(+get('progress').value,.37);
console.log('Polynomial and linear sweeps',count);
await load('calculus');
get('n').value=100;
apply('x');
for(const id of ['x','a','b']){
  sweep('calculus '+id,id,-500,500,100,v=>{
    const x=+get('x').value,a=+get('a').value,b=+get('b').value;
    const r=get('result').textContent;
    assert.equal(+get({x:'point',a:'aval',b:'bval'}[id]).textContent,v);
    close(+r.match(/f\(x\) = (\S+)/)[1],x);
    close(+r.match(/derivative = (\S+)/)[1],1);
    close(+r.match(/grid\) = (\S+)/)[1],(b*b-a*a)/2,5e-8);
    const c=get('plot').innerHTML.match(/circle cx="([^"]+)" cy="([^"]+)"/);
    close(+c[1],300+60*x);close(+c[2],170-30*x);
    if(a!==b){
      const shade=get('plot').innerHTML.match(/d="M([^ ]+) 170 L[^"]+ L([^ ]+) 170 Z"/);
      close(+shade[1],300+60*Math.min(a,b));close(+shade[2],300+60*Math.max(a,b));
    }
  });
  move(id,0);
}
move('a',2);move('b',-3);move('x',.3);
const [calcRaw]=await saved('save');
move('x',0);await restore(calcRaw);
assert.equal(+get('point').textContent,.3);
apply('1/(x-.3)');
assert.equal((await download('csvExport')).split('\n')[531].split(',')[1],'');
console.log('Calculus sweeps passed');
await load('universal');
apply('p*x');
const param=()=>get('params').querySelectorAll('input[type=range]')[0];
sweep('universal p',param(),-1000,1000,100,v=>{
  const label=get('params').children[0];
  assert.equal(+label.children[2].value,v);assert.equal(+label.children[3].textContent,v);
  const range=get('stats').textContent.match(/range (\S+) to (\S+)\. Sampling/);
  close(+range[1],Math.min(0,10*v));close(+range[2],Math.max(0,10*v));
  const curve=coordinates(get('curve').d);
  assert.equal(curve.length,601);
  close(curve[0][1],v<0?30:v>0?330:180);close(curve.at(-1)[1],v<0?330:v>0?30:180);
});
move(param(),.3);const [uniRaw]=await saved();move(param(),9);await upload(uniRaw);
assert.equal(+param().value,.3);
move('lo',-1);move('hi',1);apply('1/(x-p)');move(param(),.1);
assert.equal((await download('export')).split('\n')[331].split(',')[1],'');
console.log('Universal sweep passed');
await load('surface');
get('resolution').value=20;get('vectors').checked=false;get('contours').checked=false;
apply('p*x+y');move('probeX',1);
sweep('surface p',param(),-200,200,20,v=>{
  assert.equal(+get('params').children[0].children[2].value,v);
  close(+get('probe').textContent.match(/z = ([^;]+)/)[1],v);
  close(+get('stats').textContent.match(/range: (\S+)/)[1],-3*(1+Math.abs(v)));
});
move(param(),2);
for(const axis of ['x','y']){
  get('sliceAxis').value=axis;
  sweep('slice '+axis,'slice',-100,100,100,v=>{
    const fixed=+get('sliceLabel').textContent.split(' ')[2];
    close(fixed,3*v);
    const calls=get('heat').calls;
    const start=calls.filter(c=>c[0]==='moveTo').at(-1);
    close(start[1],axis==='x'?300*(1+v):0);close(start[2],axis==='y'?300*(1-v):0);
    const section=get('section').calls.filter(c=>c[0]==='lineTo').at(-1);
    const end=axis==='x'?2*fixed+3:6+fixed;
    const max=axis==='x'?2*Math.abs(fixed)+3:6+Math.abs(fixed);
    close(section[1],750);close(section[2],180-150*end/max);
  });
}
for(const [id,lo,hi,d] of [['az',-180,180,1],['el',5,85,1],['zoom',6,40,20]]){
  sweep(id,id,lo,hi,d,v=>{
    assert.equal(get(id+'Label').textContent,v+(id==='zoom'?'×':'°'));
    const az=+get('az').value*Math.PI/180,el=+get('el').value*Math.PI/180,s=150*+get('zoom').value;
    const x=400+s*(Math.cos(az)-Math.sin(az)),y=280-s*(Math.sin(el)*(Math.sin(az)+Math.cos(az))+Math.cos(el));
    assert.ok(get('plot').calls.some(([k,a,b])=>k==='lineTo'&&Math.abs(a-x)<1e-8&&Math.abs(b-y)<1e-8));
  });
}
get('sliceAxis').value='x';move('slice',.1);
const [surfRaw]=await saved();move('slice',0);await upload(surfRaw);
assert.equal(+get('slice').value,.1);
apply('1/(x-.3)');
const mesh=JSON.parse(await download('save'));
assert.equal(mesh.view.fixed,.3);
assert.ok(mesh.points.some(([x,y,z])=>x===.3&&z===null));
assert.equal(get('section').calls.filter(x=>x[0]==='lineTo').length,2);
console.log('All slider sweeps passed',count,'total',Object.values(count).reduce((a,b)=>a+b,0));
