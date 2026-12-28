import {prepareSystem,integrate,compareRefinement} from './coupled-system.mjs?v=88';
import {findEquilibrium,localStability,continueEquilibria} from './system-stability.mjs?v=88';
import {runPerturbationCampaign} from './system-perturbation.mjs?v=88';
export function runResearchAction(spec,action,options={}) {
 const system=prepareSystem(spec), base={spec:system.spec,labels:system.labels,initial:system.initial,autonomous:system.autonomous,action,settings:options}; 
 switch(action){
 case 'simulate': return {...base,result:integrate(system,options)};
 case 'refine': return {...base,result:compareRefinement(system,options)};
 case 'equilibrium': {
  const equilibrium=findEquilibrium(system,options);
  return {...base,result:{equilibrium,stability:equilibrium.status==='converged'?localStability(system,{state:equilibrium.state,tolerance:options.tolerance}):null}};
 }
 case 'continuation': return {...base,result:continueEquilibria(system,options)};
 case 'perturb': return {...base,result:runPerturbationCampaign(system,options)};
 default: throw Error('Unsupported calculation');
 }
}
