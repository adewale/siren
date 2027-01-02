import * as fc from 'fast-check';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {render} from '@ade_oshineye/siren';
import {checkout} from '../tools/checkout.mjs';
import {probe} from './differential.mjs';
import {hash} from './contract.mjs';

export function documents() {
  const path=join(checkout,'tests/corpus');
  return readdirSync(path).filter(f=>f.endsWith('-docs.json')).sort()
    .flatMap(f=>JSON.parse(readFileSync(join(path,f))).map((source,i)=>({
      id:f.replace('-docs.json','')+'-'+i+'-'+hash(source).slice(0,12),source
    })));
}
// Rebuild each generated input from the pinned document, independent
// of the renderer observation and without serializing lone surrogates.
export function replayEdit(examples,{id,edit:{index,at,remove,insert},sourceHash}){
  const text=examples[index].source;
  const source=text.slice(0,at)+insert+text.slice(at+remove);
  assert.equal(hash(source),sourceHash,'Mutation drifted before replay: '+id);
  return {id,source};
}
export async function edits(examples,numRuns=6000,seed=424242) {
  assert.ok(Number.isSafeInteger(numRuns) && numRuns>0 && Number.isSafeInteger(seed));
  const canary=render('info');
  const fragment=fc.constantFrom('🦕',' ','-->','"', '{','[','\n','\r','\x00','\n---\n','地','|','-',':','@','0','/','*','+++','<b>');
  const edit=fc.record({
    index:fc.nat(examples.length-1),offset:fc.nat(),remove:fc.nat(8),insert:fragment
  });
  function run({index,offset,remove,insert},i) {
    const {id,source:src}=examples[index],at=offset%(src.length+1);
    const source=src.slice(0,at)+insert+src.slice(at+remove);
    const row=probe({id:id+'-'+i,source});
    assert.deepEqual(render('info'),canary,'Render state leaked after '+row.id);
    return {...row,edit:{seed,index,at,remove,insert}};
  }
  const rows=(await fc.sample(edit,{seed,numRuns})).map(run);
  assert.equal(rows.length,numRuns);
  if(rows.some(row=>row.differences.length)){
    // Minimize the first disagreement without losing counts for the rest.
    let failure;
    try {
      await fc.assert(fc.property(edit,change=>!run(change,'shrink').differences.length),{seed,numRuns});
    } catch (error) { failure=error }
    assert.match(failure?.message ?? '',/^Property failed/,'Failure did not reproduce');
    console.log(failure.message);
  }
  return rows;
}
