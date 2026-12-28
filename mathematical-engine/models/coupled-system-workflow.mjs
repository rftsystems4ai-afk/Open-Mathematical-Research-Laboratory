import {prepareSystem,integrate,compareRefinement} from './coupled-system.mjs?v=92';
import {findEquilibrium,localStability,continueEquilibria} from './system-stability.mjs?v=92';
import {analysePeriodicOrbit} from './system-periodic.mjs?v=92';
import {evaluateObservables} from './system-observables.mjs?v=92';
import {analyseVariationalReturn} from './variational-return.mjs?v=92';
import {runPerturbationCampaign} from './system-perturbation.mjs?v=92';
export function runResearchAction(spec,action,options={},profile='browser') {
 const system=prepareSystem(spec,{profile}), base={profile:system.profile,spec:system.spec,labels:system.labels,initial:system.initial,autonomous:system.autonomous,action,settings:options}; 
 const {observables,...calculationOptions}=options;
 if(observables!==undefined&&!['simulate','refine'].includes(action))throw Error('Observable diagnostics apply to integration and refinement actions.');
 const override={};for(const k of ['weights','parameters'])if(calculationOptions[k]!==undefined)override[k]=calculationOptions[k];
 switch(action){
 case 'simulate': {const run=integrate(system,calculationOptions);return {...base,result:observables===undefined?run:{...run,observables:evaluateObservables(system,run,observables,override)}}}
 case 'refine': {const run=compareRefinement(system,calculationOptions);return {...base,result:observables===undefined?run:{...run,observables:{coarse:evaluateObservables(system,run.coarse,observables,override),fine:evaluateObservables(system,run.fine,observables,override)}}}}

 case 'equilibrium': {
  const equilibrium=findEquilibrium(system,options);
  return {...base,result:{equilibrium,stability:equilibrium.status==='converged'?localStability(system,{state:equilibrium.state,tolerance:options.tolerance,weights:options.weights,parameters:options.parameters}):null}};
 }
 case 'variational': return {...base,result:analyseVariationalReturn(system,options)};
 case 'periodic': return {...base,result:analysePeriodicOrbit(system,options)};
 case 'continuation': return {...base,result:continueEquilibria(system,options)};
 case 'perturb': return {...base,result:runPerturbationCampaign(system,options)};
 default: throw Error('Unsupported calculation');
 }
}
