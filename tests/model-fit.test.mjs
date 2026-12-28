import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateFit,parseData,fitCSV,validateFit} from '../mathematical-engine/models/model-fit.mjs';
const close=(x,y,t=1e-10)=>assert.ok(Math.abs(x-y)<=t*Math.max(1,Math.abs(y)),x+' != '+y);
const line=Array.from({length:10},(_,x)=>[x,2*x+1]);
test('exact line and every fifth holdout; fit does not use holdout y',()=>{
 const r=calculateFit({data:line,model:'linear',holdout:5});
 close(r.coefficients[0],10);close(r.coefficients[1],9);close(r.training.rmse,0);close(r.holdout.rmse,0);assert.equal(r.holdout.n,2);
 const noisy=line.map(([x,y],i)=>[x,i%5===4?y+100:y]);
 const q=calculateFit({data:noisy,model:'linear',holdout:5});
 assert.deepEqual(r.coefficients,q.coefficients);close(q.holdout.rmse,100);
 assert.equal(q.rows[4].group,'holdout');assert.equal(fitCSV(q).split('\n').length,12);
});
test('custom bases with nonlinear x dependence and independent coefficients',()=>{
 const data=[.2,.4,.8,1.2,1.6,2.1,2.4,3].map(x=>[x,3+2*x-4*Math.sin(x)]);
 const r=calculateFit({data,model:'custom',bases:['1','x','sin(x)'],holdout:0});
 [3,2,-4].forEach((v,i)=>close(r.coefficients[i],v));close(r.training.rmse,0);
 assert.deepEqual(calculateFit(JSON.parse(JSON.stringify(r.state))).rows,r.rows);
});
test('quadratic and cubic scaled input; narrow translated x',()=>{
 const data=Array.from({length:11},(_,i)=>[1e15+i,7-2*i+3*i*i-i*i*i]);
 const r=calculateFit({data,model:'cubic',holdout:0});close(r.training.rmse,0);
 assert.equal(r.curve[0].x,1e15);assert.equal(r.curve.at(-1).x,1e15+10);
});
test('reject singular/ill-conditioned designs and undefined bases; do not bridge poles',()=>{
 assert.throws(()=>calculateFit({data:[[0,1],[0,2]],model:'linear',holdout:0}),/zero|rank/);
 assert.throws(()=>calculateFit({data:line,model:'custom',bases:['1','x','2*x'],holdout:0}),/rank|condition/);
 assert.throws(()=>calculateFit({data:line,model:'custom',bases:['1','1+0.000000001*x'],holdout:0}),/condition/);
 assert.throws(()=>calculateFit({data:line,model:'custom',bases:['1/x'],holdout:0}),/row 1/);
 const r=calculateFit({data:[[-2,-.5],[-1,-1],[1,1],[2,.5]],model:'custom',bases:['1/x'],holdout:0});
 close(r.coefficients[0],1);assert.ok(r.curve.some(q=>q.y===null));assert.ok(r.curve.slice(1).some(q=>!q.safe));
 assert.throws(()=>calculateFit({data:line.slice(0,3),model:'cubic',holdout:0}),/training rows/);
 assert.throws(()=>calculateFit({data:line.slice(0,4),model:'linear',holdout:5}),/five/);
 assert.throws(()=>validateFit({data:line,model:'custom',bases:['a*x'],holdout:0}),/x only/);
});
test('CSV bounds, decimal conversion, constant y and duplicates',()=>{
 assert.deepEqual(parseData('\uFEFFX,Y\r\n +1.0, 2e0 \r\n1,3'),[[1,2],[1,3]]);
 for(const s of ['1,2\n2,','x,y\n1,2\n3,4,5','0,1\n2,NaN','0,1\n1e-300,2','0,1\n1e101,2','0,1\n9007199254740993,2','0,1\n2,3\n\n4,5','0,1\n"2",3','0,1\n1e-999,2'])assert.throws(()=>parseData(s));
 assert.throws(()=>parseData('0,1\n'.repeat(1001)));
 assert.throws(()=>parseData(' '.repeat(100001)));
 const r=calculateFit({data:[[0,3],[0,3],[1,3],[2,3]],model:'linear',holdout:0});
 assert.equal(r.training.r2,null);close(r.training.rmse,0);
 const z=calculateFit({data:[[0,0],[1,0]],model:'linear',holdout:0});assert.equal(z.training.rmse,0);
});
test('bounded 1000 input rows, extremes and portable state',()=>{
 const large=Array.from({length:1000},(_,i)=>[i/100,Math.sin(i/100)+i/100]);
 const r=calculateFit({data:large,model:'custom',bases:['x','sin(x)'],holdout:5});
 close(r.coefficients[0],1);close(r.coefficients[1],1);assert.equal(r.training.n,800);assert.equal(r.holdout.n,200);
 const q=calculateFit({data:[[1e99,1e-100],[2e99,2e-100],[3e99,3e-100]],model:'linear',holdout:0});
 assert.ok(Math.abs(q.coefficients[0]/2e-100-1)<1e-12);assert.ok(Math.abs(q.coefficients[1]/1e-100-1)<1e-12);
});
