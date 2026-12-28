import {readFileSync} from 'node:fs';
import {precisionEnclosure} from '../mathematical-engine/parser/precision-enclosure.mjs';
const a=JSON.parse(readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(a.map(precisionEnclosure)));
