// Compare every recorded observation with the previous verified build.
// Pin the digests as well so another checkout needs only its own traces.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from '../tests/contract.mjs';

function summarize(dir,inventory){
  const read=name=>JSON.parse(readFileSync(join(dir,name+'.json')));
  const {status,moduleHash,reference,revision,seed,missing,comparisons,suites}=read('summary');
  assert.ok(['matched','incompatible'].includes(status));
  assert.deepEqual(missing,[]);
  assert.equal(Object.keys(suites).length,43);
  const artifacts={module:moduleHash};
  const traces={};
  let n=0;
  for(const suite of Object.keys(suites).sort()){
    assert.match(suite,/^[a-z0-9-]+$/);
    const {artifact,...observations}=read(suite);
    assert.equal(observations.suite,suite);
    assert.deepEqual(observations.summary,suites[suite]);
    assert.equal(observations.rows.length,suites[suite].total);
    if(artifact){
      const kind=suite.split('-')[0];
      assert.match(artifact,/^[0-9a-f]{64}$/);
      artifacts[kind]??=artifact;
      assert.equal(artifacts[kind],artifact);
    }
    // Include the clock, generated edits, IDs, source hashes, diagnostics
    // and original result fields, including all reviewed discrepancies.
    traces[suite]=hash(JSON.stringify(observations));
    inventory?.add(suite,observations.rows);
    n+=observations.rows.length;
  }
  assert.equal(n,comparisons);
  return {revision,artifacts,records:{status,reference,seed,comparisons,traces}};
}
// Chromium suites come first in the sorted trace keys. Compare corresponding
// rows without reparsing any files or retaining both sets of complete results.
function changedDrawings(){
  const groups={},seen=new Set(),browser=new Map();
  function add(name,rows){
    const group=name==='chromium'?'documentation':name.replace(/^(chromium|parsed|native|factory|wasi)-/,'');
    if(name.startsWith('chromium')){
      browser.set(group,rows.map(({id,sourceHash,differences,type})=>({id,sourceHash,label:differences.length?type:'headless'})));
    }
    const canvas=browser.get(group);
    for(const [i,row] of rows.entries())if(row.differences.length){
      assert.equal(canvas[i]?.id,row.id,name);
      assert.equal(canvas[i].sourceHash,row.sourceHash,name);
      assert.ok(row.differences.includes('svg')&&row.differences.every(f=>['width','height','svg'].includes(f)));
      const bucket=groups[canvas[i].label]??={count:0,inputs:new Set()};
      bucket.count++;
      bucket.inputs.add(row.sourceHash);
      seen.add(row.sourceHash);
    }
  }
  function summary(){
    const rows=Object.fromEntries(Object.keys(groups).sort().map(k=>[k,[groups[k].count,groups[k].inputs.size]]));
    return {rows,distinct:seen.size};
  }
  return {add,summary};
}

const current=JSON.parse(readFileSync('dist/compatibility.json'));
const inventory=changedDrawings();
const after=summarize(current.directory,inventory);
assert.equal(after.artifacts.module,hash(readFileSync('dist/index.js')));
const baseline=process.argv[2];
if(baseline){
  const {records,...before}=summarize(baseline);
  assert.deepEqual(after.records,records);
  const {records:checked,...candidate}=after;
  writeFileSync('dist/replay-check.json',JSON.stringify({before,candidate,...checked},null,2)+'\n');
}else{
  const {before,candidate,...expected}=JSON.parse(readFileSync('docs/data/replay-check.json'));
  assert.deepEqual(after.records,expected);
}
console.log('Identical observation digests for',Object.keys(after.records.traces).length,'suites and',after.records.comparisons,'comparisons');

const breakdown=inventory.summary();
console.log('Changed drawings by Canvas family or headless font control',breakdown);
assert.deepEqual(breakdown,JSON.parse(readFileSync(new URL('../docs/data/differences.json',import.meta.url))));
