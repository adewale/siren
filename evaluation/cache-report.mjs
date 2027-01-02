// Regenerate only the new comparison tables. Older results retain their
// original renderer hashes, cache policies, measurements and labels.
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {readFileSync,writeFileSync} from 'node:fs';

const read=name=>JSON.parse(readFileSync('docs/data/performance/cache/'+name+'.json'));
const full=read('cache-522'),common=read('cache-247'),delivery=read('delivery'),rust=read('zebra');
const inventory=JSON.parse(readFileSync('docs/data/svg-differences.json'));
assert.equal(inventory.moduleHash,full.modules.siren.sha256[0]);
assert.equal(inventory.reference,full.reference);
assert.equal(inventory.examples.length,101);
assert.equal(new Set(inventory.examples.map(row=>row.sourceHash)).size,101);
assert.deepEqual(inventory.sources,{total:4585,accepted:4447,exact:4346,changed:101,rejected:138});
assert.equal(inventory.chromiumChanged,75);
const causes=Object.groupBy(inventory.examples,r=>r.cause);
for(const [cause,rows] of Object.entries(causes))assert.equal(rows.length,inventory.causes[cause]);
assert.equal(['Gantt paint','frame spacing','emoji advances','clear retry'].reduce((sum,k)=>sum+causes[k].length,0),58);
const names={siren:'Siren embedded WASM',node:'Siren external WASM',pele:'Pele',ondine:'Ondine',bezel:'Bezel',agentic:'Agentic Mermaid'};
const digits=(n,places=2)=>n.toFixed(places);
const table=(columns,rows)=>[
  columns,['---',...columns.slice(1).map(()=>'---:')],...rows
].map(row=>'| '+row.join(' | ')+' |').join('\n');
function replace(path,name,body){
  const source=readFileSync(path,'utf8');
  const start='<!-- '+name+' -->',end='<!-- /'+name+' -->';
  assert.equal(source.split(start).length,2);
  assert.equal(source.split(end).length,2);
  assert.ok(source.indexOf(start)<source.indexOf(end));
  const updated=source.slice(0,source.indexOf(start))+[start,body,end].join('\n')+source.slice(source.indexOf(end)+end.length);
  if(process.argv.includes('--write'))writeFileSync(path,updated);
  else assert.equal(updated,source,'Stale cache comparison in '+path);
}
for(const report of [full,common]){
  assert.equal(report.reference,delivery.reference);
  assert.equal(report.clockMs,delivery.clockMs);
  assert.equal(report.node,delivery.node);
  for(const [key,entry] of [['siren','embedded'],['node','external']]){
    assert.deepEqual(report.modules[key].sha256,delivery.engines[entry].files.map(f=>f.sha256));
    for(const sample of report.rounds){
      const {hits,bytes,entries,misses,bypasses}=sample.samples[key+'.off'].steady.cache;
      assert.equal(hits+bytes+entries+misses,0);
      assert.equal(bypasses,7*report.panel);
      const warmed=sample.samples[key+'.default'].steady.cache;
      assert.equal(warmed.hits,7*(report.panel===522?503:237));
      assert.equal(warmed.misses+warmed.evictions,0);
    }
  }
}
assert.equal(rust.inputSha256,full.sourceHash);
assert.equal(full.sourceHash,delivery.inputSha256);
assert.equal(full.references.siren.svg,delivery.engines.native.outputHashes);
assert.equal(full.references.pele.svg,rust.engines.direct.outputHashes);
assert.equal(full.rounds.length,8);
assert.equal(common.rounds.length,4);
assert.equal(common.cpu,full.cpu);
assert.equal(common.observations['agentic.default'].steady['native-drawing/hit'],128);
assert.equal(common.observations['agentic.default'].steady['native-drawing/miss'],119);
assert.equal(common.observations['agentic.off'].steady['positioned-layout/bypass'],247);
assert.equal(common.references.siren.svg,common.references.pele.svg);
for(const [i,row] of full.rounds.entries()){
  assert.equal(row.input,delivery.rounds[i].inputSha256);
  assert.equal(row.input,rust.rounds[i].inputSha256);
}
function nodeTables({summary,modules,panel}){
  const rows=[],details=[];
  for(const name of Object.keys(modules)){
    const label=names[name],live=summary[name+'.default'];
    const off=summary[name+'.off']??live;
    const svg=summary[name+'.svg'],record=summary[name+'.record'];
    rows.push([label,digits(off.steady.medianMs),digits(live.steady.medianMs),
      record?digits(record.steady.medianMs,3):'—',digits(svg.steady.medianMs,3)]);
    const range=off.steady.rangeMs.map(ms=>digits(ms,1)).join('–');
    details.push([label,range,digits(live.empty.medianMs),
      live.mixed?digits(live.mixed.medianMs):'—',digits(live.local.medianMs,3),
      digits(svg.mixed.medianMs),record?digits(record.mixed.medianMs):'—']);
  }
  return [
    table(['Node · '+panel+' inputs','Recompute','Default repeat','Record LRU','SVG LRU'],rows),
    table(['Node · '+panel+' inputs','Recompute range','First pass','Mixed','32 repeated','Mixed SVG LRU','Mixed record LRU'],details)
  ];
}
const builds={native:'Native Blood',embedded:'Embedded WASM',external:'External WASM'};
const buildTable=table(['Build','522 recomputed (ms)','Range (ms)','One new process (ms)','Peak MiB','gzip KiB'],
  Object.entries(builds).map(([name,label])=>{
    const r=delivery.engines[name];
    return [label,digits(r.medianMs),r.rangeMs.map(t=>digits(t,1)).join('–'),
      digits(delivery.single.medianMs[name]),digits(r.peakKiB/1024,1),digits(r.gzip9/1024,1)];
  }));
