// A single synchronous ES module works in browsers, Node and bundlers.
// The raw WASM remains available for hosts that can stream WebAssembly.
import {readFileSync,writeFileSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {unpack} from '../js/unpack.mjs';
import assert from 'node:assert/strict';
const bytes=readFileSync('dist/siren-web.wasm');
const module=new WebAssembly.Module(bytes);
if(WebAssembly.Module.imports(module).length) throw Error('Unexpected external imports');
const js=['siren','browser','dom'].map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n');
const compressed=deflateRawSync(bytes,{level:9});
assert.ok(bytes.equals(unpack(compressed,bytes.length)),'Embedded bytes changed');
const decoder=readFileSync('js/unpack.mjs','utf8').replace('export function unpack','function unpack');
writeFileSync('dist/index.js',js+decoder+`
function initializeSiren() {
  const data = "${compressed.toString('base64')}";
  const packed = Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) :
    Uint8Array.from(atob(data), c=>c.charCodeAt(0));
  return createSiren(new WebAssembly.Module(unpack(packed,${bytes.length})));
}
export const {render,detectType,supports}=initializeSiren();
`);
