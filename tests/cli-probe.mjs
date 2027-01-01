// Fork the CLI from a small process. A browser comparison can leave the
// orchestrator with hundreds of MiB of mapped heap. Duplicating its page
// tables for every exec dominates the cost of a short-lived native renderer.
// Keep a fresh CLI and its independent timeout and stream checks per input.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {siren,now} from './runner.mjs';
import {hash} from './contract.mjs';

const {binary,clock,items}=JSON.parse(readFileSync(0,'utf8'));
assert.equal(clock,now);
assert.equal(process.env.SIREN,undefined,'CLI checks require the local binary');
assert.equal(hash(readFileSync('./siren')),binary);
const rows=items.map(({id,source})=>{
  assert.ok(source.isWellFormed());
  try {
    const result=siren(source,'--now',String(clock));
    return {id,input:hash(source),actual:result};
  } catch(e){throw Error('Native CLI failed on '+id,{cause:e})}
});
assert.equal(hash(readFileSync('./siren')),binary);
process.stdout.write(JSON.stringify(rows));
