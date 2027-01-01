// Rebuild the short tables only after the samples, inputs, operands and
// observations agree across the independent drivers.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';
import {load,summarize,published} from './png-report.mjs';
const readFileJson=path=>JSON.parse(readFileSync(path));
const read=x=>readFileJson('docs/data/'+x+'.json');
const previous=process.argv.includes('--historical');
const seven=process.argv.includes('--seven');
const archived=previous||seven;
const series=previous?'current':seven?'seven':'four';
const campaign=x=>read('performance/'+series+'/'+x);
const baseline=read('performance/resources-all');
const replay=campaign('replay'),check=previous?read('replay-check'):campaign('replay-check');
const panel=campaign('current'),node=campaign('node-current');
const access=campaign('access'),http=campaign('first-visit'),trident=campaign('trident-ports');
const median=s=>{
  assert.ok(s.length>0 && s.every(v=>Number.isFinite(v)&&v>0));
  const a=s.toSorted((x,y)=>x-y);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
};
const stats=(times,n)=>{assert.equal(times.length,n);return median(times)};
const row=cells=>'| '+cells.join(' | ')+' |';
function table(head,rows){
  assert.ok(rows.length&&rows.every(r=>r.length===head.length));
  return [head,head.map((_,i)=>i?'---:':'---'),...rows].map(row).join('\n');
}
function update(file,section,block) {
  const text=readFileSync(file,'utf8'),open='<!-- '+section+' -->',close='<!-- /'+section+' -->';
  const i=text.indexOf(open),j=text.indexOf(close);
  assert.ok(i>=0 && i<j && i===text.lastIndexOf(open) && j===text.lastIndexOf(close),section);
  const fresh=text.slice(0,i)+[open,block,close].join('\n')+text.slice(j+close.length);
  if(process.argv.includes('--write'))writeFileSync(file,fresh);
  else assert.ok(text===fresh,'Stale '+section+' in '+file);
}
const docs=previous?'docs/PERFORMANCE-16bd565.md':seven?'docs/PERFORMANCE-cdfb11e.md':'docs/PERFORMANCE.md';
const overview=archived?docs:'README.md';
const t=trident.projects['adewale/siren'];
assert.equal(replay.status,'incompatible');
assert.deepEqual(replay.missing,[]);
assert.equal(Object.keys(replay.suites).length,43);
assert.deepEqual(replay.suites,read('replay').suites);
assert.equal(replay.comparisons,113532);
assert.deepEqual(Object.keys(check.traces).sort(),Object.keys(replay.suites).sort());
for(const rev of [check.candidate.revision,node.revision,panel.revision,t.operand.revision])
  assert.equal(rev,replay.revision);
for(const digest of [check.candidate.artifacts.module,t.operand.sha256,panel.engines.Siren.files[0].sha256,
  node.jsSha256,node.modules.siren.digest,access.files['dist/index.js'],http.sizes.siren.sha256])
  assert.equal(digest,replay.moduleHash);
