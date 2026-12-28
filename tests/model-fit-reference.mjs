import fs from 'node:fs';
import {calculateFit} from '../mathematical-engine/models/model-fit.mjs';
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(calculateFit)));
