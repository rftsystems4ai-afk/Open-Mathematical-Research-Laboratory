import {compile} from '../../../mathematical-engine/parser/expression.mjs';
import {analyseFunction} from '../../../mathematical-engine/models/function-analysis.mjs';
import {calculateComparison} from '../../../mathematical-engine/models/comparison.mjs';
import {calculateSweep} from '../../../mathematical-engine/models/parameter-sweep.mjs';
let input=''; for await(const part of process.stdin) input+=part;
const out=JSON.parse(input).map(({mode,settings})=>{
 try{
 if(mode==='parser'){let e=compile(settings.expression);return {value:e.evaluate(settings.bindings),exact:e.exactValue,variables:e.variables,screen:settings.box?e.screen(settings.box):undefined}}
 if(mode==='analysis')return analyseFunction(settings);
 if(mode==='comparison')return calculateComparison(settings);
 if(mode==='sweep')return calculateSweep(settings);
 }catch(e){return {error:e.message}}
});console.log(JSON.stringify(out));
