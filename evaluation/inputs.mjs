import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {checkout,lock,verifyCheckout} from '../tools/checkout.mjs';
import {reference,now} from '../tests/runner.mjs';
import {render} from '@adewale/siren';

export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const engines={pele:reference,siren:source=>render(source,{now})};
export function inputs() {
  verifyCheckout();
  const corpus=JSON.parse(readFileSync('dist/corpus.json'));
  assert.equal(lock.commit,corpus.ref);
  assert.equal(lock.commit,corpus.candidate);
  const cases=corpus.records.map(({id,type,target,actual})=>{
    const [,family,index,hash]=id.match(/^(.+)-(\d+)-([0-9a-f]+)$/);
    const source=JSON.parse(readFileSync(join(checkout,'tests/corpus',family+'-docs.json')))[Number(index)];
    assert.equal(digest(source).slice(0,12),hash);
    const pele=reference(source),siren=engines.siren(source);
    assert.equal(digest(pele.svg),target,id+' has a different oracle result');
    assert.equal(digest(siren.svg),actual,id+' differs from the native corpus, rebuild before evaluating');
    return {id,type,index:Number(index),source,pele,siren};
  });
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  const revision=git('rev-parse','HEAD');
  return {revision,lock,node:process.version,jsSha256:digest(readFileSync('dist/index.js')),cases};
}