const report='docs/CACHE-BENCHMARK.md';
replace(report,'delivery',buildTable);
for(const r of [full,common])replace(report,'node-'+r.panel,nodeTables(r).join('\n\n'));
replace('README.md','cache-comparison',nodeTables(full)[0]);

const pressure=read('limits');
assert.equal(pressure.module,full.modules.siren.sha256[0]);
assert.equal(pressure.now,full.clockMs);
assert.equal(pressure.reference,full.reference);
assert.equal(pressure.documents,full.panel);
assert.deepEqual(pressure.scans.map(t=>t.maxBytes),[0,262144,1048576,2097152,4194304,16777216]);
const rows=pressure.scans.map(({maxBytes,scans,layers})=>{
  assert.equal(layers.maxBytes,maxBytes);
  assert.equal(scans.length,4);
  for(const s of scans){
    assert.equal(s.hits+s.misses+s.bypasses,pressure.documents);
    assert.equal(Object.values(s.uncached).reduce((a,b)=>a+b,0),s.misses+s.bypasses);
    assert.ok(s.bytes>=0 && s.bytes<=maxBytes && s.evictions>=0);
  }
  for(const key of ['hits','misses','bypasses','evictions'])
    assert.equal(scans.reduce((sum,s)=>sum+s[key],0),layers[key]);
  const end=scans.at(-1);
  assert.equal(layers.bytes,end.bytes);
  return [maxBytes/1048576,end.bytes.toLocaleString('en-US'),end.hits,end.misses,end.bypasses,end.evictions];
});
const last=pressure.scans.at(-1).scans.at(-1);
assert.deepEqual(last.uncached,{gantt:11,sankey:8});
assert.equal(last.hits/full.panel,full.summary['siren.default'].steady.hitFraction);
replace(report,'limits',table(['Limit (MiB)','Charged bytes','Hits','Misses','Bypasses','Evictions'],rows));

for(const name of ['timing','timing-cached']){
  const quick=read(name),disabled=name==='timing';
  assert.equal(quick.jsSha256,full.modules.siren.sha256[0]);
  assert.equal(quick.lock.commit,full.reference);
  assert.equal(quick.count,522);
  assert.equal(quick.rounds.length,10);
  assert.equal(quick.sirenCache,disabled?'disabled':'enabled');
  for(const {cache} of quick.rounds){
    assert.equal(cache.hits,disabled?0:503);
    assert.equal(cache.bypasses,disabled?522:19);
    if(disabled)assert.equal(cache.bytes+cache.entries+cache.misses,0);
  }
  for(const key of ['pele','siren']){
    const sorted=quick.rounds.map(r=>r[key].ms).sort((a,b)=>a-b);
    assert.equal(quick.summary[key].medianBatchMs,(sorted[4]+sorted[5])/2);
  }
}
const controls=read('pairs'),proof=read('source-checks');
assert.deepEqual(controls.settings.after,full.modules.node.sha256);
assert.equal(proof.driver,hash(readFileSync('evaluation/source-checks.mjs')));
assert.equal(proof.module,full.modules.siren.sha256[0]);
assert.equal(proof.reference,full.reference);
assert.equal(proof.now,full.clockMs);
assert.equal(proof.total,19915);
assert.equal(proof.total,Object.values(proof.counts).reduce((n,c)=>n+c.inputs,0));
assert.equal(proof.admitted,Object.values(proof.counts).reduce((n,c)=>n+c.gitGraph+c.er+c.flowchart,0));
assert.ok(proof.distinct>0 && proof.distinct<=proof.admitted);
// The factory is a separate control for validated input. Pair it with
// Pele in the same round before aggregating, just as for the public API.
function median(times){
  const sorted=times.toSorted((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
}
const factoryRatios=controls.rounds.map(({samples})=>
  median(samples.factory.times)/median(samples.pele.times));
assert.equal(factoryRatios.filter(r=>r<1).length,8);
const change=digits(100*(1-median(factoryRatios)),1);
assert.ok(readFileSync(report,'utf8').includes('ahead of Pele in all eight rounds with a median paired time reduction of '+change+'%'));
const labels={before:'Previous Siren public API',after:'Current Siren public API',
  factory:'Current Siren factory',pele:'Pele public API'};
replace(report,'wasm-pairs',table(['Node · 522 inputs','Median (ms)','Range (ms)','Current / row, paired','Current public wins'],
  Object.entries(controls.summary).map(([key,row])=>[labels[key],digits(row.medianMs),
    row.rangeMs.map(n=>digits(n,1)).join('–'),key==='after'?'—':digits(row.ratioAfterToArm,3),key==='after'?'—':row.afterFaster+'/8'])));
console.log('Cache tables match the saved runs and renderer hashes.');
