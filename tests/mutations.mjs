// Mutate actual examples, including multi-byte text. Minimize failing
// edits and verify that a rejected parse cannot affect later rendering.
import * as fc from 'fast-check';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {render,SirenError} from '@adewale/siren';
import {checkSvg} from './runner.mjs';

import {checkout} from '../tools/checkout.mjs';
const path=join(checkout,'tests/corpus');
const examples=readdirSync(path).filter(f=>f.endsWith('-docs.json')).sort()
  .flatMap(f=>JSON.parse(readFileSync(join(path,f))));
const canary=render('info');
const fragment=fc.constantFrom('🦕',' ','-->','"', '{','[','\n','\r','\x00','\n---\n','地','|','-',':','@','0','/','*','+++','<b>');
const numRuns=Number(process.env.MUTATIONS || 1000);
const seed=Number(process.env.SEED || 424242);
fc.assert(fc.property(fc.nat(examples.length-1),fc.nat(),fc.nat(8),fragment,(index,offset,remove,insert)=>{
  const src=examples[index],at=offset%(src.length+1);
  const text=src.slice(0,at)+insert+src.slice(at+remove);
  try {
    const result=render(text);
    checkSvg(result.svg,result.type);
  } catch (err) {
    if (!(err instanceof SirenError)) throw err;
  }
  assert.deepEqual(render('info'),canary);
}),{seed,numRuns});
console.log('Mutation properties passed',{numRuns,seed});
