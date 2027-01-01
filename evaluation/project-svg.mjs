// node evaluation/project-svg.mjs <previous dist/index.js> [current dist/index.js]
// A paired, single-process diagnostic. Time only equivalent public renders.
// Every returned field is compared outside the timer against the old build.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {documents} from '../tests/edits.mjs';
import {hash} from '../tests/contract.mjs';
import {lock} from '../tools/checkout.mjs';

process.env.TZ='UTC';
const [prior,current='dist/index.js']=process.argv.slice(2);
assert.ok(prior,'Supply the previous embedded module');
const bytes=[prior,current].map(path=>readFileSync(path));
const modules=bytes.map(hash);
assert.notEqual(...modules);
const engines=await Promise.all(bytes.map(b=>import('data:text/javascript;base64,'+b.toString('base64'))));
const docs=documents();
assert.equal(docs.length,522);
const digest=value=>hash(JSON.stringify(value));
const warmup=3,rounds=16;
const report={driver:hash(readFileSync(import.meta.filename)),node:process.version,v8:process.versions.v8,
  reference:lock.commit,zone:process.env.TZ,modules,documents:docs.length,corpus:digest(docs),warmup,rounds};
const median=times=>{
  const ordered=times.toSorted((a,b)=>a-b);
  return (ordered[(ordered.length-1)>>1]+ordered[ordered.length>>1])/2;
};
const fixed={now:1768478400000,links:false,images:false};
// Raising the source limit forces the provider, disabling validation and
// drawing reuse. 'repeat' and 'control' use regular caches on both sides.
for(const [mode,options] of [['fresh',{...fixed,limit:50001}],['repeat',fixed],['control',{now:fixed.now}]]){
  const reference=docs.map(({source})=>engines[0].render(source,options));
  for(const [i,{id,source}] of docs.entries())assert.deepEqual(engines[1].render(source,options),reference[i],id);
  const batches=[];
  for(let i=-warmup;i<rounds;i++){
    const ms=[];
    for(const index of (i%2?[1,0]:[0,1])){
      const {render}=engines[index];
      const output=new Array(docs.length);
      const begin=performance.now();
      for(let j=0;j<docs.length;j++)output[j]=render(docs[j].source,options);
      ms[index]=performance.now()-begin;
      for(let j=0;j<docs.length;j++)assert.deepEqual(output[j],reference[j],docs[j].id);
    }
    if(i>=0)batches.push(ms);
  }
  const ratios=batches.map(([old,next])=>next/old);
  report[mode]={options,results:digest(reference),batches,
    medianMs:engines.map((_,index)=>median(batches.map(pair=>pair[index]))),
    pairedRatio:median(ratios),wins:ratios.filter(n=>n<1).length};
}
console.log(JSON.stringify(report,null,2));
