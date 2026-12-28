import {recognise} from '../mathematical-engine/storage/portable.mjs?v=89';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs?v=89';
import {modes,assessments,fields,visibleFields,emptyDraft,upgradeNotebook,hasWork,entryFromDraft,mergeNotebook,importAttachment,draftText,notebookFilename} from '../mathematical-engine/storage/notebook.mjs?v=89';

const $=id=>document.getElementById(id);
const oldKey='omrl-notebook-v1',key='omrl-notebook-v2';
const copy=v=>JSON.parse(JSON.stringify(v));
const elt=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const button=(label,action)=>{const b=elt('button',label);b.type='button';b.onclick=action;return b};
const status=s=>{$('status').textContent=s};
let records=[],attachments=[],available=true,busy=false,pendingNotice=null,restoreRevision=0;
let recordBaseline=null,draftBaseline=null,oldRecordBaseline=null,oldDraftBaseline=null;
function unchanged(storageKey,baseline,legacyKey,legacyBaseline){
 if(localStorage.getItem(storageKey)!==baseline||(baseline===null&&localStorage.getItem(legacyKey)!==legacyBaseline))throw Error('Notebook changed in another tab. Export your current work and reload before saving; stored data was not overwritten');
}
function ask(message){
 const d=$('confirmation');
 if(typeof d?.showModal!=='function')return Promise.resolve(window.confirm(message));
 if(d.open)return Promise.resolve(false);
 $('confirmMessage').textContent=message;d.returnValue='cancel';
 return new Promise(resolve=>{
   d.addEventListener('close',()=>resolve(d.returnValue==='yes'),{once:true});
   d.showModal();
 });
}
function filename(suggested,extension='json'){
 return notebookFilename(suggested,$('exportName')?.value||'',extension,new Date().toISOString().replace(/[:.]/g,'-'),crypto.randomUUID());
}
const sectionControls=new Map();

