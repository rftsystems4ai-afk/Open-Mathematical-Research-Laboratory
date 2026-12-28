import {onGrid} from '../mathematical-engine/models/grid.mjs';
import {representable} from '../mathematical-engine/parser/arithmetic.mjs';
import {seal,unseal} from '../mathematical-engine/storage/integrity.mjs';
import {chooseFilename} from '../mathematical-engine/storage/filename.mjs';

export const get=id=>document.getElementById(id);
export function text(id,value){get(id).textContent=String(value)}
export function element(tag,value){
  const el=document.createElement(tag);
  el.textContent=String(value);
  return el;
}
export function setup({module,defaults,limits,calculate,render,csv,prepare}){
  const fields=Object.keys(defaults);
  let current=null,generation=0;
  const outputs=['portableSave','csv'];
  function clear(){
    current=null;
    get('results').hidden=true;
    for(const id of outputs)get(id).disabled=true;
  }
  function draw(changed){
    generation++;
    clear();
    text('error','');text('portableStatus','');text('notice','');
    try{
      const state={};
      for(const key of fields){
        const field=get(key);
        let v=field.value;
        if(Object.hasOwn(limits,key)){
          const rule=limits[key];
          const spec=Array.isArray(rule)?rule:[0,rule==='n'?state.n:rule];
          const [min,max,den=1]=spec;
          const slider=get(key+'Range');
          slider.max=max;
          if(changed==='n'&&key==='k'&&/^\d+$/.test(v)&&Number(v)>max){
            v=String(max);field.value=v;
            text('notice','The selection was reduced to '+v+' to match the new total.');
          }
          const valid=Array.isArray(rule)
            ?/^-?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(v)&&representable(v)&&onGrid(+v,spec)
            :/^[0-9]{1,4}$/.test(v)&&Number(v)<=max;
          field.setAttribute('aria-invalid',String(!valid));
          slider.disabled=max===0;
          // A malformed entry must not masquerade as the last valid thumb.
          slider.hidden=!valid;
          if(!valid)throw Error(field.getAttribute('aria-label')+' must be '+(den===1?'a whole number':'in steps of '+1/den)+' from '+min+' to '+max+'.');
          v=Number(v);
          slider.value=v;
          if(+slider.value!==v)throw Error('The slider cannot represent this entry.');
        }
        state[key]=v;
      }
      if(prepare)prepare(state,changed);
      const result=calculate(state);
      render(state,result);
      current={state,result};
      get('results').hidden=false;
      for(const id of outputs)get(id).disabled=false;
    }catch(e){
      text('error',e.message);
      if(get('position')){
        get('first').disabled=false;
        for(const id of ['back','next','last'])get(id).disabled=true;
      }
    }
  }
  function load(state){
    // Validate the entire file before changing any visible field.
    if(!state||typeof state!=='object'||Array.isArray(state)||Object.keys(state).length!==fields.length||
       fields.some(k=>!Object.hasOwn(state,k)||typeof state[k]!==typeof defaults[k]))
      throw Error('Invalid experiment settings');
    calculate(state);
    for(const k of fields)get(k).value=state[k];
    draw();
  }
  for(const k of fields){
    const update=()=>draw(k);
    get(k).oninput=update;
    if(Object.hasOwn(limits,k)){
      const slider=get(k+'Range');
      slider.oninput=()=>{get(k).value=slider.value;update()};
    }
  }
  get('reset').onclick=()=>load(defaults);
  function download(name,data,type){
    const u=URL.createObjectURL(new Blob([data],{type}));
    const link=document.createElement('a');
    link.href=u;link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(u),2000);
  }
  get('csv').onclick=()=>{
    try{
      if(!current)return;
      const name=chooseFilename('omrl-'+module.split('.')[0],'csv');
      if(name)download(name,csv(current.state,current.result),'text/csv;charset=utf-8');
    }catch(e){text('portableStatus',e.message)}
  };
  get('portableSave').onclick=async()=>{
    try{
      if(!current)return;
      const name=chooseFilename('omrl-'+module.split('.')[0]);
      if(!name)return;
      const start=generation;
      const data=await seal({format:'omrl-experiment',version:1,module,state:current.state});
      if(start!==generation)return;
      download(name,data,'application/json');
    }catch(e){text('portableStatus',e.message)}
  };
  get('portableUpload').onclick=()=>get('portableLoad').click();
  const pending=()=>{get('pending').hidden=true;
    try{sessionStorage.removeItem('omrl-pending-upload');history.replaceState(null,'',location.pathname)}catch{}};
  async function restore(file,home){
    const start=++generation;
    try{
      if(!file)return;
      if(file.size>5000000)throw Error('File exceeds 5 MB');
      const {work,integrity}=await unseal(await file.text());
      if(start!==generation)return;
      if(work.kind!=='experiment'||work.payload.module!==module)throw Error('Choose a file from this tool');
      if(integrity!=='checksum-matched')throw Error('This tool requires a checksummed experiment');
      load(work.payload.state);
      if(home)pending();
      text('portableStatus','Experiment restored. All results recalculated.');
    }catch(e){if(start===generation)text('portableStatus',e.message)}
    finally{get('portableLoad').value=''}
  }
  get('portableLoad').onchange=()=>restore(get('portableLoad').files[0],false);
  load(defaults);
  if(new URLSearchParams(location.search).get('restore')==='1'){
    try{
      const raw=sessionStorage.getItem('omrl-pending-upload');
      if(!raw)throw Error('No pending experiment');
      get('pending').hidden=false;
      get('restore').onclick=()=>restore(new File([raw],'work.json'),true);
      get('cancel').onclick=()=>{generation++;pending()};
    }catch(e){text('portableStatus',e.message)}
  }
  return {draw,load};
}
