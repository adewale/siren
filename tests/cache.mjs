// Exercise the published API, including a policy change inside a live
// WebAssembly import. The disabled control always computes a new drawing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';
import * as embedded from '@ade_oshineye/siren';
import * as external from '@ade_oshineye/siren/node';
import {createSiren,loadSiren} from '@ade_oshineye/siren/factory';

const layers=['drawings','validation','graphs','widths'];
const graph='flowchart TD\nA-->B\nclick A "https://example.com/"';
const now={now:1768478400000};
function check(api){
  const stats=api.cacheStats();
  for(const key of ['bytes','entries','evictions']){
    assert.equal(stats[key],layers.reduce((sum,k)=>sum+stats[k][key],0));
    for(const layer of layers)assert.ok(stats[layer][key]>=0);
  }
  assert.ok(stats.bytes<=stats.maxBytes);
  assert.equal(stats.hits,stats.drawings.hits);
  if(!stats.enabled){
    assert.equal(stats.entries,0);
    assert.equal(stats.bytes,0);
    for(const layer of layers)assert.equal(stats[layer].hits,0);
  }
  return stats;
}
for(const api of [embedded, external]){
  assert.equal(check(api).entries,0);
  const plain='flowchart TD\nA-->B';
  const first=api.render(graph,now);
  for(let i=0;i<3;i++)assert.deepEqual(api.render(graph,now),first);
  const saved=check(api);
  assert.equal(saved.hits,2);
  assert.equal(saved.validation.hits,3);
  assert.equal(saved.drawings.entries,1);
  saved.drawings.hits=0;
  assert.equal(api.cacheStats().drawings.hits,2);
  const prior=api.cacheStats();
  for(const invalid of [null,[],1,{enabled:1},{enabled:false,maxBytes:NaN},{maxBytes:1.1},
    {maxBytes:null},{maxBytes:-1},{maxBytes:2**53},{maxSize:1}])
    assert.throws(()=>api.configureCache(invalid));
  api.configureCache({enabled:true});
  assert.deepEqual(api.cacheStats(),prior);
  api.configureCache({enabled:false});
  for(let i=0;i<3;i++)assert.deepEqual(api.render(graph,now),first);
  assert.equal(check(api).bypasses,3);
  api.clearCache();
  assert.equal(check(api).bypasses,0);
  assert.equal(api.cacheStats().enabled,false);
  api.configureCache({enabled:true,maxBytes:0});
  api.render(graph);
  assert.equal(check(api).enabled,false);
  api.configureCache({maxBytes:8192});
  assert.equal(check(api).enabled,true);
  // Use measured costs to put pressure on several layers together.
  // Independent per-layer limits masquerading as a shared cap fail here.
  api.configureCache({maxBytes:prior.bytes});
  const draw=source=>{for(let i=0;i<3;i++){api.render(source,now);check(api)}};
  draw(graph);
  assert.equal(check(api).bytes,prior.bytes);
  draw(graph.replace('example.com','example.net'));
  assert.ok(check(api).evictions>0);
  api.configureCache({maxBytes:8192});
  const model=api.parse(plain);
  const expected=api.render(plain,now);
  for(let i=0;i<3;i++)assert.deepEqual(api.render(model,now),expected);
  assert.equal(check(api).graphs.hits,2);
  api.clearCache();
  assert.equal(check(api).entries,0);
  assert.deepEqual(api.render(model),expected);
  assert.equal(check(api).graphs.misses,1);
  let cleared=false;
  api.render(model,{measurer:{width(text){
    if(!cleared){cleared=true;api.clearCache()}
    return text.length*8;
  }}});
  assert.ok(cleared);
  assert.equal(check(api).entries,0);
  assert.deepEqual(api.render(model),expected);
  api.clearCache();

  // Reenter while post-processing a drawing. The outer request must
  // neither double-charge the nested commit nor undo a clear.
  api.render(graph,now);
  const schemes=['https'];
  schemes.includes=()=>{
    api.render(graph,now);
    api.render('pie\n"x": 1',{fontSize:17});
    return true;
  };
  api.render(graph,{linkSchemes:schemes});
  assert.equal(check(api).drawings.entries,1);
  api.clearCache();
  api.render(graph,now);
  schemes.includes=()=>{api.clearCache();return true};
  api.render(graph,{linkSchemes:schemes});
  assert.equal(check(api).entries,0);

  api.render(plain,now);
  api.render(plain,new Proxy(now,{ownKeys(t){
    api.configureCache({enabled:false});
    return Reflect.ownKeys(t);
  }}));
  assert.equal(check(api).enabled,false);
}

const wasm=readFileSync('dist/siren-web.wasm');
let measured=0;
globalThis.OffscreenCanvas=class {
  getContext(){return {measureText(text){measured++;return {width:8*text.length}}}}
};
const bound=createSiren(wasm);
const streamed=await loadSiren(new Response(wasm));
delete globalThis.OffscreenCanvas;
for(const api of [bound,streamed]){
  const first=api.render(graph);
  const calls=measured;
  assert.deepEqual(api.render(graph),first);
  assert.equal(measured,calls);
  assert.ok(check(api).widths.hits);
  api.configureCache({enabled:false});
  for(let i=0;i<2;i++){
    const before=measured;
    assert.deepEqual(api.render(graph),first);
    assert.ok(measured>before);
  }
  assert.ok(check(api).widths.bypasses);
}
assert.equal(embedded.cacheStats().enabled,false);
external.configureCache({enabled:true});
const texts=[graph,'flowchart LR\nA[First] --> B[Second]','pie\n"a": 2','info','gantt\nA: 2d'];
const options=[now,{...now,padding:17},{...now,links:false},{...now,responsive:false}];
fc.assert(fc.property(fc.array(fc.tuple(fc.integer({min:0,max:9}),
  fc.constantFrom(...texts),fc.constantFrom(...options),fc.constantFrom(0,1,128,1024,4096,8192)),
{minLength:10,maxLength:45}),operations=>{
  external.clearCache();
  for(const [op,source,args,maxBytes] of operations){
    if(op===0)external.clearCache();
    else if(op===1)external.configureCache({enabled:false});
    else if(op===2)external.configureCache({enabled:true,maxBytes});
    else assert.deepEqual(external.render(source,args),embedded.render(source,args));
    check(external);
  }
}),{numRuns:45,seed:221148});
console.log('Cache policy, isolation, byte accounting, reentrancy and disabled render parity passed');
