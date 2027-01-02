// A deterministic font host lets us change available faces between
// synchronous WASM calls, including inside an options getter.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createSiren} from '@ade_oshineye/siren/factory';
import * as fc from 'fast-check';

let unit=10,ready=true,failure;
globalThis.OffscreenCanvas=class {
  getContext(){return {font:'',measureText(text){if(failure)throw failure;return {width:text.length*unit}}}}
};
globalThis.fonts=Object.assign(new EventTarget(),{size:1,status:'loaded',check(){return ready}});
const engine=createSiren(readFileSync('dist/siren-web.wasm'));
const source='flowchart LR\nFoo-->Bar';
const width=options=>engine.render(source,options).width;
const base=width();
fc.assert(fc.property(fc.integer({min:11,max:30}),delta=>{
  unit=delta;
  globalThis.fonts.size++;
  assert.equal(width(),base+6*(unit-10));
  unit++;
  assert.equal(width({get padding(){engine.forgetTextWidths();return 8}}),base+6*(unit-10));
  ready=false;
  engine.forgetTextWidths();
  assert.equal(width(),base+6*(unit-10));
  ready=true;
  unit++;
  assert.equal(width(),base+6*(unit-10));
}),{seed:424242,numRuns:50});
console.log('Font readiness, new faces and reentrant invalidation matched 50 trials');

// Loading a replacement face need not change FontFaceSet.size.
for(const signal of ['loading','loadingdone','loadingerror','status']){
  unit++;
  if(signal==='status')fonts.status='loading';
  else fonts.dispatchEvent(new Event(signal));
  assert.equal(width(),base+6*(unit-10));
}
fonts.status='loaded';

const Native=WebAssembly.Instance;
let allocations=0;
try {
  WebAssembly.Instance=class extends Native {
    constructor(...args){super(...args);allocations++}
  };
  for(const E of [Error,WebAssembly.RuntimeError]){
    const fresh=createSiren(readFileSync('dist/siren-web.wasm'));
    const before=allocations;
    failure=new E('measurement unavailable');
    assert.throws(()=>fresh.render(source),e=>e===failure);
    failure=undefined;
    assert.equal(fresh.render(source).width,width());
    assert.equal(allocations,before+2,'Interrupted instance reused');
    assert.throws(()=>fresh.render('info bad'),{code:'syntax'});
    assert.equal(fresh.render(source).width,width());
    assert.equal(allocations,before+2,'Ordinary syntax error discarded instance');
  }
} finally { WebAssembly.Instance=Native }

// Pele #164. A document and a worker can resolve system-ui differently.
// A missing or unavailable document context should still permit measurement.
const wasm=readFileSync('dist/siren-web.wasm');
const calls=[];
const fake=kind=>({getContext(){return {measureText(text){
  calls.push(kind);
  return {width:text.length*(kind==='document'?16:10)};
}}}});
globalThis.OffscreenCanvas=class {constructor(){return fake('worker')}};
for(const [createElement,expected] of [
  [()=>fake('document'),'document'],
  [()=>({getContext:()=>null}),'worker'],
  [()=>{throw Error('No canvas')},'worker'],
  [undefined,'worker']
]){
  if(createElement)globalThis.document={createElement};
  else delete globalThis.document;
  calls.length=0;
  const result=createSiren(wasm).render(source,{fontFamily:'system-ui'});
  assert.deepEqual([...new Set(calls)],[expected]);
  assert.equal(result.width,base+(expected==='document'?36:0));
}
