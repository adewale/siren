// A deterministic font host lets us change available faces between
// synchronous WASM calls, including inside an options getter.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createSiren} from '@adewale/siren/factory';
import * as fc from 'fast-check';

let unit=10,ready=true;
globalThis.OffscreenCanvas=class {
  getContext(){return {font:'',measureText(text){return {width:text.length*unit}}}}
};
globalThis.fonts={size:1,check(){return ready}};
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
