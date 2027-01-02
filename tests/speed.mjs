// Build the default entry and npm run build:speed first. Both deliver a
// self-contained ES module. For the fully linked variant, run
// npm run build:web:small and then node tests/speed.mjs --small.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import * as standard from '@ade_oshineye/siren';
const profile=process.argv.includes('--small')?'small':'speed';
const variant=await import('../dist/'+profile+'/index.js');
import {readFixtures} from './differential.mjs';
import {documents} from './edits.mjs';
import {now} from './runner.mjs';

function outcome(api,source,options){
  try{return api.render(source,options)}
  catch(e){
    if(!(e instanceof api.PeleError)) throw e;
    const {code,type,mermaidType,line,column,snippet,message}=e;
    return {code,type,mermaidType,line,column,snippet,message};
  }
}

assert.deepEqual(Object.keys(variant),Object.keys(standard));
assert.notEqual(standard.render,variant.render);
const docs=documents();
for(const group of [docs,...['trident','drawing','mermaid13','upstream'].map(readFixtures)]){
  for(const {id,source} of group){
    assert.deepEqual(outcome(variant,source,{now}),outcome(standard,source,{now}),id);
  }
  console.log(group.length,profile,'variant comparisons passed');
}
for(const {source,id} of docs){
  const options={now,fontSize:18,padding:16,maxWidth:190,measurer:{width:(label,size)=>label.length*size*.55}};
  assert.deepEqual(outcome(variant,source,options),outcome(standard,source,options),id);
}
for(const file of ['dist/index.js','dist/'+profile+'/index.js']){
  const bytes=readFileSync(file);
  console.log(file,{bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length});
}
