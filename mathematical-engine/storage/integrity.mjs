import {recognise,decode} from './portable.mjs?v=91';
const LIMIT=5000000;
async function digest(text){
 const bytes=new TextEncoder().encode(text);
 if(bytes.length>LIMIT)throw Error('Work exceeds size limit');
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function seal(payload){
 const body=JSON.stringify(recognise(payload));
 const result=JSON.stringify({format:'omrl-integrity',version:1,algorithm:'SHA-256',body,checksum:await digest(body)});
 if(new TextEncoder().encode(result).length>LIMIT)throw Error('Work exceeds size limit');
 return result;
}
export async function unseal(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>LIMIT)throw Error('Work exceeds size limit');
 const x=JSON.parse(text);
 if(x?.format!=='omrl-integrity')return {work:decode(text),integrity:'unverified-legacy'};
 if(x.version!==1||x.algorithm!=='SHA-256'||typeof x.body!=='string'||typeof x.checksum!=='string'||!/^[a-f0-9]{64}$/.test(x.checksum))throw Error('Invalid integrity envelope');
 if(await digest(x.body)!==x.checksum)throw Error('Checksum mismatch; work not restored');
 return {work:decode(x.body),integrity:'checksum-matched'};
}
