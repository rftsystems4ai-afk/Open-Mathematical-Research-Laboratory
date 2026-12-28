import {analyseMode,scanModes} from '../mathematical-engine/models/mode-resonance.mjs?v=91';
let input='';for await(const chunk of process.stdin)input+=chunk;
console.log(JSON.stringify(JSON.parse(input).map(({spec,options,scan})=>scan?scanModes(spec,options):analyseMode(spec,options))));
