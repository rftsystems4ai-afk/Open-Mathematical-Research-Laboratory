import {encloseRationalBox} from '../mathematical-engine/models/rational-enclosure.mjs?v=91';
let input='';for await(const s of process.stdin)input+=s;
console.log(JSON.stringify(JSON.parse(input).map(encloseRationalBox)));
