import {prepareSystem,integrate,compareRefinement} from './coupled-system.mjs?v=90';
import {findEquilibrium,localStability,continueEquilibria} from './system-stability.mjs?v=90';
import {analysePeriodicOrbit} from './system-periodic.mjs?v=90';
import {runPerturbationCampaign} from './system-perturbation.mjs?v=90';
export function runResearchAction(spec,action,options={},profile='browser') {
 const system=prepareSystem(spec,{profile}), base={profile:system.profile,spec:system.spec,labels:system.labels,initial:system.initial,autonomous:system.autonomous,action,settings:options}; 
 switch(action){
 case 'simulate': return {...base,result:integrate(system,options)};
 case 'refine': return {...base,result:compareRefinement(system,options)};
 case 'equilibrium': {
  const equilibrium=findEquilibrium(system,options);
  return {...base,result:{equilibrium,stability:equilibrium.status==='converged'?localStability(system,{state:equilibrium.state,tolerance:options.tolerance,weights:options.weights,parameters:options.parameters}):null}};
 }
 case 'periodic': return {...base,result:analysePeriodicOrbit(system,options)};
 case 'continuation': return {...base,result:continueEquilibria(system,options)};
 case 'perturb': return {...base,result:runPerturbationCampaign(system,options)};
 default: throw Error('Unsupported calculation');
 }
}