for(const file of ['dist/node.js','dist/siren-web.wasm'])assert.equal(access.files[file],replay.builds[file]);
assert.equal(node.modules.external.digest,replay.builds['dist/node.js']);
assert.equal(node.modules.external.library.digest,replay.builds['dist/siren-web.wasm']);
assert.equal(node.modules.previous.digest,read('replay').moduleHash);
assert.equal(access.peleModule,node.modules.pele.digest);
assert.equal(panel.reference,access.pele);
assert.equal(panel.reference,replay.reference);
assert.equal(node.driver,hash(readFileSync('evaluation/isolated.mjs')));
assert.deepEqual([panel.cases,panel.warmups,panel.batches,panel.rounds.length],[247,3,7,8]);
assert.equal(panel.idsSha256,hash(JSON.stringify(baseline.ids)+'\n'));
const e=panel.engines,keys=Object.keys(e).sort();
assert.deepEqual(keys,['Bezel','Blood','Ondine','Pele','Previous','Siren']);
for(const [i,r] of panel.rounds.entries()){
  assert.equal(r.inputSha256,baseline.rounds[i].inputSha256);
  assert.deepEqual(r.order.toSorted(),keys);
  if(i%2)assert.deepEqual(r.order,panel.rounds[i-1].order.toReversed());
}
for(const k of keys){
  const old=baseline.engines[k==='Previous'?'Siren':k],x=e[k];
  assert.equal(x.outputHashes,old.outputHashes);
  assert.equal(x.svgBytes,old.svgBytes);
  if(k!=='Siren'&&k!=='Blood')assert.deepEqual(x.files.map(f=>f.sha256),old.files.map(f=>f.sha256));
  const samples=panel.rounds.map(r=>r.samples[k]);
  assert.equal(median(samples.map(s=>stats(s.timesMs,7))),x.medianMs);
  assert.equal(median(samples.map(s=>s.peakKiB)),x.peakKiB);
}
assert.deepEqual([node.cases,node.pairs,node.warmups,node.batches,node.rounds.length],[522,12,4,7,12]);
assert.deepEqual(node.different,read('performance/node-ports').different);
const entries={siren:'Siren embedded',external:'Siren external WASM',native:'Siren Linux addon',
  previous:'Siren 0711abf',pele:'Pele',ondine:'Ondine fast'};
