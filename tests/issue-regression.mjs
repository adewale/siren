// Run only after a fresh comparison. This checks reproducibility of known
// fixes without modifying the reference, traces or the strict verdict.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {artifacts} from './artifacts.mjs';
import {hash,traceFingerprint} from './contract.mjs';
import {lock} from '../tools/checkout.mjs';

const read=file=>JSON.parse(readFileSync(file));
const report=read('dist/compatibility.json');
assert.ok(['matched','incompatible'].includes(report.status),'Incomplete comparison');
assert.deepEqual(report,read(report.directory+'/summary.json'));
assert.equal(report.reference,lock.commit);
assert.equal(report.moduleHash,hash(readFileSync('dist/index.js')),'Stale build');
assert.deepEqual(report.builds,artifacts(),'Stale build or inputs');
assert.deepEqual(report.missing,[]);
const expected=read('tests/issue-layouts.json');
assert.equal(expected.reference,report.reference);
assert.equal(expected.seed,report.seed);
assert.deepEqual(Object.keys(report.suites).sort(),Object.keys(expected.suites).sort());
const binaries={native:'siren',factory:'dist/siren-web.wasm',wasi:'dist/siren.wasm'};
let changed=0,total=0;
for(const [suite,summary] of Object.entries(report.suites)) {
  const trace=read(report.directory+'/'+suite+'.json');
  assert.equal(trace.suite,suite);
  assert.deepEqual(trace.summary,summary);
  const file=binaries[suite.split('-')[0]];
  if(file) assert.equal(trace.artifact,hash(readFileSync(file)),'Stale '+file);
  const fingerprint=traceFingerprint(trace);
  assert.equal(fingerprint.changed,summary.incompatible,suite);
  assert.equal(fingerprint.total,summary.total,suite);
  assert.deepEqual(fingerprint,expected.suites[suite],suite+' differs from the reviewed layouts. Inspect '+suite+'.json');
  changed+=fingerprint.changed;
  total+=fingerprint.total;
}
assert.equal(total,report.comparisons);
console.log('Reviewed layout differences reproduced', {changed,total,strictParity:report.status});
const {checkAdvances}=await import('./measure-control.mjs');
await checkAdvances(report.directory);
