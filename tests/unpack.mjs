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