const timings=Object.entries(entries).map(([key,label])=>{
  const perProcess=node.rounds.map(r=>r[key]);
  assert.deepEqual(node.rounds.map(r=>r.order.indexOf(key)).sort(),[0,0,1,1,2,2,3,3,4,4,5,5]);
  for(const r of perProcess)assert.equal(stats(r.times,7),r.median);
  assert.equal(median(perProcess.map(r=>r.median)),node.medianMs[key]);
  assert.equal(median(perProcess.map(r=>r.firstMs)),node.coldMs[key]);
  const pass=i=>median(perProcess.map(r=>r.times[i]));
  return [label,...[node.coldMs[key],pass(0),node.medianMs[key],pass(6)].map(n=>n.toFixed(2))];
});
update(docs,'node-passes',table(['Node build','First draw','Pass 1','Median','Pass 7'],timings));
if(!archived){
  const footprint=campaign('footprint');
  for(const [k,r] of [['current',replay],['previous',read('performance/seven/replay')]]){
    const s=footprint[k];
    assert.equal(s.embedded.sha256,r.moduleHash);
    assert.equal(s.external.sha256,r.builds['dist/node.js']);
    assert.equal(s.wasm.sha256,r.builds['dist/siren-web.wasm']);
  }
  assert.equal(footprint.current.embedded.gzip9,node.modules.siren.gzip9);
  const startup=campaign('startup');
  assert.equal(startup.driver,hash(readFileSync('evaluation/startup.mjs')));
  assert.equal(startup.revision,replay.revision);
  assert.equal(startup.id,Object.keys(readFileJson('tests/coverage.json'))[0]);
  assert.equal(startup.svg,'fce5770e06421aa4380f5af4604d91004c95666b20c73fd707496270b17070a7');
  assert.deepEqual(startup.digests,{current:replay.moduleHash,previous:read('performance/seven/replay').moduleHash});
  const stages=['import','prepare','unpack','compile','host','instance','draw'];
  const startupRows=['current','previous'].map(k=>{
    for(const [i,r] of startup.rounds.entries()){
      assert.deepEqual(Object.keys(r),i%2?['previous','current']:['current','previous']);
      const sum=stages.reduce((a,s)=>a+r[k][s],0);
      assert.ok(Math.abs(sum-r[k].total)<1e-6);
    }
    return [k==='current'?'Siren':'Siren cdfb11e',
      ...[...stages,'total'].map(step=>stats(startup.rounds.map(r=>r[k][step]),12).toFixed(2))];
  });
  update(docs,'startup',table(['Node ms','Import','Prepare','Unpack','Compile','Host','Instance','Draw','Total'],startupRows));
  const visits=campaign('visits');
  assert.equal(visits.driver,hash(readFileSync('evaluation/visits.mjs')));
  assert.deepEqual([visits.revision,visits.reference,visits.corpus],[replay.revision,replay.reference,node.corpus]);
  assert.deepEqual([visits.cases,visits.rounds.length,visits.warmups,visits.batches],[522,8,4,7]);
  assert.equal(visits.modules.previous.expected,visits.modules.siren.expected);
  const labels={siren:'Siren embedded',previous:'Siren cdfb11e',pele:'Pele',ondine:'Ondine fast'};
  const keys=Object.keys(labels);
  const hashes={siren:[replay.moduleHash],previous:[read('performance/seven/replay').moduleHash],
    pele:[access.peleModule],ondine:e.Ondine.files.map(f=>f.sha256)};
  const rows=keys.map(k=>{
    assert.deepEqual(visits.modules[k].files,hashes[k]);
    assert.deepEqual(visits.rounds.map(r=>r.order.indexOf(k)).sort(),[0,0,1,1,2,2,3,3]);
    for(const [i,r] of visits.rounds.entries()){
      assert.deepEqual(r.order.toSorted(),keys.toSorted());
      if(i%2)assert.deepEqual(r.order,visits.rounds[i-1].order.toReversed());
      assert.equal(r.seed,424242+i);
      assert.equal(r[k].orderDigest,r.orderDigest);
      assert.equal(r[k].checked,522*11);
      stats(r[k].times,11);
    }
    const across=fn=>median(visits.rounds.map(r=>fn(r[k])));
    const checked={importMs:across(r=>r.importMs),firstMs:across(r=>r.times[0]),secondMs:across(r=>r.times[1]),
      warmMs:across(r=>stats(r.times.slice(4),7)),rssBytes:across(r=>r.retained.rss),heapBytes:across(r=>r.retained.heapUsed)};
    assert.deepEqual(checked,visits.summary[k]);
    return [labels[k],...[checked.importMs,checked.firstMs,checked.secondMs,checked.warmMs,
      checked.rssBytes/2**20,checked.heapBytes/2**20].map(v=>v.toFixed(2))];
  });
  update(docs,'visits',table(['Node build','Import ms','Visit 1 ms','Visit 2 ms','Visits 5–11 ms','RSS MiB','Heap MiB'],rows));
}
assert.equal(access.total,7915);
assert.equal(Object.keys(access.checks).length,4);
for(const c of Object.values(access.checks)){
  assert.deepEqual([c.accepted,c.rejected,c.differences.acceptance,c.differences.output],[7146,769,[],[]]);
}
assert.equal(access.diagnostics.length,1);
assert.ok(access.diagnostics.every(d=>d.matchesPele&&d.sameFields));
const verifiedMs=s=>{assert.equal(stats(s.samples,10),s.median);return s.median.toFixed(2)};
const runtime=['node','bun'].map(k=>[k+' '+access.versions[k],verifiedMs(access.cliMs[k]),
  ...['node','embedded','pele'].map(entry=>verifiedMs(access.batchMs.measurements[k+'/'+entry]))]);
