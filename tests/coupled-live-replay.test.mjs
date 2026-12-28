import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runResearchAction} from '../mathematical-engine/models/coupled-system-workflow.mjs?v=89';
const prior=JSON.parse(readFileSync(new URL('../verification/coupled-system-live-example-2026-12-28.json',import.meta.url),'utf8'));
const newResult=runResearchAction(prior.spec,prior.action,prior.settings);
assert.equal(JSON.stringify(newResult.result),JSON.stringify(prior.result));
assert.equal(prior.result.summary.withinThreshold,12);
console.log('Actual browser-exported 12-trial synthetic campaign replay is byte-identical for result object.');
