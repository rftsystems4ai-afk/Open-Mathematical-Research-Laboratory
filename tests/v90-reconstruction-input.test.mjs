import assert from 'node:assert/strict';
import {validateReconstruction,reconstructEquations} from '../mathematical-engine/models/equation-reconstruction.mjs';
const good={variables:['x'],terms:['1','x'],rows:[[0,2],[1,5],[2,8],[3,11]],trainCount:3,maxTerms:2};
const sparse=[{variables:Array(1)},{terms:Array(1),maxTerms:1},{rows:[[0,2],,[2,8],[3,11]]},{rows:[[0,2],[1,5],[2,8],[3,,]]},{rows:[[0,2],[,5],[2,8],[3,11]]},{trainCount:undefined,roles:['training','training','training',,]}];
for(const s of sparse){const input={...good,...s};assert.throws(()=>validateReconstruction(input));assert.throws(()=>reconstructEquations(input));}
assert.ok(reconstructEquations(good).candidates.some(c=>c.status==='fitted'));
console.log('Sparse variable, term, row, component and role arrays rejected.');
