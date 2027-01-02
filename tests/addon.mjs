// Build with npm run build:addon first. The native and WASM modules use
// identical public models but have independent registries and allocators.
import assert from 'node:assert/strict';
import {Worker,isMainThread} from 'node:worker_threads';
import {once} from 'node:events';
import * as reference from '@ade_oshineye/siren';
import * as native from '../dist/native.js';
import {documents} from './edits.mjs';
import {readFixtures} from './differential.mjs';
import {now} from './runner.mjs';

function compare(source,options={now},id){
  const run=api=>{
    try{return api.render(source,options)}
    catch(e){
      if(!(e instanceof api.PeleError))throw e;
      const {code,message,type,mermaidType,line,column,snippet}=e;
      return {code,message,type,mermaidType,line,column,snippet};
    }
  };
  assert.deepEqual(run(native),run(reference),id);
}
const source='flowchart LR\nA-->B';
if(isMainThread){
  // Loading the library first on the parent thread can conceal a worker
  // teardown bug. Let each of these workers be the only live user.
  for(let i=0;i<3;i++){
    const worker=new Worker(new URL(import.meta.url));
    assert.deepEqual(await once(worker,'exit'),[0]);
  }
  const wasm=WebAssembly.Instance;
  let instances=0;
  try {
    WebAssembly.Instance=class extends wasm{constructor(...args){super(...args);instances++}};
    const expected=reference.render(source);
    const before=instances;
    assert.deepEqual(native.render(source),expected);
    assert.equal(instances,before,'Unexpected fallback on headless render');
    compare(source,{measurer:{width:text=>text.length*12}});
    assert.equal(instances,before+1,'Expected canvas service for custom measurer');
  }finally{WebAssembly.Instance=wasm}
  for(const group of [documents(),...['trident','drawing','mermaid13','upstream'].map(readFixtures)]){
    for(const {source,id} of group)compare(source,{now},id);
    console.log(group.length,'Node-API comparisons passed');
  }
  for(const {source,id} of documents())compare(source,{now,fontSize:20,padding:17,maxWidth:280,idPrefix:'n-'},id);
  const draw=api=>{
    const model=api.parse(source);
    model.edges[0].text='new label';
    return api.render(model);
  };
  assert.deepEqual(draw(native),draw(reference));
  const long='flowchart TB\n'+Array.from({length:150},(_,i)=>'A --> B'+i).join('\n');
  assert.ok(native.render(long).svg.length>32768);
  compare(long);
  compare(long,{outputLimit:10000});
  const workers=Array.from({length:3},()=>new Worker(new URL(import.meta.url)));
  for(const code of await Promise.all(workers.map(w=>once(w,'exit'))))assert.deepEqual(code,[0]);
  console.log('Host options, edited models, large output retries and three workers passed');
}else{
  for(let i=0;i<100;i++)compare(source+' --> C'+i);
}
