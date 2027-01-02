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
const syntax=readFileSync(join(inputs,'model-syntax.js'),'utf8');
const compact={target:'es2022',charset:'ascii',minifySyntax:true,minifyWhitespace:true,legalComments:'inline'};
// Transform the shared helpers as a script. esbuild may shorten local
// names but keeps entry points, error classes and cross-file bindings
// intact. Re-export the original names after compaction.
const names=[];
const helpers=['siren','browser','dom','model-source']
  .map(name=>readFileSync('js/'+name+'.mjs','utf8')).join('\n')
  .replace(/^export ((?:async )?(?:class|function) (\w+))/gm,(_,decl,name)=>{
    names.push(name);
    return decl;
  });
assert.doesNotMatch(helpers,/^export\b/m,'Review public binding declarations');
const {code}=await transform(helpers,{...compact,minifyIdentifiers:true});
const dispatch=await transform(readFileSync('js/registry.mjs','utf8'),{...compact,minifyIdentifiers:true});
const binding=code+'export {'+names.join(',')+'};\n'+dispatch.code+'\nconst sharedCache=createCache();\nexport const {configureCache,clearCache,cacheStats}=sharedCache.api;\n';
// Parser-only clients pay no WebAssembly compilation or linear memory cost.
const lazy=`
let engine;
const drawing = {
  render(source,options,edits,repeatable,flow,retain,revision) {
    engine ??= initializeSiren();
    return engine.render(source,options,edits,repeatable,flow,retain,revision);
  }
};
`;
// Keep the optional renderer out of the registry initializer. Bundlers
// can then discard the embedded module for parser-only consumers.
const registry=`
const registry=createRegistry(undefined,modelSyntax,sharedCache);
export const {parse,register,registered,detectType,supports}=registry;
export function render(source,options=undefined) {
  return registry.render(source,options,drawing);
}
`;
if(!addon)writeFileSync('dist/index.js',binding+syntax+'\n'+await payload(bytes)+lazy+registry);
// Start the external fetch before initializing the grammar. Rendering
// remains synchronous once the module is ready.
if(!subset && !addon)writeFileSync('dist/browser.js',binding+`
const loading=loadBinding(fetch(new URL('./siren-web.wasm',import.meta.url)),sharedCache);
`+syntax+'\nconst drawing=await loading;\n'+registry);
// Node can load the already distributed binary directly, avoiding the
// base64 string, decompression and an intermediate copy on first render.
if(!subset && !addon)writeFileSync('dist/node.js',`import {readFileSync as readWasm} from 'node:fs';\n`+binding+syntax+`
function initializeSiren(){
  const bytes=readWasm(new URL('./siren-web.wasm',import.meta.url));
  return bindSiren(new WebAssembly.Module(bytes),undefined,sharedCache);
}
`+lazy+registry);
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
  return bindSiren(undefined,{draw,load},sharedCache);
}
`+lazy+registry);
}
