// Browser outputs from the 35-record change review with geometry dependent
// on Canvas advances. Never skip a control on a byte match. A regression
// to the original drawing would restore a collision or a detached terminal.
import assert from 'node:assert/strict';
import {parse} from 'pele';
import {detours,retry,verifyDetour,verifyRetry} from './geometry-checks.mjs';
import {boltDistances} from './bolt-geometry.mjs';

export const canvasChecks=new Map();
function bolt(count){
  return (source,a,b)=>{
    // The pinned source supplies the same required terminals for both.
    const model=parse(source);
    const before=boltDistances(a,()=>model), after=boltDistances(b,()=>model);
    const key=r=>[r.edge,r.role];
    assert.equal(before.length,count);
    assert.deepEqual(after.map(key),before.map(key),'changed bolt terminals');
    for(const r of before)assert.ok(Math.abs(r.delta)>0.02,r.edge+' Pele control');
    for(const r of after)assert.ok(Math.abs(r.delta)<=0.02,r.edge+' misses the bolt outline');
  };
}
canvasChecks.set('flowchart/baseline/shapes/bolt.mmd',bolt(2));
for(const number of ['02','12','22','32']){
  canvasChecks.set('flowchart/nightly-check/shape-themes/'+number+'-connect-all-shapes-with-each-other.mmd',bolt(4));
}
canvasChecks.set(retry,(_,a,b)=>verifyRetry(a.svg,b.svg));
for(const [name,blocked] of detours){
  if(name.startsWith('pr-check/')){
    canvasChecks.set('architecture/'+name+'.mmd',(_,a,b)=>verifyDetour(name,blocked,a.svg,b.svg));
  }
}
canvasChecks.set('combined-47ef2c5c4aee',(_,a,b)=>verifyDetour('Pele #138',[
  'pe1-storage/pe2','vm1-pe2/nsg','vm1-pe2/asp','vm1-pe2/web','vm1-pe2/pe1','web-pe2/pe1'
],a.svg,b.svg));
