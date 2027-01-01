// Independent extraction check, run with Node 24 after a full comparison.
// Only inspect static calls. Do not run test files or save Siren outcomes.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {regressions} from './regressions.mjs';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {checkout,verifyCheckout,lock} from './checkout.mjs';

verifyCheckout();
const read=filename=>JSON.parse(readFileSync(filename));
const prior=read('dist/compatibility.json');
assert.ok(['matched','incompatible'].includes(prior.status));
assert.equal(prior.reference,lock.commit);
const pinned=new Set();
for(const group of ['documentation','trident','drawing','mermaid13','mutations','options']){
  const {rows}=read(join(prior.directory,group+'.json'));
  assert.equal(rows.length,prior.suites[group].total);
  for(const row of rows) pinned.add(row.sourceHash);
}
const extracted=await regressions(checkout);
const sources=[...extracted].filter(source=>!pinned.has(hash(source)));
const examples=sources.map(source=>({id:'combined-'+hash(source).slice(0,12),source}));
assert.equal(examples.length,2125);
const pin=read('tests/corpora/lock.json').upstream;
assert.equal(pin.commit,lock.commit);
const lines=examples.map(r=>JSON.stringify(r)).join('\n')+'\n';
assert.equal(hash(lines),pin.sha256,'Upstream extraction changed');
assert.equal(hash(readFileSync('tests/corpora/upstream.jsonl')),pin.sha256);
console.log('Upstream inputs reproduced',examples.length,hash(lines));
