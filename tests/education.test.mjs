import {mountEducation,EDUCATION_LEVELS} from '../shared-components/education.mjs';
import assert from 'node:assert/strict';
function fixture(levels) {
  let cb;
  const cards=levels.map(level=>({dataset:{level},hidden:false,open:false}));
  const status={textContent:''};
  const select={value:'all',addEventListener:(event,fn)=>{assert.equal(event,'change');cb=fn}};
  const control={hidden:true,querySelector:()=>select};
  const section={querySelector:s=>s.includes('control')?control:status,querySelectorAll:()=>cards};
  return {section,cards,select,control,status,change:x=>{select.value=x;cb()}};
}
const f=fixture(EDUCATION_LEVELS);
assert.equal(mountEducation(f.section),true);assert.equal(f.control.hidden,false);
f.cards[0].open=true;
for(const level of EDUCATION_LEVELS){
  f.change(level);
  assert.deepEqual(f.cards.filter(c=>!c.hidden).map(c=>c.dataset.level),[level]);
  assert.match(f.status.textContent,new RegExp(level,'i'));
}
f.change('all');assert.equal(f.cards.filter(c=>!c.hidden).length,5);assert.equal(f.cards[0].open,true);
f.change('research');assert.equal(mountEducation(f.section),true);assert.equal(f.select.value,'research');
f.change('bogus');assert.equal(f.cards.filter(c=>!c.hidden).length,5);
for(const levels of [['foundation'],[...EDUCATION_LEVELS,'unknown'],[...EDUCATION_LEVELS,undefined]]){
  const g=fixture(levels);assert.equal(mountEducation(g.section),false);assert.equal(g.control.hidden,true);
  assert.ok(g.cards.every(x=>!x.hidden));
}
console.log('PASS all five filters, all-level reset, native open state, invalid and incomplete fallback');
