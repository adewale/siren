// Identify the main contributor to the synchronous bundle. Individual
// section sizes do not add up to the compressed size of the whole module.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {constants,gzipSync,zstdCompressSync} from 'node:zlib';
import {join} from 'node:path';
import {hash} from '../tests/contract.mjs';

const pack=bytes=>zstdCompressSync(bytes,{params:{[constants.ZSTD_c_compressionLevel]:19}});
function measure(bytes){
  return {bytes:bytes.length,sha256:hash(bytes),gzip9:gzipSync(bytes,{level:9}).length};
}
function inspect(folder){
  const wasm=readFileSync(join(folder,'siren-web.wasm'));
  const js=readFileSync(join(folder,'index.js'));
  const frame=pack(wasm),literal=Buffer.from(frame.toString('base64'));
  assert.ok(WebAssembly.validate(wasm));
  assert.ok(js.includes(literal));
  const sections={};
  let offset=8;
  while(offset<wasm.length){
    const id=wasm[offset++];
    let length=0,shift=0,byte;
    do {
      byte=wasm[offset++];
      length+=(byte&127)*2**shift;
      shift+=7;
    }while(byte&128);
    if(id===10||id===11){
      const payload=wasm.subarray(offset,offset+length);
      sections[id===10?'code':'data']={...measure(payload),zstd19:pack(payload).length};
    }
    offset+=length;
  }
  assert.equal(offset,wasm.length);
  assert.ok(sections.code && sections.data);
  return {embedded:measure(js),external:measure(readFileSync(join(folder,'node.js'))),
    wasm:measure(wasm),sections,frame:measure(frame),base64:measure(literal)};
}
assert.ok(process.argv[2],'Supply the previous dist directory');
console.log(JSON.stringify({current:inspect('dist'),previous:inspect(process.argv[2])},null,2));
