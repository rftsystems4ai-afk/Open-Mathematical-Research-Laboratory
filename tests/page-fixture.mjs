// Run real page modules with lightweight DOM doubles. Does not test layout,
// native controls, painting, downloads or service worker lifecycle.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

let elements,downloads;
const get=id=>elements.get(id);
class Element {
  children=[];dataset={};style={};files=[];options=[];_value='';set value(v){this._value=String(v)} get value(){return this._value} textContent='';checked=false;
  set id(v){this._id=v;elements.set(v,this)} get id(){return this._id}
  focus(){}
  set innerHTML(v){this.html=v;parse(v)}
  get innerHTML(){return this.html}
  setAttribute(k,v){this[k]=v}
  getAttribute(k){return this[k]}
  append(...els){if(this.select&&!this.children.length)this.value=els[0].value;this.children.push(...els)}
  replaceChildren(...els){if(this.select)this.value='';this.textContent='';this.html='';this.children=els}
  querySelector(){return this.children.flatMap(e=>e.children??[]).find(e=>e.invalid)??null}
  querySelectorAll(){return this.children.flatMap(e=>e.children??[]).filter(e=>e.type==='range')}
  addEventListener(k,v){this['on'+k]=v}
  getContext(){
    if(!this.ctx){
      this.calls=[];
      this.ctx=new Proxy({},{get:(_,k)=>(...args)=>{
        if(k==='clearRect')this.calls.length=0;
        this.calls.push([k,...args]);
      }});
    }
    return this.ctx;
  }
  insertRow(){const row=new Element();this.append(row);return row}
  click(){if(this.href)downloads.push(this.href);return this.onclick?.()}
  setCustomValidity(s){this.invalid=Boolean(s)}
  remove(){}
}
function parse(src){
  for(const match of src.matchAll(/<[^<>]+?\bid="([^"]+)"[^<>]*>/g)){
    const e=new Element(); e.id=match[1];e.value=/value="([^"]*)"/.exec(match[0])?.[1]??'';
    e.checked=match[0].includes(' checked');
    for(const k of ['step','min','max','type'])e[k]=new RegExp(k+'="([^"]+)"').exec(match[0])?.[1]??'';
    if(match[0].startsWith('<select')){e.select=true;
      const s=src.slice(match.index).split('</select>')[0];
      e.options=[...s.matchAll(/<option([^>]*)>([^<]*)/g)].map(([,a,v])=>({value:/value="([^"]*)"/.exec(a)?.[1]??v,selected:a.includes('selected')}));
      e.value=(e.options.find(o=>o.selected)??e.options[0])?.value??'';
    }
  }
}
const store=new Map();
Object.assign(globalThis,{
  window:globalThis,location:{search:''},cancelAnimationFrame(){},addEventListener(){},
  confirm:()=>true,prompt:()=> 'Audit',localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  document:{getElementById:get,createElement:()=>new Element(),createElementNS:()=>new Element(),
    addEventListener(){},querySelectorAll:()=>[],body:new Element()}
});
async function load(page){
  elements=new Map();downloads=[];
  const html=readFileSync(new URL('../'+page+'.html',import.meta.url),'utf8');
  parse(html.split('<script')[0]);
  const tag=html.match(/<script\b([^>]*\btype="module"[^>]*)>([\s\S]*?)<\/script>/);
  assert.ok(tag,'Missing module script on '+page);
  const src=tag[1].match(/\bsrc="([^"]+)"/)?.[1];
  const pageURL=new URL('../'+page+'.html',import.meta.url);
  const moduleURL=src?new URL(src,pageURL):pageURL;
  const script=(src?readFileSync(moduleURL,'utf8'):tag[2]).replace(/(from\s+['"])(\.{1,2}\/[^'"]+)(['"])/g,(_,start,path,end)=>start+new URL(path,moduleURL).href+end).replace(/new URL\((['"])(\.{1,2}\/[^'"]+)\1,\s*import\.meta\.url\)/g,(_,quote,path)=>'new URL('+JSON.stringify(new URL(path,moduleURL).href)+')');
  try{await import('data:text/javascript;base64,'+Buffer.from(script).toString('base64'))}
  catch(e){throw Error(page+': '+e.message+' '+e.stack.split('\n')[1]?.slice(-20))}
}
function apply(s){
  const input=get('expr');input.value=s;input.oninput();
  if(get('apply'))get('apply').click();else get('form').onsubmit({preventDefault(){}});
}
async function download(id){
  await get(id).click();
  const url=downloads.pop();
  assert.ok(url,'Missing download for '+id);
  return (await fetch(url)).text();
}
async function upload(data){
  get('portableLoad').files=[new File([data],'audit.json')];
  await get('portableLoad').onchange();
}
export {load,get,apply,download,upload};
