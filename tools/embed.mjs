// A single synchronous ES module works in browsers, Node and bundlers.
// The raw WASM remains available for hosts that can stream WebAssembly.
import {linkSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {payload} from './payload.mjs';
import {transform} from 'esbuild';
import assert from 'node:assert/strict';
const addon=process.argv.includes('--addon');
const inputs=addon?process.argv[process.argv.indexOf('--addon')+1]:'dist';
if(addon)assert.ok(inputs && !process.argv.includes('--subset'),'Use tools/addon.mjs to stage the full native binding');
const bytes=readFileSync(join(inputs,'siren-web.wasm'));
const module=new WebAssembly.Module(bytes);
const subset=process.argv.includes('--subset');
const imports=WebAssembly.Module.imports(module).sort((a,b)=>a.name.localeCompare(b.name));
const allowed=['siren_inline','siren_text_width'].map(name=>({module:'env',name,kind:'function'}));
assert.deepEqual(imports,subset?allowed.filter(e=>imports.some(i=>i.name===e.name)):allowed);
const js=['siren','browser','dom','model-source','registry'].map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n');
const syntax=readFileSync(join(inputs,'model-syntax.js'),'utf8');
// Keep public class names, error types and the model grammar stable.
// Only compact the adapter and decoder. Never parse the binary as JS.
const {code:binding}=await transform(js,{
  target:'es2022',charset:'utf8',minifySyntax:true,minifyWhitespace:true,legalComments:'inline'
});
const registry=`
// Parser-only clients pay no WebAssembly compilation or linear memory cost.
let engine;
const lazyNative = {
  render(source,options,edits,repeatable) {
    engine ??= initializeSiren();
    return engine.render(source,options,edits,repeatable);
  }
};
// Keep the optional renderer out of the registry initializer. Bundlers
// can then discard the embedded module for parser-only consumers.
const registry=createRegistry(undefined,modelSyntax);
export const {parse,register,registered,detectType,supports}=registry;
export function render(source,options=undefined) {
  return registry.render(source,options,lazyNative);
}
`;
if(!addon)writeFileSync('dist/index.js',binding+syntax+'\n'+await payload(bytes)+registry);
// Applications serving two assets can compile the WASM stream as it
// arrives. Keep the same grammar, providers, errors and synchronous draws.
if(!subset && !addon)writeFileSync('dist/browser.js',binding+syntax+`
const streamed=await loadSiren(fetch(new URL('./siren-web.wasm',import.meta.url)));
const registry=createRegistry(streamed,modelSyntax);
export const {parse,register,registered,detectType,supports}=registry;
export function render(source,options=undefined) {
  return registry.render(source,options);
}
`);
// Node can load the already distributed binary directly, avoiding the
// base64 string, decompression and an intermediate copy on first render.
if(!subset && !addon)writeFileSync('dist/node.js',`import {readFileSync as readWasm} from 'node:fs';\n`+binding+syntax+`
function initializeSiren(){
  const bytes=readWasm(new URL('./siren-web.wasm',import.meta.url));
  return createSiren(new WebAssembly.Module(bytes));
}
`+registry);
if(addon){
  // Publish complete inodes under content names without replacing any
  // existing loader target. Two identical builds can safely share a file.
  // Old wrappers may load either asset long after a newer build succeeds.
  function publish(file,ext,content){
    const digest=createHash('sha256').update(content).digest('hex');
    const name='siren-'+digest+'.'+ext;
    const target=join('dist',name);
    try{linkSync(join(inputs,file),target)}
    catch(error){
      if(error.code!=='EEXIST')throw error;
      assert.ok(readFileSync(target).equals(content),'Corrupt addon asset: '+target);
    }
    return './'+name;
  }
  const binary=publish('siren.node','node',readFileSync(join(inputs,'siren.node')));
  const fallback=publish('siren-web.wasm','wasm',bytes);
  writeFileSync(join(inputs,'native.js'),`
import {createRequire as nativeRequire} from 'node:module';
import {readFileSync as readWasm} from 'node:fs';
`+binding+syntax+`
function initializeSiren(){
  const draw=nativeRequire(import.meta.url)('${binary}');
  const load=()=>new WebAssembly.Module(readWasm(new URL('${fallback}',import.meta.url)));
  return bindSiren(undefined,{draw,load});
}
`+registry);
}
