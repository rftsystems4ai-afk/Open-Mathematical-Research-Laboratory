import {scanModes,compareModeBackgrounds} from '../mathematical-engine/models/mode-resonance.mjs?v=92';
self.onmessage=event=>{
 const {spec,settings}=event.data;
 try{self.postMessage({ok:true,output:spec.comparisonBackground?compareModeBackgrounds(spec,settings):scanModes(spec,settings)})}
 catch(error){self.postMessage({ok:false,error:error instanceof Error?error.message:'Mode scan failed'})}
};
