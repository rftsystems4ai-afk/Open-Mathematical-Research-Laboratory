import {scanModes} from '../mathematical-engine/models/mode-resonance.mjs?v=91';
self.onmessage=event=>{
 const {spec,settings}=event.data;
 try{self.postMessage({ok:true,output:scanModes(spec,settings)})}
 catch(error){self.postMessage({ok:false,error:error instanceof Error?error.message:'Mode scan failed'})}
};
