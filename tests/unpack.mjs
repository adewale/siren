import {unpack} from '../js/unpack.mjs';
import {deflateRawSync,constants} from 'node:zlib';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
const input=fc.oneof(fc.uint8Array({maxLength:32768}),fc.record({n:fc.integer({min:0,max:70000}),m:fc.integer({min:1,max:257})}).map(({n,m})=>Uint8Array.from({length:n},(_,i)=>i%m)));
await fc.assert(fc.property(input,fc.constantFrom({level:0},{level:9},{strategy:constants.Z_FIXED}), (data,options)=>{
  const compressed=deflateRawSync(data,options);
  assert.deepEqual(unpack(compressed,data.length),data);
  assert.throws(()=>unpack(compressed.subarray(0,-1),data.length));
}),{seed:424242,numRuns:120});
console.log('Embedded module decoder matched 120 stored, fixed and dynamic block trials');

// Exercise the browser fallback independently of Node's native decoder.
// The WASM decoder sees only the pinned payload emitted at build time.
const {decoder,unzstd}=await import('../tools/payload.mjs');
const {zstdCompressSync}=await import('node:zlib');
for(const n of [1,32,127,4096,32768,131073,262144]){
  const bytes=Uint8Array.from({length:n},(_,i)=>i*31+(i>>>9));
  const frame=zstdCompressSync(bytes);
  assert.deepEqual(unzstd(frame,n,decoder),bytes);
  assert.throws(()=>unzstd(frame,n+1,decoder),/Invalid embedded/);
}
console.log('Zstandard native and browser paths agree for seven buffer sizes');
