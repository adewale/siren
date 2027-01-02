// Build the payload in isolation so neither the Node-only entry nor the
// streaming browser entry ships an unused decompressor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {constants,deflateRawSync,gzipSync,zstdCompressSync,zstdDecompressSync} from 'node:zlib';
import {transform} from 'esbuild';
import {unpack} from '../js/unpack.mjs';

function base64(data) {
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data);
  const Buffer=globalThis.process?.getBuiltinModule?.('node:buffer')?.Buffer;
  if(Buffer)return Buffer.from(data,'base64');
  const raw=atob(data),packed=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)packed[i]=raw.charCodeAt(i);
  return packed;
}

// Synchronous equivalent of the pinned zstddec wrapper, restricted to a
// single trusted, build-generated frame. The instance is never retained.
// Allocate before obtaining any view since malloc may grow linear memory.
export function unzstd(packed,length,size,decoder) {
  const module=new WebAssembly.Module(decoder);
  const {exports:api}=new WebAssembly.Instance(module,{env:{emscripten_notify_memory_growth(){}}});
  const source=api.malloc(length),dest=api.malloc(size);
  if(!source || !dest)throw RangeError('Cannot allocate module decoder');
  const input=new Uint8Array(api.memory.buffer,source,length);
  // The trusted frame length is available at build time. Decode directly
  // into the decoder's memory when supported, avoiding a second full buffer.
  if(input.setFromBase64){
    const {read,written}=input.setFromBase64(packed);
    if(written!==length || read!==packed.length)throw Error('Invalid embedded frame');
  }else input.set(base64(packed));
  if(api.ZSTD_decompress(dest,size,source,length)!==size)throw Error('Invalid embedded module');
  return new Uint8Array(api.memory.buffer,dest,size);
}

// Pin the package in the lockfile. Fail the build on any upstream format
// change. The async decoder itself cannot be used by synchronous render().
const source=new URL(import.meta.resolve('zstddec'));
const match=readFileSync(source,'utf8').match(/^const wasm = "([A-Za-z0-9+/=]+)";$/m);
assert.ok(match,'Review the zstddec WebAssembly export');
export const decoder=base64(match[1]);
const license=readFileSync(new URL('../LICENSE.zstddec',import.meta.url),'utf8');
assert.equal(license,readFileSync(new URL('../LICENSE',source),'utf8'));

export async function payload(bytes) {
  const deflated=deflateRawSync(bytes,{level:9});
  assert.ok(bytes.equals(unpack(deflated,bytes.length)));
  const compressed=zstdCompressSync(bytes,{params:{[constants.ZSTD_c_compressionLevel]:19}});
  assert.ok(bytes.equals(zstdDecompressSync(compressed)));
  assert.ok(bytes.equals(unzstd(compressed.toString('base64'),compressed.length,bytes.length,decoder)));
  // Keep the smaller *total* transfer. The fixed decoder overhead can
  // outweigh the improved compression for a small selection of families.
  const useZstd=gzipSync(deflated).length>gzipSync(compressed).length+gzipSync(decoder).length+2000;
  // The browser-only decoder is a small WASM program. Compress its own
  // bytes with the existing raw DEFLATE fallback. Node skips it entirely.
  const packedDecoder=deflateRawSync(decoder,{level:9});
  assert.ok(packedDecoder.length<decoder.length);
  assert.ok(Buffer.from(decoder).equals(unpack(packedDecoder,decoder.length)));
  const [data,inflate,fallback]=useZstd ?
    [compressed,'zstdDecompressSync',`unzstd(packed,${compressed.length},${bytes.length},unpack(base64(sirenDecoder),${decoder.length}))`] :
    [deflated,'inflateRawSync',`unpack(base64(packed),${bytes.length})`];
  // Constants outside the lazy initializer avoid reparsing megabytes of
  // literal text on first draw. Unreferenced constants still tree-shake.
  // A single native output chunk holds the exact module plus one byte
  // of headroom so a completely full chunk never requests another one.
  const {code}=await transform(`
    const sirenFrame="${data.toString('base64')}";
    ${useZstd?'const sirenDecoder="'+packedDecoder.toString('base64')+'";':''}
    function initializeSiren(){
      ${base64}
      ${unpack}
      ${useZstd?unzstd:''}
      const packed=sirenFrame;
      const inflate=globalThis.process?.getBuiltinModule?.('node:zlib')?.${inflate};
      const bytes=inflate?inflate(base64(packed),{maxOutputLength:${bytes.length},chunkSize:${Math.max(64,bytes.length+1)}}):${fallback};
      return bindSiren(new WebAssembly.Module(bytes),undefined,sharedCache);
    }`,{target:'es2022',minifyIdentifiers:true,minifyWhitespace:true,minifySyntax:true});
  return (useZstd?'/*! zstddec and Zstandard\n'+license+'*/\n':'')+code;
}
