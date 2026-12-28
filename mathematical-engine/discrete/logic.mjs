// No dynamic code execution. Parse the complete expression before evaluating.
function parse(s,vars){
  if(typeof s!=='string'||s.length>160||/[\r\n]/.test(s)||!s.trim())throw Error('Use a nonempty formula of up to 160 characters.');
  const tokens=[];
  const token=/\s+|<->|->|[A-Za-z01!&|()¬∧∨→↔]/y;
  for(let i=0;i<s.length;){
    token.lastIndex=i;
    const m=token.exec(s);
    if(!m)throw Error('Unrecognised symbol at position '+(i+1)+'.');
    i=token.lastIndex;
    if(m[0].trim())tokens.push(({'!':'¬','&':'∧','|':'∨','->':'→','<->':'↔'})[m[0]]??m[0].toUpperCase());
  }
  const precedence={'↔':1,'→':2,'∨':3,'∧':4};
  let cursor=0;
  function read(min){
    const t=tokens[cursor++];
    let left;
    if(t==='('){
      left=read(1);
      if(tokens[cursor++]!==')')throw Error('Missing closing parenthesis.');
    }else if(t==='¬')left={op:t,a:read(5)};
    else if(t&&/^[A-Z01]$/.test(t)){
      if(/[A-Z]/.test(t))vars.add(t);
      left={op:t};
    }else throw Error('Expected a variable, 0, 1, negation or an opening parenthesis.');
    while(precedence[tokens[cursor]]>=min){
      const op=tokens[cursor++];
      left={op,a:left,b:read(precedence[op]+(op==='→'?0:1))};
    }
    return left;
  }
  const ast=read(1);
  if(cursor!==tokens.length)throw Error('Unexpected symbol. Check operators and parentheses.');
  return ast;
}
function evaluate({op,a,b},row){
  switch(op){
    case '0':return false;
    case '1':return true;
    case '¬':return !evaluate(a,row);
    case '∧':return evaluate(a,row)&&evaluate(b,row);
    case '∨':return evaluate(a,row)||evaluate(b,row);
    case '→':return !evaluate(a,row)||evaluate(b,row);
    case '↔':return evaluate(a,row)===evaluate(b,row);
    default:return row[op];
  }
}
function format(t){
  if(t.b)return '('+format(t.a)+' '+t.op+' '+format(t.b)+')';
  return t.a?'¬'+format(t.a):t.op;
}
export function truth({left,right}){
  const vars=new Set(),a=parse(left,vars),b=parse(right,vars);
  if(vars.size>6)throw Error('Use at most six distinct variables across both formulas.');
  const names=[...vars].sort();
  const rows=Array.from({length:2**names.length},(_,i)=>{
    const bits=names.map((_,j)=>Boolean(i & (1<<(names.length-1-j))));
    const row=Object.fromEntries(names.map((v,j)=>[v,bits[j]]));
    return {bits,l:evaluate(a,row),r:evaluate(b,row)};
  });
  const kind=key=>rows.every(x=>x[key])?'Tautology':rows.some(x=>x[key])?'Contingent':'Contradiction';
  return {names,rows,first:rows.findIndex(x=>x.l!==x.r),left:format(a),right:format(b),lKind:kind('l'),rKind:kind('r')};
}
