// Run the same public mathematical engine as the browser without a graphical UI.
// Input from local stdin; no network, telemetry, eval, or automatic persistence.
import {readFileSync} from 'node:fs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=89';
import {exampleSystem} from '../mathematical-engine/models/coupled-system.mjs?v=89';
import {encloseRationalBox} from '../mathematical-engine/models/rational-enclosure.mjs?v=89';
import {reconstructEquations} from '../mathematical-engine/models/equation-reconstruction.mjs?v=88';
const VERSION=1;
function output(v){process.stdout.write(JSON.stringify(v,null,2)+'\n')}
try{
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--help'){
  process.stdout.write('node tools/run-research.mjs < request.json > result.json\nRequest: {type:"coupled",spec,action,options} or {type:"reconstruction",spec} or {type:"enclosure",spec}\nActions: simulate, refine, equilibrium, continuation, perturb, periodic.\nSynthetic sample: node tools/run-research.mjs --example diffusion\nNo network; set profile:"headless" explicitly for larger graph integration.\n');
 }else{
  let request;
  if(args.length===2&&args[0]==='--example')request={type:'coupled',spec:exampleSystem(args[1]),action:'refine',options:{duration:4,steps:100,method:'rk4'}};
  else if(args.length===0){const raw=readFileSync(0);if(raw.length>5_000_000)throw Error('Request exceeds 5 MB');request=JSON.parse(raw.toString('utf8'))}
  else throw Error('Unknown arguments; use --help');
  if(!request||typeof request!=='object'||Array.isArray(request)||request.spec==null)throw Error('Expected a research request object with spec');
  let result;
  if(request.type==='coupled'){if(Object.keys(request).some(k=>!['type','spec','action','options','profile'].includes(k)))throw Error('Unknown request field');result=runResearchAction(request.spec,request.action,request.options??{},request.profile??'browser')}
  else if(request.type==='reconstruction'){if(Object.keys(request).some(k=>!['type','spec'].includes(k)))throw Error('Unknown request field');result=reconstructEquations(request.spec)}
  else if(request.type==='enclosure'){if(Object.keys(request).some(k=>!['type','spec'].includes(k)))throw Error('Unknown request field');result=encloseRationalBox(request.spec)}
  else throw Error('Unknown research request type');
  output({format:'omrl-headless-result',version:VERSION,ok:true,type:request.type,result});
 }
}catch(e){output({format:'omrl-headless-result',version:VERSION,ok:false,error:e instanceof Error?e.message:'Invalid or unresolved calculation'});process.exitCode=1}