update(docs,'runtime',table(['Runtime','CLI launch + SVG','External WASM','Embedded','Pele'],runtime));
const ids={Siren:'adewale/siren',Pele:'obsidianmd/pele',Ondine:'wevm/ondine',Bezel:'crabtalk/bezel'};
assert.equal(trident.attempted,1342);
assert.equal(trident.davebench,read('performance/trident-ports').davebench);
const pairedTime=campaign('trident-time');
assert.deepEqual(pairedTime.inputs,[trident.projects[ids.Pele].timeSha256,t.timeSha256]);
for(const format of ['svg','png']){
  for(const key of ['Pele','Siren'])
    assert.deepEqual(pairedTime[format][key.toLowerCase()].times,trident.projects[ids[key]][format].times);
  // Same completion count and API boundary. Trident chains ties between adjacent ranges.
  const runs=Object.values(ids).map(id=>trident.projects[id][format]).sort((a,b)=>a.medianMs-b.medianMs);
  for(const [i,r] of runs.entries()){
    assert.deepEqual(r.rangeMs,[Math.min(...r.times),Math.max(...r.times)]);
    assert.equal(r.rank,i && runs[i-1].rangeMs[1]>=r.rangeMs[0]?runs[i-1].rank:i+1);
  }
  assert.deepEqual(trident.failureDifferences[format],[]);
  assert.deepEqual(trident.failed[format],read('performance/trident-ports').failed[format]);
}
const rows=Object.entries(ids).map(([k,id])=>{
  const x=e[k],r=trident.projects[id];
  for(const f of [r.svg,r.png]){
    assert.equal(f.medianMs,stats(f.times,3));
    assert.deepEqual(f.completedByRun,[1306,1306,1306]);
  }
  return [k,x.medianMs.toFixed(2),(x.peakKiB/1024).toFixed(1),(x.gzip9/1024).toFixed(0),
    r.svg.medianMs.toFixed(1),(r.png.medianMs/1000).toFixed(2)];
});
update(overview,'current',table(['Renderer','Node ms','Peak MiB','gzip KiB','SVG ms','PNG s'],rows));
update(docs,'ranks',table(['Trident','Labels / 127','SVG rank','SVG range, ms','PNG rank','PNG range, s'],
 Object.entries(ids).map(([k,id])=>{
   const {svg,png,labels}=trident.projects[id];
   return [k,labels.correct,svg.rank,svg.rangeMs.map(v=>v.toFixed(1)).join('–'),png.rank,png.rangeMs.map(v=>(v/1000).toFixed(2)).join('–')];
 })));
const goals=[
 ['Node first draw','ms',49.3,76.57,node.coldMs.siren],
 ['Node portable, 522','ms',48.3,79.95,node.medianMs.siren],
 ['Trident SVG','ms',402,765.20,t.svg.medianMs],
 ['Trident PNG','s',10.06,11.06,t.png.medianMs/1000],
 ['Portable gzip-9','KiB',267,931.28,e.Siren.gzip9/1024,true],
 ['Node peak RSS, 247','MiB',82.2,83.08,e.Siren.peakKiB/1024],
 ['Native, 247','ms',8.94,9.96,e.Blood.medianMs],
 ['Native peak RSS','MiB',2.5,3.62,e.Blood.peakKiB/1024],
];
const outcome=goals.map(([name,unit,bound,was,now,inclusive])=>{
  // Show enough precision to explain a close pass or miss. Compare raw samples.
  const digits=!archived && Number(now.toFixed(2))===bound?4:2;
  return [name+', '+unit,(inclusive?'≤ ':'< ')+bound,was.toFixed(2),now.toFixed(digits),
    (inclusive?now<=bound:now<bound)?'Met':'Missed'];
});
update(docs,'outcome',table(['Operation','Goal','0711abf then',replay.revision.slice(0,7)+' now','Result'],outcome));
update(docs,'paired',table(['Build','247 ms','Peak MiB','Raw KiB','gzip KiB'],
 ['Siren','Previous','Pele','Ondine','Bezel','Blood'].map(k=>{
   const x=e[k];
   return [({Previous:'Siren 0711abf',Blood:'Siren native'})[k]||k,x.medianMs.toFixed(2),
     (x.peakKiB/1024).toFixed(2),(x.bytes/1024).toFixed(2),(x.gzip9/1024).toFixed(2)];
 })));

