// Exercise the raw binding with the registry's internal preview permission
// so the cache and post-processing can be tested independently.
import {createSiren} from '@adewale/siren/factory';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
const original=globalThis.TextEncoder;
let writes=0;
globalThis.TextEncoder=class extends original {
  encodeInto(text,buffer){writes++;return super.encodeInto(text,buffer)}
};
try{
  const engine=createSiren(readFileSync('dist/siren-web.wasm'));
  const draw=(text,options={})=>engine.render(text,options,undefined,true);
  fc.assert(fc.property(fc.nat(500),fc.boolean(),(n,fail)=>{
    const first='info\ntitle First '+n,second='info\ntitle Second '+n;
    engine.forgetTextWidths();
    assert.throws(()=>draw(first,{outputLimit:1}),{code:'limit'});
    const failed=writes;
    const reference=draw(first);
    assert.ok(writes>failed);
    engine.forgetTextWidths();
    let nested;
    const go=()=>draw(first,{get links(){
      nested=draw(second);
      if(fail)throw Error('interrupted');
      return true;
    }});
    if(fail)assert.throws(go,/interrupted/);
    else assert.deepEqual(go(),reference);
    const after=writes;
    assert.deepEqual(draw(second),nested);
    assert.equal(writes,after,'outer draw overwrote nested preview');
  }),{seed:731902,numRuns:32});
}finally{globalThis.TextEncoder=original}
console.log('Interrupted and nested finalization preserve the last completed preview');
