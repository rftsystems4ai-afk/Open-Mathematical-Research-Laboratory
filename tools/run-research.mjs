// Run the same public mathematical engine as the browser without a graphical UI.
// Input from local stdin; no network, telemetry, eval, or automatic persistence.
import {readFileSync} from 'node:fs';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=92';
import {exampleSystem} from '../mathematical-engine/models/coupled-system.mjs?v=92';
import {encloseRationalBox} from '../mathematical-engine/models/rational-enclosure.mjs?v=92';
import {precisionEnclosure} from '../mathematical-engine/parser/precision-enclosure.mjs';
import {analyseMode,scanModes,compareModeBackgrounds} from '../mathematical-engine/models/mode-resonance.mjs?v=92';
import {reconstructEquations} from '../mathematical-engine/models/equation-reconstruction.mjs?v=90';
const VERSION=1;
function output(v){process.stdout.write(JSON.stringify(v,null,2)+'\n')}
// Native JSON.parse checks the complete grammar. Inspect source tokens before
// using the resulting numbers: JSON.parse alone silently rounds or underflows
// decimal literals. Quoted exact-decimal strings are intentionally untouched.
// Track object keys on the same lexical pass; reject ambiguous duplicate keys.
function parseRequest(raw){
 const parsed=JSON.parse(raw), stack=[];
 const token=/"(?:\\[\s\S]|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\]:,]|true|false|null/g;
 for(const match of raw.matchAll(token)){
  const text=match[0], top=stack.at(-1);
  if(text==='{')stack.push({kind:'object',expectKey:true,keys:new Set()});
  else if(text==='[')stack.push({kind:'array'});
  else if(text==='}'||text===']')stack.pop();
  else if(text===','&&top?.kind==='object')top.expectKey=true;
  else if(text[0]==='"'){
   if(top?.kind==='object'&&top.expectKey){
    const key=JSON.parse(text);
    if(top.keys.has(key))throw Error('Duplicate JSON object key: '+key.slice(0,80));
    top.keys.add(key);top.expectKey=false;
   }
  }else if(/^-?\d/.test(text)&&!representable(text)){
   throw Error('JSON number cannot be represented without losing digits or range: '+text.slice(0,80)+'. Use a supported finite number.');
  }
 }
 return parsed;
}
try{
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--help'){
  process.stdout.write('node tools/run-research.mjs < request.json > result.json\nRequest: {type:"coupled",spec,action,options} or {type:"reconstruction",spec} or {type:"enclosure",spec} or {type:"mode",spec,options} or {type:"precision",spec} or {type:"mode-background",spec,options}\nActions: simulate, refine, equilibrium, continuation, perturb, periodic, variational.\nSynthetic sample: node tools/run-research.mjs --example diffusion\nNo network; set profile:"headless" explicitly for larger graph integration.\n');
 }else{
  let request;
  if(args.length===2&&args[0]==='--example')request={type:'coupled',spec:exampleSystem(args[1]),action:'refine',options:{duration:4,steps:100,method:'rk4'}};
  else if(args.length===0){const raw=readFileSync(0);if(raw.length>5_000_000)throw Error('Request exceeds 5 MB');request=parseRequest(raw.toString('utf8'))}
  else throw Error('Unknown arguments; use --help');
  if(!request||typeof request!=='object'||Array.isArray(request)||request.spec==null)throw Error('Expected a research request object with spec');
  let result;
  if(request.type==='coupled'){if(Object.keys(request).some(k=>!['type','spec','action','options','profile'].includes(k)))throw Error('Unknown request field');result=runResearchAction(request.spec,request.action,request.options??{},request.profile??'browser')}
  else if(request.type==='reconstruction'){if(Object.keys(request).some(k=>!['type','spec'].includes(k)))throw Error('Unknown request field');result=reconstructEquations(request.spec)}
  else if(request.type==='enclosure'){if(Object.keys(request).some(k=>!['type','spec'].includes(k)))throw Error('Unknown request field');result=encloseRationalBox(request.spec)}
  else if(request.type==='precision'){if(Object.keys(request).some(k=>!['type','spec'].includes(k)))throw Error('Unknown request field');result=precisionEnclosure(request.spec)}
  else if(request.type==='mode-background'){if(Object.keys(request).some(k=>!['type','spec','options'].includes(k)))throw Error('Unknown request field');result=compareModeBackgrounds(request.spec,request.options??{})}
  else if(request.type==='mode'){if(Object.keys(request).some(k=>!['type','spec','options'].includes(k)))throw Error('Unknown request field');const o=request.options??{};result=Array.isArray(o.modes)?scanModes(request.spec,o):analyseMode(request.spec,o)}
  else throw Error('Unknown research request type');
  output({format:'omrl-headless-result',version:VERSION,ok:true,type:request.type,result});
 }
}catch(e){output({format:'omrl-headless-result',version:VERSION,ok:false,error:e instanceof Error?e.message:'Invalid or unresolved calculation'});process.exitCode=1}
