// A single synchronous ES module works in browsers, Node and bundlers.
// The raw WASM remains available for hosts that can stream WebAssembly.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {transform} from 'esbuild';
import {unpack} from '../js/unpack.mjs';
import assert from 'node:assert/strict';
const bytes=readFileSync('dist/siren-web.wasm');
const module=new WebAssembly.Module(bytes);
assert.deepEqual(WebAssembly.Module.imports(module).sort((a,b)=>a.name.localeCompare(b.name)),
  ['siren_inline','siren_text_width'].map(name=>({module:'env',name,kind:'function'})));
const js=['siren','browser','dom','model-source','registry'].map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n');
const compressed=deflateRawSync(bytes,{level:9});
assert.ok(bytes.equals(unpack(compressed,bytes.length)),'Embedded bytes changed');
const decoder=readFileSync('js/unpack.mjs','utf8').replace('export function unpack','function unpack');
const syntax=readFileSync('dist/model-syntax.js','utf8');
// Keep public class names, error types and the model grammar stable.
// Only compact the adapter and decoder. Never parse the binary as JS.
const {code:binding}=await transform(js+'\n'+decoder,{
  target:'es2022',charset:'utf8',minifySyntax:true,minifyWhitespace:true,legalComments:'inline'
});
writeFileSync('dist/index.js',binding+syntax+`
function initializeSiren() {
  const data = "${compressed.toString('base64')}";
  let packed;
  if (Uint8Array.fromBase64) packed = Uint8Array.fromBase64(data);
  else {
    // Avoid allocating an intermediate array of individual JS characters.
    const raw = atob(data);
    packed = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) packed[i]=raw.charCodeAt(i);
  }
  // Use the synchronous host decoder when Node supplies one. Browsers,
  // workers and other runtimes use the same checked-in DEFLATE fallback.
  const inflate=globalThis.process?.getBuiltinModule?.('node:zlib')?.inflateRawSync;
  const bytes=inflate?inflate(packed,{maxOutputLength:${bytes.length}}):unpack(packed,${bytes.length});
  return createSiren(new WebAssembly.Module(bytes));
}
// Parser-only clients pay no WebAssembly compilation or linear memory cost.
let engine;
const lazyNative = {
  render(source,options,edits) {
    engine ??= initializeSiren();
    return engine.render(source,options,edits);
  }
};
export const {parse,register,registered,render,detectType,supports}=createRegistry(lazyNative,modelSyntax);
`);
