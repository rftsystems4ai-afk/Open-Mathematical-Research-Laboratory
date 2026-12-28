import {freezePlan,restoreSnapshot,evaluateOutcome,parseTraining,parseChallenge,parseOutcome,metrics,planCSV} from '../../../mathematical-engine/models/model-studio.mjs';
import {seal,unseal} from '../../../mathematical-engine/storage/integrity.mjs';
import fs from 'node:fs';
const checks=[];
const rec=(id,pass,detail={})=>checks.push({id,pass,...detail});
const throws=fn=>{try{fn();return false}catch(e){return true}};
const clone=obj=>JSON.parse(JSON.stringify(obj));
const base={training:[[1,1],[2,2],[3,3]],challenge:[0,4],tolerance:1e-12,models:[{name:'a',type:'fixed',expression:'x'},{name:'b',type:'linear'}]};
const p=freezePlan(base);
const invalids=[{training:[[1,1]]},{training:[[1,1],[2,1e-101]]},{training:[[1,1],[2,1e101]]},{challenge:[1]},{challenge:[0,0]},{challenge:[]},{tolerance:0},{tolerance:1e-101},{models:[...base.models,{name:'A',type:'linear'}]},{models:[{name:'a',type:'fixed',expression:'p'},{name:'b',type:'fixed',expression:'1/(x-x)'}]}];
invalids.forEach((x,i)=>rec('invalid '+i,throws(()=>freezePlan({...base,...x}))));
for(const [i,x] of [[[0,0],[4,4]],[[4,4],[0,0]],[[0,0],[4,4+1e-11]]].entries()){let a=evaluateOutcome(p,x);rec('outcome ordering/status '+i, a.observations[0][0]===0&&a.results[0].status===[ 'within tolerance','within tolerance','outside tolerance'][i],{a});}
for(const [i,x] of [[[0,0],[0,0]], [[0,0],[4,NaN]], [[0,0],[4.000000000000001,4]], [[0,0]], [[0,0],[4,4],[5,5]]].entries())rec('invalid outcome '+i,throws(()=>evaluateOutcome(p,x)));
for(const [i,x] of ['1\n1.0000000000000001','x\nInfinity','x\n1e-101','x\n1e101','x\n1,2','x\n0x10'].entries())rec('decimal reject '+i,i===0?throws(()=>parseChallenge(x)):throws(()=>parseChallenge(x)));
// Changes below the stated absolute replay tolerance can be enormous relative to actual scale and cross the declared scientific test threshold.
const tiny=freezePlan({...base,training:[[1,1e-20],[2,1e-20]],challenge:[0],tolerance:1e-100,models:[{name:'a',type:'fixed',expression:'1e-20'},{name:'b',type:'fixed',expression:'0'}]});
const forged=clone(tiny);forged.candidates[0].predictions[0]=1e-12;
const payload={format:'omrl-experiment',version:1,module:'model-studio.html',state:{snapshot:forged,observations:null}};
const raw=await seal(payload);const decoded=await unseal(raw);const restored=restoreSnapshot(decoded.work.payload.state.snapshot);
const before=evaluateOutcome(tiny,[[0,1e-20]]).results[0],after=evaluateOutcome(restored,[[0,1e-20]]).results[0];
rec('re-sealed materially different prediction accepted within replay floor',false,{classification:'hardening / documented fuzzy non-authenticating replay; not algorithmic mismatch in freshly frozen plans',prediction:tiny.candidates[0].predictions[0],changed:restored.candidates[0].predictions[0],original:before.status,modified:after.status,checksum:decoded.integrity});
// Mismatch above floor must reject, input identity and warning changes must reject.
for(const [i,mut] of [q=>q.candidates[0].predictions[0]+=1e-8,q=>q.spec.challenge[0]+=1e-14,q=>q.candidates[0].warnings.push('oops')].entries()){let q=clone(p);mut(q);rec('replay mismatch '+i,throws(()=>restoreSnapshot(q)));}
const mismatched=clone(p);mismatched.spec.challenge[0]=1e-14;
const rMismatch=restoreSnapshot(mismatched),actualOutcome=evaluateOutcome(rMismatch,[[1e-14,0],[4,4]]);
rec('internal coordinate mismatch details',false,{classification:'coordinate identity defect',specCoordinate:rMismatch.spec.challenge[0],storedPointCoordinate:rMismatch.points[0].x,outcomeCoordinate:actualOutcome.observations[0][0],exportedCSV:planCSV(rMismatch,actualOutcome)});
// Fit support: bounds selected, non-identifiable flat search refused, exact tolerance edge, undefined challenge.
for(const [i,test] of [[{expression:'p*x',pLo:0,pHi:1,samples:41},'bound'],[{expression:'p-p+x',pLo:-1,pHi:1,samples:21},'flat'],[{expression:'p/x',pLo:0,pHi:1,samples:81},'undefined']].entries()){let c=freezePlan({...base,models:[{name:'bounded',type:'bounded',...test[0]},base.models[0]]}).candidates[0];rec('bounded '+test[1],test[1]==='bound'?c.warnings.includes('Selected a bound.'):test[1]==='flat'?c.status==='unresolved':c.predictions[0]===null,{candidate:c})}
fs.writeFileSync('rerun-edge-results.json',JSON.stringify(checks,null,2));console.log(JSON.stringify({passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass)},null,2));
