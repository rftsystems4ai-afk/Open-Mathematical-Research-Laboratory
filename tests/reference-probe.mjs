// Executes the actual browser mathematics modules, not a second copy of their algorithms.
import {createInterface} from 'node:readline';
import {compile} from '../mathematical-engine/parser/expression.mjs';
import {slope,trapezoid} from '../mathematical-engine/parser/sampling.mjs';
const engine = new URL('../mathematical-engine/', import.meta.url);
const allowed = /^(?:models|discrete|polynomial|linear|parser)\/[a-z0-9-]+\.mjs$/;
for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})) {
  try {
    const {file,fn,args} = JSON.parse(line);
    let result;
    if(file==='expression'){
      const [source,bindings={}] = args;
      const e=compile(source);
      result={value:e.evaluate(bindings),exact:e.exactValue};
    } else if(file==='sampling'){
      const [source,x,h,a,b,n]=args;
      const e=compile(source),f=t=>e.evaluate({x:t});
      result={slope:slope(f,x,h,!e.variables.length),integral:trapezoid(f,a,b,n)};
    } else if(file==='partials'){
      const [source,x,y,h]=args;
      const e=compile(source);
      result={value:e.evaluate({x,y}),dx:slope(t=>e.evaluate({x:t,y}),x,h,!e.variables.includes('x')),dy:slope(t=>e.evaluate({x,y:t}),y,h,!e.variables.includes('y'))};
    } else {
      if(!allowed.test(file))throw Error('Unsupported module');
      const mod=await import(new URL(file,engine));
      if(typeof mod[fn]!=='function')throw Error('Unknown export');
      result=mod[fn](...args);
    }
    console.log(JSON.stringify({result},(_,v)=>typeof v==='bigint'?v.toString():typeof v==='number'&&!Number.isFinite(v)?String(v):v));
  } catch(error) { console.log(JSON.stringify({error:String(error.message)})); }
}
