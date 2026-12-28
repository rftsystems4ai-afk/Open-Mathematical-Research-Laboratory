import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=92';
self.onmessage=event=>{
 const {spec,action,options}=event.data;
 try{self.postMessage({ok:true,output:runResearchAction(spec,action,options)})}
 catch(error){self.postMessage({ok:false,error:error instanceof Error?error.message:'Calculation failed'})}
};
