import {readFileSync} from 'node:fs';
import {analyseMode,compareModeBackgrounds} from '../mathematical-engine/models/mode-resonance.mjs';
const a=JSON.parse(readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(a.map(c=>c.spec.comparisonBackground?compareModeBackgrounds(c.spec,c.options):analyseMode(c.spec,c.options))));
