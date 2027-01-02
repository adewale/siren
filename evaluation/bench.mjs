import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {cpus,arch,platform} from 'node:os';
import {inputs,engines} from './inputs.mjs';
import {configureCache,cacheStats} from '@ade_oshineye/siren';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';

const {values:{cached}}=parseArgs({options:{cached:{type:'boolean',default:false}}});
// inputs() renders every source for correctness, so set policy first.
configureCache({enabled:cached});

const {cases,...meta}=inputs();
const size=file=>{
  const bytes=readFileSync(file);
  return {bytes:bytes.length,gzip9:gzipSync(bytes,{level:9}).length};
};
const files={siren:size('dist/index.js'),pele:size('node_modules/pele/dist/pele.js'),
  rawWasm:size('dist/siren-web.wasm'),native:size('siren')};
const median=values=>{
  const sorted=values.toSorted((a,b)=>a-b),middle=sorted.length>>1;
  return (sorted[middle]+sorted[(sorted.length-1)>>1])/2;
};
const quantile=(values,p)=>values.toSorted((a,b)=>a-b)[Math.ceil(p*values.length)-1];
const report={...meta,cpu:cpus()[0].model,platform:platform()+' '+arch(),files,count:cases.length,
  sirenCache:cached?'enabled':'disabled',
  warmup:'One correctness pass followed by two unmeasured rounds',rounds:[],summary:{}};
const times={siren:[],pele:[]},equalTimes={siren:[],pele:[]};
const identical=new Set(cases.filter(c=>c.pele.svg===c.siren.svg).map(c=>c.id));
report.identicalCases=identical.size;
let consumed=0;
for(let round=-2;round<10;round++) {
  const inputs=cases.slice();
  let seed=424242+round;
  for(let i=inputs.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=seed%(i+1);
    [inputs[i],inputs[j]]=[inputs[j],inputs[i]];
  }
  const order=round%2?['pele','siren']:['siren','pele'];
  const row={order};
  for(const name of order) {
    const before=name==='siren'?cacheStats():undefined;
    const fn=engines[name],samples=[];
    const start=process.hrtime.bigint();
    for(const {source} of inputs) {
      const t=process.hrtime.bigint();
      const result=fn(source);
      samples.push(Number(process.hrtime.bigint()-t)/1000);
      consumed+=result.svg.length;
    }
    const elapsed=Number(process.hrtime.bigint()-start)/1e6;
    if(before){
      const after=cacheStats();
      const hits=after.hits-before.hits, misses=after.misses-before.misses;
      const bypasses=after.bypasses-before.bypasses;
      assert.equal(hits+misses+bypasses,cases.length);
      if(!cached)assert.equal(hits+misses+after.entries+after.bytes,0);
      row.cache={hits,misses,bypasses,entries:after.entries,bytes:after.bytes};
    }
    if(round>=0) {
      times[name].push(...samples);
      for(let i=0;i<inputs.length;i++) if (identical.has(inputs[i].id)) equalTimes[name].push(samples[i]);
      row[name]={ms:elapsed,medianUs:median(samples),p95Us:quantile(samples,0.95)};
    }
  }
  if(round>=0) report.rounds.push(row);
}
if (!consumed) throw Error('No SVG returned');
for (const name of Object.keys(times)) {
  const ms=report.rounds.map(r=>r[name].ms);
  report.summary[name]={medianBatchMs:median(ms),fastestBatchMs:Math.min(...ms),slowestBatchMs:Math.max(...ms),
    medianUs:median(times[name]),p95Us:quantile(times[name],0.95),diagramsPerSecond:cases.length*1000/median(ms),
    equalOutputMedianUs:median(equalTimes[name]),equalOutputP95Us:quantile(equalTimes[name],0.95),
    svgBytes:cases.reduce((sum,c)=>sum+Buffer.byteLength(c[name].svg),0)};
}
const path=cached?'dist/timing-cached.json':'dist/timing.json';
writeFileSync(path,JSON.stringify(report,null,2)+'\n');
console.log('Siren cache',report.sirenCache,'· final batch',report.rounds.at(-1).cache,'·',path);
console.log(report.summary);
