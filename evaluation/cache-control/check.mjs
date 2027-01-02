// Untimed controls for the benchmark-only, source-keyed outer memoizer.
import assert from 'node:assert/strict';
import {memoize} from '../cache-worker.mjs';

// A hit makes its entry most recent. The third key costs the entire
// budget, so both smaller keys must be removed before it is inserted.
const small=memoize(()=>'',false,3);
for(const key of ['x','y','x','abc'])small.draw(key);
assert.deepEqual(small.snapshot(),{hits:1,misses:3,bytes:3,entries:1,evictions:2});
small.clear();
assert.deepEqual(small.snapshot(),{hits:0,misses:0,bytes:0,entries:0,evictions:0});

// UTF-8 charges four bytes for the emoji. Neither an oversized miss nor
// a throwing renderer should evict a usable entry or publish a failure.
const called=[];
const lru=memoize(key=>{
  called.push(key);
  if(key==='!')throw Error('rejected');
  return key;
},false,4);
for(const key of ['x','y','x','z','x','y','😀','😀'])lru.draw(key);
for(let n=0;n<2;n++)assert.throws(()=>lru.draw('!'),/rejected/);
assert.equal(lru.draw('x'),'x');
assert.deepEqual(called,['x','y','z','y','😀','😀','!','!']);
assert.deepEqual(lru.snapshot(),{hits:3,misses:8,bytes:4,entries:2,evictions:2});

// An external record cache must give the caller ownership on misses too.
const original={type:'flowchart',svg:'<svg/>',links:[{id:'A',href:'#example',internal:true}]};
const records=memoize(()=>original,true);
for(let i=0;i<3;i++){
  const copy=records.draw('input');
  assert.deepEqual(copy,original);
  copy.svg='changed';
  copy.links[0].href='changed';
  copy.links.push({});
  assert.equal(original.svg,'<svg/>');
  assert.equal(original.links[0].href,'#example');
  assert.equal(original.links.length,1);
}
assert.equal(records.snapshot().hits,2);
console.log('Checked LRU promotion, reset, byte cap, exceptions and caller-owned results');
