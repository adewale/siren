// Use the raw web ABI so identical documents still run layout on every
// pass. UTC and the built-in table remove browser font and date variation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const input=readFileSync(0);
const sources=[];
for(let i=0;i<input.length;){
  const n=input.readUInt32LE(i);
  i+=4;
  assert.ok(n>0 && i+n<=input.length);
  sources.push(input.subarray(i,i+n));
  i+=n;
}
assert.equal(sources.length,522);
const wasm=readFileSync(process.argv[2]);
const {instance}=await WebAssembly.instantiate(wasm,{
  env:{siren_text_width(){return -1},siren_inline(){return 0}}
});
const api=instance.exports;
api.__wasm_call_ctors?.();
const linearBytes=[api.memory.buffer.byteLength];
const outputs=[];
for(let pass=0;pass<3;pass++){
  const hash=createHash('sha256');
  for(const src of sources){
    const ptr=api.blood_alloc(src.length,16)>>>0;
    assert.ok(ptr);
    new Uint8Array(api.memory.buffer,ptr,src.length).set(src);
    let capacity=32768;
    for(;;){
      const out=api.blood_alloc(capacity,16)>>>0;
      assert.ok(out);
      const n=api.siren_render_at(ptr,src.length,out,capacity,16,8,0,1,1768478400);
      assert.ok(n>0);
      if(n<=capacity){
        const prefix=Buffer.alloc(4);
        prefix.writeUInt32LE(n);
        hash.update(prefix);
        hash.update(new Uint8Array(api.memory.buffer,out,n));
      }
      api.blood_free(out,capacity);
      if(n<=capacity)break;
      assert.ok(n<=4_000_000);
      capacity=n;
    }
    api.blood_free(ptr,src.length);
  }
  outputs.push(hash.digest('hex'));
  linearBytes.push(api.memory.buffer.byteLength);
}
console.log(JSON.stringify({node:process.version,wasmBytes:wasm.length,
  wasmSha256:createHash('sha256').update(wasm).digest('hex'),linearBytes,outputs}));
