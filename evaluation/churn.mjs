// node --expose-gc evaluation/churn.mjs [absolute-module-path]
// Only collect after leaving the current job so WeakRefs can clear.
import {writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setImmediate} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
assert.equal(typeof global.gc,'function','Use --expose-gc');
const file=resolve(process.argv[2]||'dist/index.js');
const stages={};
let memory,instances=0;
const Base=WebAssembly.Instance;
WebAssembly.Instance=class extends Base {
  constructor(...args){
    super(...args);
    if(this.exports.memory){instances++;memory=new WeakRef(this.exports.memory)}
  }
};
async function sample(stage){
  await setImmediate();
  global.gc();global.gc();
  const {rss,external,heapUsed,arrayBuffers}=process.memoryUsage();
  stages[stage]={rss,external,heapUsed,arrayBuffers,linear:memory?.deref()?.buffer.byteLength??0,
    maxRSS:process.resourceUsage().maxRSS*1024,instances};
}
await sample('baseline');
const {render}=await import(pathToFileURL(file));
const sentinel=render('info');
await sample('first');
let consumed=0;
function churn(offset,retain){
  for(let i=0;i<1600;i++){
    const n=i+offset;
    const result=render('flowchart LR\nA[Input '+n+']-->B[Result '+n+']\nB-->|again|A');
    consumed+=result.svg.length+result.links.length+result.width+result.height;
    if(retain)retain.push(result);
  }
}
for(let i=0;i<4;i++){
  churn(1600*i);
  await sample('unique'+(i+1));
}
assert.throws(()=>render('sequenceDiagram\n'+'A->>B: large output\n'.repeat(1800),{outputLimit:1024}),{code:'limit'});
assert.deepEqual(render('info'),sentinel);
await sample('recovered');
const retained=[];
churn(6400,retained);
await sample('control');
assert.equal(retained.length,1600);
retained.length=0;
await sample('released');
const detected=stages.control.heapUsed-stages.released.heapUsed;
assert.ok(detected>1024*1024,'Failed to detect retained results');
assert.deepEqual(render('info'),sentinel);
const report={node:process.version,module:createHash('sha256').update(readFileSync(file)).digest('hex'),
  stages,consumed,controlHeapBytes:detected,steadyHeapDelta:stages.unique4.heapUsed-stages.unique2.heapUsed};
writeFileSync('dist/churn.json',JSON.stringify(report,null,2)+'\n');
console.log(report);
