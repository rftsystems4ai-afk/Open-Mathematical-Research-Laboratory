export function chooseFilename(suggested,extension='json'){
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const base=String(suggested).replace(/\.[^.]+$/,'');
 const answer=window.prompt('Name your saved work. A unique reference will be added to protect earlier files.',base+'-'+stamp);
 if(answer===null)return null;
 const clean=answer.trim().replace(/[^\p{L}\p{N}_ -]/gu,'-').slice(0,100);
 if(!clean)throw Error('Enter a filename before saving');
 return clean+'-'+crypto.randomUUID()+'.'+extension;
}