const control=readFileSync(previous?'evaluation/mermaid/results.json':'docs/data/performance/'+series+'/blood-peer.json');
const pkg=JSON.parse(control);
const blood=previous?readFileJson('evaluation/mermaid/timing.json'):campaign('blood-timing');
assert.equal(blood.control,hash(control));
assert.equal(pkg.siren.revision,replay.revision);
assert.equal(pkg.corpus.pele,replay.reference);
assert.equal(blood.engines.siren.files[0].sha256,e.Blood.files[0].sha256);
assert.deepEqual([pkg.siren.total.svg,pkg.mermaid.total.svg,pkg.mermaid.total.Syntax,
  pkg.mermaid.total.UnsupportedDiagram],[522,149,65,308]);
assert.equal(blood.ids.length,149);
const rejected=new Set(Object.values(pkg.mermaid.non_svg).flat());
assert.deepEqual(blood.ids,Object.keys(readFileJson('tests/coverage.json')).map(id=>id.slice(0,id.lastIndexOf('-')))
  .filter(id=>!rejected.has(id)));
const bloodRows=Object.entries(blood.engines).map(([name,x])=>{
  const samples=blood.rounds.map(r=>r.samples[name]);
  assert.equal(stats(samples.map(s=>stats(s.timesMs,7)),8),x.medianMs);
  assert.equal(stats(samples.map(s=>s.peakKiB),8),x.peakKiB);
  return [name==='siren'?'Siren':'pkg/mermaid',x.medianMs.toFixed(2),(x.peakKiB/1024).toFixed(2),
    (x.bytes/1024).toFixed(1),(x.gzip9/1024).toFixed(1),x.svgBytes.toLocaleString('en-US')];
});
update(archived?docs:'docs/BLOOD-MERMAID.md','blood-times',table(
 ['Native worker','149 SVGs, ms','Peak MiB','Binary KiB','gzip KiB','SVG bytes'],bloodRows));
const flags=read('performance/current/flags');
assert.equal(flags.siren.sha256,flags['s-3'].sha256);
assert.equal(flags.siren.sha256,baseline.engines.Blood.files[0].sha256);
update(docs,'flags',table(['Release flags','247 ms','Peak MiB','Binary KiB'],
  Object.entries(flags).map(([k,x])=>{
    assert.equal(stats(x.samples.map(s=>stats(s.timesMs,7)),6),x.medianMs);
    assert.equal(stats(x.samples.map(s=>s.peakKiB),6),x.peakKiB);
    const label=k==='siren'?'Default':'--opt '+k[2]+(k.endsWith('full')?' --lto full':'');
    return [label,x.medianMs.toFixed(2),(x.peakKiB/1024).toFixed(2),(x.bytes/1024).toFixed(1)];
  })));

const drawing=campaign('drawing'),visibility=campaign('trident-visibility');
assert.equal(drawing.siren.artifactSha256,replay.moduleHash);
assert.equal(drawing.siren.drawingSha256,t.drawingSha256);
assert.equal(drawing.previousSiren.identical,126);
if(!archived){
  assert.deepEqual(drawing.siren.topology,{passed:75,failed:1,unassessed:39,'not-applicable':12});
  assert.deepEqual(drawing.siren.layout,{passed:91,failed:1,unassessed:34,'not-applicable':1});
  assert.equal(drawing.svg.identical,122);
}
assert.deepEqual(drawing.previousSiren.different,[]);
assert.equal(visibility.siren.drawingSha256,t.drawingSha256);
assert.equal(visibility.siren.counts.observed,67);
const layout=campaign('trident-layout'),measures=Object.values(layout.metrics);
assert.equal(layout.selected,72);
assert.equal(measures.length,13);
for(const metric of measures){
  assert.ok(metric.assessed>0);
  assert.equal(metric.assessed+new Set(metric.excluded).size,layout.selected);
  assert.deepEqual(metric.differences,[]);
}
const coverage=measures.map(metric=>metric.assessed);
assert.deepEqual([Math.min(...coverage),Math.max(...coverage)],[5,67]);

