// A single self-contained ES module works in browsers, Node and bundlers.
// The raw WASM remains available under dist/ for custom hosts.
import {readFileSync,writeFileSync} from 'node:fs';
const bytes = readFileSync('dist/siren-web.wasm');
const module = new WebAssembly.Module(bytes);
if (WebAssembly.Module.imports(module).length) throw Error('Unexpected external imports');
const js=['siren','browser','dom'].map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n');
writeFileSync('dist/index.js',js+`
const binary = atob("${bytes.toString('base64')}");
const bytes = new Uint8Array(binary.length);
for (let i=0; i<binary.length; i++) bytes[i]=binary.charCodeAt(i);
export const {render,detectType,supports} = createSiren(bytes);
`);
