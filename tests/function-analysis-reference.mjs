import fs from 'node:fs';
import {analyseFunction} from '../mathematical-engine/models/function-analysis.mjs';
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(cases.map(analyseFunction)));