function renderFields(){
  for(const [id,[label,help]] of Object.entries(fields)){
    const d=elt('details');d.className='structure-field';d.dataset.field=id;
    const sum=elt('summary',label),p=elt('p',help),lab=elt('label',label),area=elt('textarea');
    area.id='research-'+id;area.rows=4;area.maxLength=20000;lab.htmlFor=area.id;
    d.append(sum,p,lab,area);$('fields').append(d);sectionControls.set(id,{details:d,summary:sum,area});
    area.oninput=()=>{updateMode();saveDraft()};
  }
  for(const [value,label] of Object.entries(assessments)){
    const o=elt('option',label);o.value=value;$('assessment').append(o);
  }
}
function readDraft(){
  const sections={};for(const [k,{area}] of sectionControls)if(area.value)sections[k]=area.value;
  return {title:$('title').value,notes:$('notes').value,mode:$('mode').value,assessment:$('assessment').value,sections,experiments:copy(attachments)};
}
function updateMode(openFirst=false){
  const mode=$('mode').value,visible=visibleFields[mode];
  $('modeHelp').textContent={quick:'A simple title, notes and optional experiments. Ideal for everyday mathematical working.',guided:'Optional prompts for a question, assumptions, experiments, findings and next steps.',formal:'Optional sections for definitions, derivations, proof, counterexamples, references and independent review notes.'}[mode];
  $('structure').hidden=mode==='quick';
  let hiddenContent=mode==='quick'&&!!$('assessment').value;
  for(const [id,{details,summary,area}] of sectionControls){
    details.hidden=!visible.includes(id);if(details.hidden&&area.value)hiddenContent=true;
    summary.textContent=fields[id][0]+(area.value?' · contains notes':'');
  }
  $('preserved').hidden=!hiddenContent;
  if(openFirst&&visible.length&&!visible.some(id=>sectionControls.get(id).details.open))sectionControls.get(visible[0]).details.open=true;
}
function setDraft(d){
  $('title').value=d.title;$('notes').value=d.notes;$('mode').value=d.mode;$('assessment').value=d.assessment;
  for(const [id,{area,details}] of sectionControls){area.value=d.sections[id]||'';details.open=false}
  attachments=copy(d.experiments);$('file').value='';updateMode(true);renderAttachments();
}
function readStorage(){
  // Copy forward on first write. Version 1 data is never overwritten by the new editor.
  try{
    const current=localStorage.getItem(key);
    const old=current===null?localStorage.getItem(oldKey):null;recordBaseline=current;oldRecordBaseline=old;
    const b=current!==null?upgradeNotebook(JSON.parse(current)):
      upgradeNotebook({version:1,records:JSON.parse(old||'[]')});
    records=b.records;
  }catch(e){available=false;records=[];status('Storage unavailable or unreadable. Existing research will not be overwritten.')}
  try{
    const saved=localStorage.getItem(key+'-draft'),legacy=saved===null?localStorage.getItem(oldKey+'-draft'):null;draftBaseline=saved;oldDraftBaseline=legacy;
    const current=saved!==null?upgradeNotebook(JSON.parse(saved)):
      legacy!==null?upgradeNotebook({version:1,records:[],draft:JSON.parse(legacy)}):null;
    if(current?.draft){setDraft(current.draft);$('draftStatus').textContent='Local draft recovered.'}
  }catch(e){available=false;$('draftStatus').textContent='Draft recovery failed; stored data will not be overwritten.'}
}
function saveDraft(){
  try{
    if(!available)throw Error('Storage unavailable');
    const payload={version:2,records:[],draft:readDraft()};recognise(payload);
    unchanged(key+'-draft',draftBaseline,oldKey+'-draft',oldDraftBaseline);const serialized=JSON.stringify(payload);localStorage.setItem(key+'-draft',serialized);draftBaseline=serialized;
    $('draftStatus').textContent='Draft saved locally.';$('protection').textContent='External backup not verified.';
    return true;
  }catch(e){$('draftStatus').textContent='Draft NOT saved: '+e.message+'. Save Work or copy your notes to a safe location.';return false}
}
function persist(next){
  if(!available)throw Error('Storage unavailable; export your draft instead.');
  const payload={version:2,records:next};recognise(payload);
  unchanged(key,recordBaseline,oldKey,oldRecordBaseline);const serialized=JSON.stringify(payload);localStorage.setItem(key,serialized);recordBaseline=serialized;records=next;render();
  $('protection').textContent='Local changes saved; external backup not verified. Export a fresh backup.';
}
function draftBusy(state){
  busy=state;for(const id of ['file','keep','backup','newDraft','uploadWork','title','notes','mode','assessment','outline','insertOutline','shareDraft','exportDraft','exportName'])if($(id))$(id).disabled=state;
  for(const {area} of sectionControls.values())area.disabled=state;
  renderAttachments();
}
function attachmentLabel(a){
  return (a.experiment.module||'Legacy explorer data')+' · '+(a.integrity==='checksum-matched'?'Recorded as checksum matched at import; original file not rechecked here':'Legacy / no original checksum confirmation');
}
function renderAttachments(){
  $('attachments').replaceChildren();$('attachmentCount').textContent=attachments.length?attachments.length+' experiment'+(attachments.length===1?'':'s')+' attached.':'No experiments attached.';
  attachments.forEach((a,i)=>{
    const row=elt('div');row.className='attachment-row';const info=elt('div');info.append(elt('strong',a.name),elt('small',attachmentLabel(a)));
    const remove=button('Remove',()=>{if(busy)return;attachments=attachments.filter((_,j)=>j!==i);renderAttachments();saveDraft()});remove.disabled=busy;
    remove.setAttribute('aria-label','Remove '+a.name+' from draft');row.append(info,remove);$('attachments').append(row);
  });
}
$('file').onchange=async()=>{
  if(busy)return;const files=[...$('file').files];if(!files.length)return;
  draftBusy(true);
  try{
    if(attachments.length+files.length>12)throw Error('Maximum 12 experiments per investigation');
    if(files.some(f=>f.size>1000000))throw Error('Maximum 1 MB per experiment file');
    const parsed=await Promise.all(files.map(async f=>importAttachment(await f.text(),f.name)));
    const proposed=[...attachments,...parsed];
    // Reject the entire selection before changing the draft if it cannot be exported.
    await seal({version:2,records:[],draft:{...readDraft(),experiments:proposed}});
    attachments=proposed;saveDraft();status(parsed.length+' experiment file'+(parsed.length===1?'':'s')+' added to the draft. No mathematical certification is implied.');
  }catch(e){status('No selected files added: '+e.message)}
  finally{$('file').value='';draftBusy(false)}
};
async function download(payload,suggested){
  try{
    const name=filename(suggested);const data=await seal(payload);
    saveBlob(data,name,'application/json');return true;
  }catch(e){status(e.message+(e.message.includes('size')?'. Save individual investigations or remove large draft attachments.':''));return false}
}
function saveBlob(data,name,type){
  const u=URL.createObjectURL(new Blob([data],{type}));const a=elt('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
async function saveAttached(a){
  try{
    const x=a.experiment;
    if(x.format==='omrl-experiment')await download(x,'omrl-'+x.module.replace('.html',''));
    else{
      const name=filename('omrl-legacy-experiment');saveBlob(JSON.stringify(x,null,2),name,'application/json');
    }
  }catch(e){status(e.message)}
}
async function shareRecord(r){
  try{
    const data=await seal({version:2,records:[r]});const file=new File([data],'omrl-investigation.json',{type:'application/json'});
    if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file],title:r.title});
    else if(await download({version:2,records:[r]},'omrl-investigation'))status('Export requested. Share the file from Files.');
  }catch(e){if(e.name!=='AbortError')status('Sharing failed: '+e.message)}
}
function render(){
  $('list').replaceChildren();const query=$('search').value.toLowerCase();
  const shown=records.filter(r=>draftText(r).toLowerCase().includes(query)).sort((a,b)=>$('sort').value==='title'?a.title.localeCompare(b.title):$('sort').value==='old'?Date.parse(a.created)-Date.parse(b.created):Date.parse(b.created)-Date.parse(a.created));
  $('count').textContent=shown.length+' of '+records.length+' investigations';
  for(const r of shown){
    const a=elt('article');a.append(elt('h3',r.title));
    const meta=elt('p',new Date(r.created).toLocaleString()+' · '+modes[r.mode]+' · '+r.experiments.length+' attached experiment'+(r.experiments.length===1?'':'s'));meta.className='record-meta';a.append(meta);
    if(r.assessment)a.append(elt('p','Author assessment (not OMRL verification): '+assessments[r.assessment]));
    if(r.notes)a.append(elt('pre',r.notes));
    const relevant=Object.entries(fields).filter(([k])=>r.sections[k]);
    if(relevant.length){
      const d=elt('details');d.append(elt('summary','Research sections ('+relevant.length+')'));
      for(const [k,[label]] of relevant){const s=elt('section');s.className='record-section';s.append(elt('h4',label),elt('pre',r.sections[k]));d.append(s)}a.append(d);
    }
    if(r.experiments.length){
      const d=elt('details');d.append(elt('summary','Attached experiments ('+r.experiments.length+')'));
      for(const x of r.experiments){const row=elt('div');row.className='attachment-row';const info=elt('div');info.append(elt('strong',x.name),elt('small',attachmentLabel(x)));row.append(info,button('Save experiment',()=>saveAttached(x)));d.append(row)}a.append(d);
    }
    const actions=elt('div');actions.className='buttons';
    actions.append(button('Save Work (this investigation)',()=>download({version:2,records:[r]},'omrl-investigation')),
      button('Share investigation',()=>shareRecord(r)),
      button('Continue as new investigation',async()=>{
        if(busy){status('Wait until the file selection finishes.');return}
        if(hasWork(readDraft())&&!await ask('Replace the current draft? Save it first if needed.'))return;
        const {id,created,...d}=r;setDraft(d);saveDraft();$('title').focus();status('Copied all notes and experiments into the draft. Original investigation remains unchanged.');
      }),
      button('Delete',async()=>{if(busy){status('Wait until the current operation finishes.');return}if(await ask('Delete this local investigation?'))try{persist(records.filter(x=>x.id!==r.id))}catch(e){status(e.message)}}));
    a.append(actions);$('list').append(a);
  }
}
$('form').onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  draftBusy(true);
  try{
    const d=readDraft();if(!d.title.trim())throw Error('Enter an investigation title');
    const r=entryFromDraft(d,crypto.randomUUID(),new Date().toISOString());
    await seal({version:2,records:[r]}); // Ensure every new saved record has a valid individual export.
    persist([r,...records]);setDraft(emptyDraft());
    if(saveDraft())status('Investigation saved locally. Use Save Work for an external backup.');
    else status('Investigation saved locally, but clearing the stored draft failed.');
  }catch(e){status(e.message)}
  finally{draftBusy(false)}
};
$('newDraft').onclick=async()=>{
  if(hasWork(readDraft())&&!await ask('Clear this draft? Saved investigations will remain.'))return;
  setDraft(emptyDraft());if(saveDraft())status('Draft cleared. Saved investigations unchanged.');else status('Current tab draft cleared; stored draft unchanged because saving was refused.');
};
$('backup').onclick=async()=>{
  if(busy)return;
  if(await download({version:2,records,draft:readDraft()},'omrl-notebook'))$('protection').textContent='Export requested. Verify the file in Files.';
};
async function restoreFile(f,fromHome=false){
  if(!f||busy)return;const token=++restoreRevision;draftBusy(true);
  try{
    if(f.size>5000000)throw Error('Select a work file up to 5 MB');
    const {work}=await unseal(await f.text());if(token!==restoreRevision)return;if(work.kind!=='notebook')throw Error('Open this experiment in '+work.payload.module);
    const merged=mergeNotebook({version:2,records,draft:readDraft()},work,crypto.randomUUID(),new Date().toISOString());
    if(!await ask('Upload saved work without replacing existing investigations or the current draft?')||token!==restoreRevision)return;
    persist(merged.records);status('Work uploaded locally. Any backed-up draft is preserved as a separate investigation.');
    if(fromHome)completePending();
  }catch(e){if(token===restoreRevision)status(e.message)}
  finally{$('restore').value='';draftBusy(false)}
}
$('uploadWork').onclick=()=>$('restore').click();$('restore').onchange=()=>restoreFile($('restore').files[0]);
function cancelPending(){restoreRevision++;completePending();status('Pending restoration cancelled. Existing research unchanged.')}
function completePending(){
  try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname+location.hash);pendingNotice?.remove()}catch(e){status('Work restoration finished, but temporary upload cleanup failed.')}
}
async function pendingUpload(){
  if(new URLSearchParams(location.search).get('restore')!=='1')return;
  try{
    const raw=sessionStorage.getItem('omrl-pending-upload');if(!raw)return;
    const {work}=await unseal(raw);if(work.kind!=='notebook')throw Error('Choose a notebook backup.');
    const n=elt('section','Work file ready to restore. Current research will remain. ');n.className='notice';pendingNotice=n;
    n.append(button('Restore Work',()=>restoreFile(new File([raw],'omrl-work.json'),true)),button('Cancel',cancelPending));
    document.querySelector('main').prepend(n);
  }catch(e){status('Pending work unavailable: '+e.message)}
}
const outlines={general:['Research question','Assumptions','Method','Findings','Limitations','Next steps','References'],proof:['Statement','Definitions and assumptions','Derivation','Proof obligations','Counterexamples considered','Conclusion','References'],numerical:['Objective','Equation and parameters','Initial and boundary conditions','Method and resolution','Results','Convergence and error','Reproduction instructions'],failure:['Original objective','Attempted method','Failure or counterexample','Evidence','What remains valid','Alternative approaches']};
$('insertOutline').onclick=()=>{
  const old=$('notes').value;const addition=outlines[$('outline').value].map(h=>'## '+h+'\n\n').join('\n');
  const next=old+(old?'\n\n':'')+addition;if(next.length>20000){status('Outline would exceed the notes limit.');return}
  $('notes').value=next;saveDraft();$('notes').focus();
};
function saveText(){
  try{const name=filename('omrl-notes','md');saveBlob(draftText(readDraft()),name,'text/markdown;charset=utf-8')}catch(e){status(e.message)}
}
$('exportDraft').onclick=saveText;
$('shareDraft').onclick=async()=>{
  try{if(navigator.share)await navigator.share({title:$('title').value,text:draftText(readDraft())});else saveText()}
  catch(e){if(e.name!=='AbortError')status('Sharing failed; use Save notes.')}
};

renderFields();setDraft(emptyDraft());readStorage();render();
window.addEventListener('storage',e=>{if([key,key+'-draft',oldKey,oldKey+'-draft'].includes(e.key))status('Notebook storage changed in another tab. Export unsaved notes and reload before saving.');});
for(const id of ['title','notes'])$(id).oninput=saveDraft;
$('mode').onchange=()=>{updateMode(true);saveDraft()};
$('assessment').onchange=()=>{updateMode();saveDraft()};
$('sort').onchange=render;$('search').oninput=render;
pendingUpload();
