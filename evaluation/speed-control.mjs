// Paired public-API control for the optional npm run build:speed artifact.
// Alternate process order, using the existing full-record verification worker.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {cpus} from 'node:os';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {documents} from '../tests/edits.mjs';
import {hash} from '../tests/contract.mjs';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
import {canonical,now} from './cache-worker.mjs';

const [mode,path]=process.argv.slice(2);
assert.ok(path && ['--out','--check'].includes(mode));
verifyCheckout();
const worker='evaluation/cache-worker.mjs';
const pin=JSON.parse(readFileSync('docs/data/performance/cache/cache-522.json'));
const docs=documents();
assert.equal(now,pin.clockMs);
assert.equal(pin.reference,lock.commit);
assert.equal(hash(readFileSync(worker)),pin.driver[1]);
assert.equal(docs.length,522);
const files={siren:resolve('dist/speed/index.js'),pele:resolve('node_modules/pele/dist/pele.js')};
function median(a){
  const ordered=a.toSorted((a,b)=>a-b);
  return (ordered[(a.length-1)>>1]+ordered[a.length>>1])/2;
}
const driver=hash(readFileSync(import.meta.filename));
function run(engine,rows,mode){
  const input=JSON.stringify({engine,mode,rows,file:files[engine]});
  return JSON.parse(execFileSync(process.execPath,[worker],{input,env:{...process.env,TZ:'UTC'}}));
}
function schedule(i){
  const rows=docs.slice();
  let seed=424242+i;
  for(let n=rows.length-1;n>0;n--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor(seed*(n+1)/4294967296);
    [rows[n],rows[j]]=[rows[j],rows[n]];
  }
  return {rows,order:i%2?['pele','siren']:['siren','pele']};
}
function collect(){
  const speed=readFileSync(files.siren);
  assert.equal(hash(readFileSync(files.pele)),pin.modules.pele.sha256[0]);
  const controls={};
  for(const name of Object.keys(files)){
    const values=run(name,docs,'reference');
    for(const key of ['svg','record'])assert.equal(canonical(values.map(v=>v[key])),pin.references[name][key]);
    controls[name]=new Map(docs.map((r,i)=>[r.id,values[i]]));
  }
  const rounds=[];
  for(let i=0;i<8;i++){
    const {rows,order}=schedule(i);
    const samples={};
    for(const name of order){
      const items=rows.map(r=>({...r,...controls[name].get(r.id)}));
      const {empty,steady}=run(name,items,name==='pele'?'default':'off').samples;
      samples[name]={first:empty.times[0],...steady};
    }
    rounds.push({input:canonical(rows),samples});
    console.error('Speed profile',i+1,'of 8');
  }
  assert.ok(readFileSync(files.siren).equals(speed));
  assert.equal(hash(readFileSync(files.pele)),pin.modules.pele.sha256[0]);
  return {driver,worker:pin.driver[1],cpu:cpus()[0].model,node:process.version,now,
    speed:{hash:hash(speed),bytes:speed.length,gzip9:gzipSync(speed,{level:9}).length},
    pele:pin.modules.pele.sha256[0],records:pin.references.siren.record,rounds};
}
function summarize(r){
  assert.equal(r.driver,driver);
  assert.equal(r.worker,pin.driver[1]);
  assert.equal(r.cpu,pin.cpu);
  assert.equal(r.node,pin.node);
  assert.equal(r.now,pin.clockMs);
  assert.equal(r.pele,pin.modules.pele.sha256[0]);
  assert.equal(r.records,pin.references.siren.record);
  assert.equal(r.rounds.length,8);
  const stats={};
  for(const name of Object.keys(files)){
    const ms=r.rounds.map(({samples,input},i)=>{
      const {rows,order}=schedule(i);
      assert.deepEqual(Object.keys(samples),order);
      assert.equal(input,canonical(rows));
      const {times,first,cache}=samples[name];
      assert.equal(times.length,7);
      assert.ok([first,...times].every(t=>Number.isFinite(t)&&t>0));
      if(name==='siren')assert.deepEqual(cache,{hits:0,misses:0,bypasses:3654,bytes:0,entries:0,evictions:0});
      return median(times);
    });
    stats[name]={ms,medianMs:median(ms),firstMs:median(r.rounds.map(r=>r.samples[name].first))};
  }
  const ratios=stats.siren.ms.map((ms,i)=>ms/stats.pele.ms[i]);
  return {...stats,ratio:median(ratios),wins:ratios.filter(v=>v<1).length};
}
if(mode==='--out'){
  const report=collect();
  report.summary=summarize(report);
  writeFileSync(path,JSON.stringify(report)+'\n',{flag:'wx'});
  console.log(report.speed,report.summary);
}else{
  const report=JSON.parse(readFileSync(path));
  assert.deepEqual(report.summary,summarize(report));
  console.log('Verified speed profile results and cache bypasses.');
}
