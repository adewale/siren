// After replay-delta.mjs, enumerate the exact IDs in the proposal.
// This report is specific to the geometry changes after b00c499.
// Keep legacy evidence immutable. This tool only writes to dist.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash,traceFingerprint} from '../tests/contract.mjs';
const read=file=>JSON.parse(readFileSync(file));
const original=read('docs/data/baseline.json');
const report=read('dist/compatibility.json');
const delta=read('dist/review-delta.json');
const proposal=read('dist/review-candidate.json');
assert.equal(delta.previous,original.builds['dist/index.js']);
assert.equal(report.moduleHash,delta.current);
assert.equal(delta.total,report.comparisons);
const evidence=new Map(),effects=new Map(),cases=new Set(),changed=new Set();
for(const item of delta.deltas){
  const key=item.suite+'/'+item.id;
  assert.ok(!evidence.has(key),key);
  evidence.set(key,item);
}
const hosts={};
let decisions=0,exact=0,rejections=0,different=0,changedPrior=0;
for(const [name,suite] of Object.entries(report.suites)){
  const trace=read(join(report.directory,name+'.json'));
  assert.deepEqual(traceFingerprint(trace),proposal.suites[name]);
  assert.deepEqual(trace.summary,suite);
  const [,host='node',group='documentation']=name==='chromium'?['','chromium']:
    name.match(/^(?:(native|factory|wasi|chromium|parsed)-)?(.+)$/);
  const count=hosts[host]??={total:0,exact:0,bothRejected:0,changed:0};
  for(const row of trace.rows){
    const key=name+'/'+row.id;
    cases.add(row.utf16??row.sourceHash);
    assert.equal(row.expected===null,row.actual===null,key);
    decisions++; count.total++;
    if(row.expected===null){rejections++; count.bothRejected++}
    else if(row.expected===row.actual){exact++; count.exact++}
    else {different++; count.changed++; changed.add(row.utf16??row.sourceHash)}
    const diff=evidence.get(key);
    if(!diff)continue;
    assert.equal(diff.source,row.sourceHash,key);
    assert.equal(diff.expected,row.expected,key);
    assert.equal(diff.actual,row.actual,key);
    assert.notEqual(diff.old,diff.actual,key);
    if(diff.old!==diff.expected)changedPrior++;
    evidence.delete(key);
    let property;
    if(row.id.startsWith('sankey') || row.id==='combined-30938d4bf1f7' ||
       row.id.startsWith('docs/syntax/'))property='tests/bands.mjs';
    else if(row.id.startsWith('flowchart/'))property='tests/agentic-assertions.mjs';
    else if(row.id.startsWith('architecture/') || row.id.startsWith('grid/'))property='tests/layout-geometry.mjs';
    else if(row.id==='combined-47ef2c5c4aee')property='tests/route-clearance.mjs';
    else assert.fail('Unreviewed change '+key);
    const record=effects.get(group+'/'+row.id)??{group,id:row.id,source:row.sourceHash,property,hosts:[]};
    assert.equal(record.source,row.sourceHash);
    assert.ok(!record.hosts.includes(host));
    record.hosts.push(host);
    effects.set(group+'/'+row.id,record);
  }
}
assert.equal(evidence.size,0);
assert.equal(decisions,report.comparisons);
assert.equal(different+exact+rejections,decisions);
for(const record of effects.values()){
  const expected=Object.keys(hosts).filter(h=>!(record.group==='mutations'&&h==='parsed'));
  assert.deepEqual(record.hosts.toSorted(),expected.toSorted(),record.id);
}
const summary={before:original.revision,revision:report.revision,module:delta.current,
  decisions,exact,rejections,different,unique:cases.size,uniqueChanged:changed.size,hosts,
  weighted:delta.summary.weighted,distinct:delta.summary.distinct,
  deltaHash:hash(JSON.stringify(delta.deltas)),observations:delta.deltas.length,changedPrior,records:effects.size};
writeFileSync('dist/review-summary.json',JSON.stringify({...summary,changes:[...effects.values()]},null,2)+'\n');
console.log(summary);
