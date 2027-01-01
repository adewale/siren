// Exercise the private web ABI without the JS cache. Each valid model
// must behave exactly like a single-use packet, including failed edits.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const module=new WebAssembly.Module(readFileSync('dist/siren-web.wasm'));
function host(owner){
  let onWidth;
  const api=new WebAssembly.Instance(module,{env:{
    siren_text_width(){ onWidth?.(); return -1 },
    siren_inline(){ return 0 }
  }}).exports;
  api.__wasm_call_ctors?.();
  const block=32768;
  const ptr=api.blood_alloc(3*block,16)>>>0;
  assert.ok(ptr);
  const [src,edits,out]=[ptr,ptr+block,ptr+2*block];
  function write(offset,text){
    const bytes=Buffer.from(text);
    assert.ok(bytes.length<=block);
    new Uint8Array(api.memory.buffer,offset,bytes.length).set(bytes);
    return bytes.length;
  }
  function prepare(packet,key=owner){
    const raw=api.siren_flow_prepare(src,write(src,packet),key);
    // The decoded graph must own its fields after input reuse.
    new Uint8Array(api.memory.buffer,src,block).fill(0);
    return raw;
  }
  function draw(handle,{source='flowchart TB\nA',key=owner,capacity=block,size=16,pad=8,
                        width=0,flags=19,edit=''}={}){
    const args=[src,write(src,source),out,capacity,size,pad,width,flags,1768478400];
    const n=typeof handle==='string'
      ?api.siren_render_prefixed(...args,edits,write(edits,handle+'\x01'+edit))
      :api.siren_flow_render(handle,key,...args,edits,write(edits,edit));
    return n<=0 || n>capacity ? n : Buffer.from(api.memory.buffer,out,n).toString('utf8');
  }
  return {prepare,draw,release:(h,key=owner)=>api.siren_flow_release(h,key),
    onWidth(fn){onWidth=fn},
    close(){api.blood_free(ptr,3*block)}};
}

// One node with a one-byte id and an implicit label. A different node
// makes wrong-instance reuse observable even on builds with equal slots.
const one='flow/2\0\x02\x03\x02\x02\x04\x03\0A';
const two=one.slice(0,-1)+'B';
const a=host(17n),b=host(29n);
const h=a.prepare(one),k=b.prepare(two);
assert.ok(h && k);
assert.equal(a.prepare(one,0n),0n);
for(let i=0;i<one.length;i++)assert.equal(a.prepare(one.slice(0,i)),0n);
for(const value of [Buffer.of(255),one+'extra',one+'\x01',Buffer.alloc(24577)])
  assert.equal(a.prepare(value),0n);
for(const wrong of [0n,1n,-1n,1n<<63n]){
  assert.equal(a.draw(wrong),-4);
  assert.equal(a.release(wrong),0);
}
assert.equal(b.draw(h,{key:17n}),-4);
assert.equal(b.release(h,17n),0);
assert.equal(a.draw(h,{key:29n}),-4);
assert.equal(a.release(h,29n),0);
assert.equal(b.draw(k),b.draw(two));
const baseline=a.draw(one);
assert.match(baseline,/<svg /);
assert.notEqual(baseline,b.draw(k));
for(const options of [{},{width:80,pad:14,size:24},{edit:'nA\0text\0已改'},
  {source:'---\ntitle: Graph\n---\nflowchart TB\naccTitle: Heading\nA'},
  {capacity:1},{size:0},{edit:'bad'},{edit:'nA\0text\0ok\0bad'}]){
  assert.equal(a.draw(h,options),a.draw(one,options));
  assert.equal(a.draw(h),baseline);
}
assert.equal(a.draw(h,{edit:'bad'}),-2);
assert.equal(a.draw(h,{size:0}),-3);
assert.equal(a.draw(h,{source:'pie\n"item": 1'}),-2);
assert.equal(a.draw(h,{flags:3,edit:'nA\0text\0bad'}),-2);
assert.equal(a.draw(h,{edit:Buffer.of(255)}),-2);

// A nested call cannot use or retire the graph held by the outer draw.
let entered=false;
a.onWidth(()=>{
  a.onWidth(undefined);
  entered=true;
  assert.equal(a.release(h),0);
  assert.equal(a.draw(h,{capacity:0}),-4);
});
assert.equal(a.draw(h),baseline);
assert.ok(entered);
assert.equal(a.release(h),1);
assert.equal(a.release(h),0);
const replacement=a.prepare(two);
assert.ok(replacement && replacement!==h);
assert.equal(a.draw(h),-4);
assert.equal(a.release(h),0);
assert.equal(a.draw(replacement),b.draw(k));
assert.equal(a.release(replacement),1);
assert.equal(b.release(k),1);

// The freestanding Blood 0.0.30 handle table reserves slot zero. Exhaustion
// must return zero, leave live slots usable and permit subsequent recovery.
const live=[];
for(let i=0;i<1024;i++){
  const id=a.prepare(one);
  if(!id)break;
  live.push(id);
}
assert.equal(live.length,1023);
assert.equal(new Set(live).size,live.length);
assert.equal(a.draw(live[0]),baseline);
for(const id of live)assert.equal(a.release(id),1);
const recovered=a.prepare(one);
assert.ok(recovered && !live.includes(recovered));
assert.equal(a.draw(recovered),baseline);
assert.equal(a.release(recovered),1);
a.close();
b.close();
console.log('Flow graph ownership, reentry, output and bounded slot reuse verified.');
