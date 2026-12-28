import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unseal} from '../mathematical-engine/storage/integrity.mjs';
import {calculateFit,fitCSV} from '../mathematical-engine/models/model-fit.mjs';
const fixture=JSON.parse(fs.readFileSync(new URL('../verification/model-fit-live-example-2026-12-28.json',import.meta.url),'utf8'));
for(const k of ['work','csv'])assert.equal(createHash('sha256').update(fixture[k]).digest('hex'),fixture.sha256[k]);
const saved=await unseal(fixture.work);assert.equal(saved.integrity,'checksum-matched');
const fit=calculateFit(saved.work.payload.state.fit),newCSV=fitCSV(fit);
const rows=s=>s.trim().split('\n').map(r=>r.split(','));
const a=rows(fixture.csv),b=rows(newCSV);assert.equal(a.length,b.length);
let changed=0,maxAbsolute=0;for(let i=0;i<a.length;i++)for(let j=0;j<a[i].length;j++){
 if(a[i][j]===b[i][j])continue;
 assert.ok(i>0&&j>=4,'Non-numeric or data discrepancy');const x=Number(a[i][j]),y=Number(b[i][j]);assert.ok(Number.isFinite(x)&&Number.isFinite(y));
 const err=Math.abs(x-y);maxAbsolute=Math.max(maxAbsolute,err);assert.ok(err<=1e-11*Math.max(1,Math.abs(x),Math.abs(y)));changed++;
}
const report={sourceRelease:fixture.tested_release,checksum:'matched',csvByteIdentical:newCSV===fixture.csv,changedNumericFields:changed,maximumAbsoluteDifference:maxAbsolute,observations:fit.rows.length,training:fit.training,holdout:fit.holdout,coefficients:fit.coefficients,svgChecks:fixture.svg_checks,node:process.version};
console.log(JSON.stringify(report,null,2));
