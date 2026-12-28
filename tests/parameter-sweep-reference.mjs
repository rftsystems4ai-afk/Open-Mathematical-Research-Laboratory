import fs from 'node:fs';
import {calculateSweep} from '../mathematical-engine/models/parameter-sweep.mjs';
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(calculateSweep)));
