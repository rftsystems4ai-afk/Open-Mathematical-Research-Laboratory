import {prepareSystem} from '../mathematical-engine/models/coupled-system.mjs?v=89';
import {runPerturbationCampaign} from '../mathematical-engine/models/system-perturbation.mjs';
let input='';for await(const chunk of process.stdin)input+=chunk;
console.log(JSON.stringify(JSON.parse(input).map(({spec,settings})=>runPerturbationCampaign(prepareSystem(spec),settings))));
