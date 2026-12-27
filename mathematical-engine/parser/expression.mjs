// Restricted real-valued expression parser. No eval or dynamic code execution.
export function compile(source) {
 if(typeof source!=='string'||source.length>512) throw Error('Expression exceeds input limit');
 const tokens=[]; let pos=0;
 while(pos<source.length){if(/\s/.test(source[pos])){pos++;continue;}const m=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|^[A-Za-z][A-Za-z0-9_]*|^[+\-*/^()]/.exec(source.slice(pos));if(!m)throw Error('Invalid token at '+pos);tokens.push(m[0]);pos+=m[0].length;}
 if(tokens.length>256)throw Error('Too many tokens');
 const funcs=Object.freeze({sin:Math.sin,cos:Math.cos,tan:Math.tan,exp:Math.exp,log:Math.log,sqrt:Math.sqrt,abs:Math.abs,asin:Math.asin,acos:Math.acos,atan:Math.atan,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh});
 const finite=n=>{if(!Number.isFinite(n))throw Error('Nonfinite intermediate result or outside real domain');return n;};const vars=new Set();let i=0;
 function atom(){const t=tokens[i++];if(t==='('){const a=expr(0);if(tokens[i++]!==')')throw Error('Expected )');return a;}if(t==='+'||t==='-'){const a=expr(3);return v=>t==='-'?-a(v):a(v);}if(t&&/^[0-9.]/.test(t)){const n=Number(t);if(!Number.isFinite(n))throw Error('Nonfinite constant');return ()=>n;}if(t&&/^[A-Za-z]/.test(t)){if(t==='pi'||t==='e')return ()=>t==='pi'?Math.PI:Math.E;if(Object.hasOwn(funcs,t)){if(tokens[i++]!=='(')throw Error('Expected function argument');const a=expr(0);if(tokens[i++]!==')')throw Error('Expected )');return v=>finite(funcs[t](a(v)));}vars.add(t);return v=>{if(!Object.hasOwn(v,t)||typeof v[t]!=='number'||!Number.isFinite(v[t]))throw Error('Missing finite variable: '+t);return v[t];};}throw Error('Expected expression');}
 function expr(min){let a=atom();const p={'+':1,'-':1,'*':2,'/':2,'^':4};while(Object.hasOwn(p,tokens[i])&&p[tokens[i]]>=min){const op=tokens[i++],b=expr(p[op]+(op==='^'?0:1)),left=a;a=v=>{const x=left(v),y=b(v);switch(op){case '+':return finite(x+y);case '-':return finite(x-y);case '*':return finite(x*y);case '/':return finite(x/y);case '^':return finite(x**y);}};}return a;}
 const fn=expr(0);if(i!==tokens.length)throw Error('Unexpected token: '+tokens[i]);return {variables:[...vars].sort(),evaluate(v={}){const n=fn(v);if(!Number.isFinite(n))throw Error('Nonfinite result or outside real domain');return n;}};
}
