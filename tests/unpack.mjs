import {unpack} from '../js/unpack.mjs';
import {deflateRawSync,zstdCompressSync,constants} from 'node:zlib';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
const input=fc.oneof(fc.uint8Array({maxLength:32768}),fc.record({n:fc.integer({min:0,max:70000}),m:fc.integer({min:1,max:257})}).map(({n,m})=>Uint8Array.from({length:n},(_,i)=>i%m)));
await fc.assert(fc.property(input,fc.constantFrom({level:0},{level:9},{strategy:constants.Z_FIXED}), (data,options)=>{
  const compressed=deflateRawSync(data,options);
  assert.deepEqual(unpack(compressed,data.length),data);
  assert.throws(()=>unpack(compressed.subarray(0,-1),data.length));
}),{seed:424242,numRuns:120});
console.log('Embedded module decoder matched 120 stored, fixed and dynamic block trials');

// Exercise the embedded Zstandard decoder against Node's compressor.
const {decoder}=await import('../tools/payload.mjs');
const {unzstd}=await import('../js/unzstd.mjs');
await fc.assert(fc.property(input.filter(data=>data.length>0),fc.constantFrom(1,19),(data,level)=>{
  const frame=zstdCompressSync(data,{params:{[constants.ZSTD_c_compressionLevel]:level}});
  assert.deepEqual(unzstd(frame,data.length,decoder),data);
  assert.throws(()=>unzstd(frame.subarray(0,-1),data.length,decoder),/Invalid embedded module/);
}),{seed:424242,numRuns:60});
// The shipped module is far larger than the decoder's initial memory.
const large=Uint8Array.from({length:3<<20},(_,i)=>i*31+(i>>>9));
assert.deepEqual(unzstd(zstdCompressSync(large),large.length,decoder),large);
console.log('Embedded Zstandard decoder matched 60 trials and a 3 MiB module');
