// Replay the previous public API, its replacement, the lower-level factory
// and Pele with the same measurement and verification worker as cache.mjs.
import {execFileSync} from 'node:child_process';
import {mkdtempDisposableSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {cpus} from 'node:os';
import assert from 'node:assert/strict';
import {canonical,now} from './cache-worker.mjs';
import {lock,verifyCheckout} from '../tools/checkout.mjs';
import {documents} from '../tests/edits.mjs';
import {hash} from '../tests/contract.mjs';

const [base,reportFile,out]=process.argv.slice(2);
const worker='evaluation/cache-worker.mjs';
const read=name=>JSON.parse(readFileSync(name));
const digest=path=>hash(readFileSync(path));
const panel=read(reportFile);
verifyCheckout();
const docs=documents();
assert.equal(docs.length,522);
assert.equal(panel.reference,lock.commit);
assert.equal(panel.clockMs,now);
assert.equal(panel.driver[1],digest(worker));
assert.equal(panel.rounds.length,8);
// f9032b8 / 4ae129a, as recorded in the earlier 522-document comparison.
const expected={
  driver:digest(import.meta.filename),worker:digest(worker),
  before:['2ab782df4056c92bd550793326a15f761ee76684d678ba013059693419b03783',
    '041c00316c21e76c5984230bd6a4b14056488457a46751c51b0779a12cff153d'],
  after:panel.modules.node.sha256,pele:panel.modules.pele.sha256,
  sirenResults:panel.references.node,peleResults:panel.references.pele,
  cpu:panel.cpu,node:panel.node,now
};
const names=['before','after','factory','pele'];
function order(i){
  const j=i>>1,rotation=names.slice(j).concat(names.slice(0,j));
  return i%2?rotation.reverse():rotation;
}
function inputs(i){
  let seed=424242+i;
  const rows=docs.slice();
  for(let k=rows.length-1;k>0;k--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor(seed*(k+1)/4294967296);
    [rows[k],rows[j]]=[rows[j],rows[k]];
  }
  const framed=rows.flatMap(({source})=>{
    const bytes=Buffer.from(source),length=Buffer.alloc(4);
    length.writeUInt32LE(bytes.length);
    return [length,bytes];
  });
  const sha=hash(Buffer.concat(framed));
  assert.equal(sha,panel.rounds[i].input);
  return {rows,sha};
}
function median(times){
  const sorted=times.toSorted((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
}
function summary({settings,rounds}){
  assert.deepEqual(settings,expected);
  assert.equal(rounds.length,8);
  const batches=rounds.map(({sha,samples},i)=>{
    assert.equal(sha,inputs(i).sha);
    assert.deepEqual(Object.keys(samples),order(i));
    return Object.fromEntries(names.map(name=>{
      const {times,cache}=samples[name];
      assert.equal(times.length,7);
      assert.ok(times.every(t=>Number.isFinite(t)&&t>0));
      if(name!=='pele')assert.deepEqual(cache,{hits:0,misses:0,bypasses:3654,evictions:0,bytes:0,entries:0});
      return [name,median(times)];
    }));
  });
  return Object.fromEntries(names.map(name=>{
    const ms=batches.map(row=>row[name]);
    const ratios=batches.map(row=>row.after/row[name]);
    return [name,{medianMs:median(ms),rangeMs:[Math.min(...ms),Math.max(...ms)],
      ratioAfterToArm:median(ratios),afterFaster:ratios.filter(x=>x<1).length}];
  }));
}
function collect(dir){
  assert.equal(process.version,panel.node);
  assert.equal(cpus()[0].model,panel.cpu);
  const files={before:resolve(base,'node.js'),after:resolve('dist/node.js'),factory:join(dir,'factory.mjs'),
    pele:resolve('node_modules/pele/dist/pele.js')};
  function checkModules(){
    for(const [key,path] of [['before',base],['after','dist']])
      assert.deepEqual(['node.js','siren-web.wasm'].map(f=>digest(join(path,f))),expected[key]);
    assert.deepEqual([digest(files.pele)],expected.pele);
  }
  checkModules();
  writeFileSync(files.factory,`
    import {createSiren} from '${pathToFileURL(files.after)}';
    import {readFileSync} from 'node:fs';
    export const {configureCache,clearCache,cacheStats,render} =
      createSiren(readFileSync('dist/siren-web.wasm'));
  `);
  function run(name,rows,mode){
    const input=JSON.stringify({engine:name==='pele'?'pele':'node',file:files[name],mode,rows});
    return JSON.parse(execFileSync(process.execPath,[worker],{input,env:{...process.env,TZ:'UTC'}}));
  }
  const controls={};
  for(const name of names){
    const results=run(name,docs,'reference');
    assert.deepEqual({svg:canonical(results.map(r=>r.svg)),record:canonical(results.map(r=>r.record)),
      svgBytes:results.reduce((n,r)=>n+r.bytes,0)},name==='pele'?expected.peleResults:expected.sirenResults);
    controls[name]=new Map(docs.map(({id},i)=>[id,results[i]]));
  }
  const rounds=[];
  for(let i=0;i<8;i++){
    const {rows,sha}=inputs(i),samples={};
    for(const name of order(i)){
      const enriched=rows.map(r=>({...r,...controls[name].get(r.id)}));
      samples[name]=run(name,enriched,name==='pele'?'default':'off').samples.steady;
    }
    rounds.push({sha,samples});
    console.error('WASM comparison',i+1,'of 8');
  }
  checkModules();
  return {settings:expected,rounds};
}
if(base==='--check'){
  const report=read(out);
  assert.deepEqual(summary(report),report.summary);
  console.table(report.summary);
}else{
  const dir=mkdtempDisposableSync(resolve('dist/.pairs-'));
  try{
    const report=collect(dir.path);
    report.summary=summary(report);
    writeFileSync(out,JSON.stringify(report)+'\n',{flag:'wx'});
    console.table(report.summary);
  }finally{dir.remove()}
}
