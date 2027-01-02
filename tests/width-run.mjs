// Exercise the private import at raw byte boundaries, including cases
// that valid Blood UTF-8 strings cannot produce.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';

const source=readFileSync('js/siren.mjs','utf8')+'\nexport {canvasHost};';
const {canvasHost,createSiren}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let ready=true,measurements=0;
const face={family:'Alpha'};
globalThis.fonts=Object.assign(new EventTarget(),{
  size:1,status:'loaded',check(){return ready},*[Symbol.iterator](){yield face}
});
globalThis.OffscreenCanvas=class {
  getContext(){return {measureText(text){return {width:++measurements}}}}
};
let memory=new WebAssembly.Memory({initial:1});
const make=()=>canvasHost(new TextDecoder('utf-8',{fatal:true}),()=>memory);
const host=make(),encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const events=[];
host.measureWith({width(...args){events.push(args);return events.length}});
function checkBytes(input){
  const ptr=memory.buffer.byteLength-input.length;
  new Uint8Array(memory.buffer,ptr).set(input);
  const before=events.length;
  let text;
  try {text=decoder.decode(input)}
  catch {
    assert.throws(()=>host.width(ptr,input.length,14,3),TypeError);
    assert.equal(events.length,before);
    return;
  }
  for(let i=1;i<=2;i++){
    assert.equal(host.width(ptr,input.length,14,3),before+i);
    assert.deepEqual(events.at(-1),[text,14,3]);
  }
}
for(const n of [0,1,32,39,40,41,256,257]){
  for(const suffix of ['','\0','é','漢字','😺'])checkBytes(encoder.encode('a'.repeat(n)+suffix));
}
memory.grow(1);
checkBytes(encoder.encode('\ufeffBOM'));
memory=new WebAssembly.Memory({initial:1});
checkBytes(encoder.encode('replacement'));
assert.throws(()=>host.width(-1,1,12,0),RangeError);
assert.throws(()=>host.width(1,-1,12,0),RangeError);
fc.assert(fc.property(fc.uint8Array({maxLength:96}),checkBytes),{seed:5008,numRuns:400});

const cache=make();
const sample=(text,size=12,style=0)=>{
  const encoded=encoder.encode(text);
  new Uint8Array(memory.buffer,3).set(encoded);
  return cache.width(3,encoded.length,size,style);
};
cache.select('Alpha','Other');
const initial=sample('label');
assert.equal(sample('label'),initial);
assert.notEqual(sample('label',12,1),initial);
assert.notEqual(sample('label',13),initial);
const mono=sample('label',12,4);
cache.select('Beta','Other');
assert.equal(sample('label',12,4),mono);
assert.notEqual(sample('label'),initial);
cache.select('Alpha','Other');
assert.equal(sample('label'),initial);
fonts.dispatchEvent(new Event('loadingdone'));
cache.select('Alpha','Other');
assert.notEqual(sample('label'),initial);
ready=false;
assert.notEqual(sample('pending'),sample('pending'));
ready=true;
assert.equal(sample('pending'),sample('pending'));

// Expiring the oldest face and resetting the entry cap must remove
// every alias. The new active map remains immediately usable.
const old=sample('label');
for(let size=13;size<=44;size++)sample('label',size);
assert.notEqual(sample('label'),old);
fonts.size++;
cache.select();
const first=sample('0');
for(let i=1;i<=16384;i++)sample(String(i));
const last=measurements;
assert.equal(sample('16384'),last);
const zero=sample('0');
assert.notEqual(zero,first);
assert.equal(sample('0'),zero);

// A nested draw gets its own instance. An interrupted callback must
// neither mask the original exception nor poison the next run.
const engine=createSiren(readFileSync('dist/siren-web.wasm'));
const graph='flowchart LR\nA[Repeat] --> B[Repeat]';
function draw(nested){
  const calls=[];
  const result=engine.render(graph,{measurer:{width(text,size,style){
    if(!calls.length)nested?.();
    calls.push([text,size,style]);
    return text.length*8;
  }}});
  return {result,calls};
}
const plain=draw();
assert.ok(plain.calls.length>1);
assert.deepEqual(draw(()=>assert.deepEqual(draw(),plain)),plain);
const interrupted=Error('stop measurement');
assert.throws(()=>draw(()=>{throw interrupted}),e=>e===interrupted);
engine.forgetTextWidths();
assert.deepEqual(draw(),plain);
console.log('Width imports match UTF-8, callback, memory replacement, font and eviction controls');
