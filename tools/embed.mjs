// A single synchronous ES module works in browsers, Node and bundlers.
// The raw WASM remains available for hosts that can stream WebAssembly.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {unpack} from '../js/unpack.mjs';
import assert from 'node:assert/strict';
const bytes=readFileSync('dist/siren-web.wasm');
const module=new WebAssembly.Module(bytes);
assert.deepEqual(WebAssembly.Module.imports(module),[{module:'env',name:'siren_text_width',kind:'function'}]);
const js=['siren','browser','dom','model-source','registry'].map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n');
const compressed=deflateRawSync(bytes,{level:9});
assert.ok(bytes.equals(unpack(compressed,bytes.length)),'Embedded bytes changed');
const decoder=readFileSync('js/unpack.mjs','utf8').replace('export function unpack','function unpack');
const syntax=readFileSync('dist/model-syntax.js','utf8');
writeFileSync('dist/index.js',js+decoder+syntax+`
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
  return createSiren(new WebAssembly.Module(unpack(packed,${bytes.length})));
}
// Parser-only clients pay no WebAssembly compilation or linear memory cost.
let engine;
const lazyNative = {
  render(source,options) {
    engine ??= initializeSiren();
    return engine.render(source,options);
  }
};
export const {parse,register,registered,render,detectType,supports}=createRegistry(lazyNative,modelSyntax);
`);
