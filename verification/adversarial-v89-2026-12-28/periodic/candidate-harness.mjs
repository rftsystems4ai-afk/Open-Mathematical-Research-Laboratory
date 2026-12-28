import {prepareSystem} from '../../../mathematical-engine/models/coupled-system.mjs?v=90';
import {findEquilibrium,localStability,continueEquilibria,numericalJacobian} from '../../../mathematical-engine/models/system-stability.mjs?v=90';
import {analysePeriodicOrbit} from '../../../mathematical-engine/models/system-periodic.mjs?v=90';
let input='';for await(const x of process.stdin)input+=x;
console.log(JSON.stringify(JSON.parse(input).map(({spec,method,options})=>{
 try {const sys=prepareSystem(spec);return ({equilibrium:findEquilibrium,stability:localStability,continuation:continueEquilibria,jacobian:numericalJacobian,periodic:analysePeriodicOrbit})[method](sys,options)}
 catch(e){return {error:e.message}}
})));
