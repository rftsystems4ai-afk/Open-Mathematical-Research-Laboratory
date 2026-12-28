import fs from 'node:fs';
import {calculateComparison} from '../mathematical-engine/models/comparison.mjs';
const states=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(states.map(s=>calculateComparison(s))));