const retry=campaign('observer-replay');
assert.equal(retry.siren,drawing.siren.structureSha256);
const stuck=retry.cases['drawing:dbc553f665d05c10'];
for(const side of [stuck.siren,stuck.pele]){
  assert.equal(side.original.timeouts[0].budgetMs,8000);
  assert.equal(side.replay.timeouts[0].budgetMs,60000);
  assert.equal(side.replay.topology,'unassessed');
}

if(!previous) {
  const prior=read(seven?'replay-check':'performance/seven/replay-check');
  assert.deepEqual(check.before,prior.candidate);
  assert.deepEqual(check.traces,prior.traces);
  const historical=readFileJson('evaluation/mermaid/results.json');
  assert.deepEqual(pkg,{...historical,siren:{...historical.siren,revision:replay.revision}});
  for(const k of ['siren','mermaid'])
    assert.equal(blood.engines[k].outputHashes,readFileJson('evaluation/mermaid/timing.json').engines[k].outputHashes);
}
const installed=campaign('access-compatibility');
for(const key of ['diagnostics','checks','versions','corpus','groups'])assert.deepEqual(installed[key],access[key]);
assert.deepEqual(Object.keys(installed.files).filter(k=>installed.files[k]!==access.files[k]),previous?['js/compile.mjs']:[]);
assert.ok(readFileSync('docs/PREVIEW.md','utf8').includes(installed.tarball));
if(!archived){
  const png=load('docs/data/performance/'+series+'/png-profile.json.gz');
  const {completed,failed,digest}=published(png,t,access.tarball);
  assert.deepEqual([completed,failed,digest],[1306,36,summarize(load('docs/data/png-profile.json.gz')).digest]);
}
const fidelity=campaign('fidelity-raw');
assert.equal(fidelity.candidate.archiveSha256,access.tarball);
assert.equal(fidelity.candidate.moduleSha256,replay.moduleHash);
assert.equal(fidelity.candidate.revision,replay.revision);
assert.equal(fidelity.candidate.stockScored['trident-blocked'],4844);
assert.deepEqual(fidelity.candidate.vitestStatuses,fidelity.previous.vitestStatuses);
assert.deepEqual(fidelity.rawChangedFiles,[]);
assert.equal(fidelity.files.length,352);
assert.equal(fidelity.fullTraceChangedFiles.length,3);

const wins=(a,b)=>node.rounds.filter(r=>r[a].median<r[b].median).length;
if(archived)assert.deepEqual([wins('native','ondine'),wins('siren','ondine'),wins('siren','previous'),wins('siren','pele')],previous?[11,0,11,12]:[12,0,11,12]);
const sharedWins=k=>panel.rounds.filter(r=>median(r.samples.Siren.timesMs)<median(r.samples[k].timesMs)).length;
if(archived)assert.deepEqual(['Ondine','Previous','Pele'].map(sharedWins),previous?[4,4,7]:[5,7,8]);
else update(docs,'paired-wins',table(['Siren faster than','247 portable / 8','522 portable / 12','522 addon / 12'],
  [['Ondine','ondine'],['Pele','pele'],['Previous','previous']].map(([label,k])=>
    [label==='Previous'?'Siren 0711abf':label,sharedWins(label),wins('siren',k),wins('native',k)])));
const readme=readFileSync(overview,'utf8');
for(const key of ['siren','pele','native','ondine'])assert.ok(readme.includes(node.medianMs[key].toFixed(2)+' ms'));
const met=outcome.filter(r=>r.at(-1)==='Met').length;
console.log('Verified sample medians and artifact links. Performance targets met',met,'of',goals.length);
if(process.argv.includes('--require-targets')&&met!==goals.length){
  console.error('Missed performance targets',outcome.filter(r=>r.at(-1)==='Missed').map(r=>r[0]));
  process.exitCode=1;
}
