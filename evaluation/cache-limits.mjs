// Untimed capacity sensitivity on the complete documentation set. Repeat
// the same cyclic scan to expose eviction when the working set just misses.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cacheStats, clearCache, configureCache, render} from '@ade_oshineye/siren';
import {documents} from '../tests/edits.mjs';
import {hash} from '../tests/contract.mjs';
import {now} from '../tests/runner.mjs';
import {lock,verifyCheckout} from '../tools/checkout.mjs';

const read=name=>JSON.parse(readFileSync(name));
verifyCheckout();
const inputs=documents();
const pin=read('docs/data/performance/boost/native.json');
assert.deepEqual(inputs.map(i=>i.id),Object.keys(read('tests/coverage.json')));
assert.equal(pin.reference,lock.commit);
const report={module:hash(readFileSync('dist/index.js')),reference:lock.commit,now,documents:inputs.length,scans:[]};
const options={now};
const outcomes=new Map();
for(const maxBytes of [0,262144,1048576,2097152,4194304,16777216]){
  configureCache({maxBytes});
  clearCache();
  const scans=[];
  for(let i=0;i<4;i++){
    const start=cacheStats();
    const hitCounts={};
    const hashes=inputs.map(({id,source})=>{
      const before=cacheStats();
      const value=render(source,options);
      const after=cacheStats();
      assert.ok(after.bytes>=0 && after.bytes<=maxBytes);
      const event=['hits','bypasses','misses'].filter(key=>after[key]>before[key]);
      assert.equal(event.length,1,id);
      if(event[0]!=='hits')hitCounts[value.type]=(hitCounts[value.type]??0)+1;
      const result=hash(JSON.stringify(value));
      if(!maxBytes && !i)outcomes.set(id,result);
      else assert.equal(result,outcomes.get(id),id);
      return hash(value.svg);
    });
    assert.equal(hash(JSON.stringify(hashes)+'\n'),pin.outputHashes['522']);
    const end=cacheStats();
    const delta=key=>end[key]-start[key];
    scans.push({hits:delta('hits'),misses:delta('misses'),bypasses:delta('bypasses'),
      evictions:delta('evictions'),bytes:end.bytes,uncached:hitCounts});
  }
  report.scans.push({maxBytes,scans,layers:cacheStats()});
}
console.log(JSON.stringify(report,null,2));
