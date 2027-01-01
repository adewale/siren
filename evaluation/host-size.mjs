// After npm run build:web and node tools/subset.mjs flowchart sequence pie.
// Only in-memory bundle and table trials. Never rewrite distributed files.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {hash} from '../tests/contract.mjs'
import {documents} from '../tests/edits.mjs'

const size=b=>({bytes:Buffer.byteLength(b),gzip:gzipSync(b,{level:9}).length})
const files={}
for(const file of ['index.js','node.js','browser.js','siren-web.wasm','subset/index.js','model-syntax.js']){
  const bytes=readFileSync('dist/'+file)
  const frames=file.endsWith('.js')?[...bytes.toString().matchAll(/"([a-zA-Z0-9+/=]{10000,})"/g)].map(m=>Buffer.from(m[1],'base64').length):[]
  files[file]={...size(bytes),sha:hash(bytes),frames}
}
const bundles={}
for(const [name,path] of [['render','./dist/index.js'],['parse','./dist/index.js'],['createSiren','./js/siren.mjs'],['subset','./dist/subset/index.js']]){
  const symbol=name==='subset'?'render':name
  const {outputFiles}=await build({
    stdin:{contents:'export {'+symbol+'} from '+JSON.stringify(path),resolveDir:process.cwd()},
    bundle:true,write:false,treeShaking:true,target:'es2022',format:'esm',platform:'browser',minify:true,
  })
  bundles[name]=size(outputFiles[0].contents)
}
// Compare one immutable table common to public and native entity parsing.
// The candidate stores base-36 code points. Include decoder changes and
// compare the enclosing compressed artifact, not just literal lengths.
const binding=readFileSync('dist/model-syntax.js','utf8')
const table=binding.match(/"((?:amp:38,lt:60,)[^"]+)"/)[1]
const entries=table.split(',')
const packed=entries.map(s=>s.replace(/:(\d+)$/,(_,n)=>':'+Number(n).toString(36))).join(',')
const decode=/String\.fromCodePoint\(Number\((\w+\.slice\(\w+\+1\))\)\)/
assert.ok(decode.test(binding))
const trial=binding.replace(table,packed).replace(decode,'String.fromCodePoint(parseInt($1,36))')
const old=runInNewContext(binding+'\nmodelSyntax')
const candidate=runInNewContext(trial+'\nmodelSyntax')
for(const item of entries){
  const entity='&'+item.split(':')[0]+';'
  assert.equal(candidate.decodeEntities(entity),old.decodeEntities(entity))
}
const all=readFileSync('dist/index.js','utf8')
assert.ok(all.includes(binding))
const entities={count:entries.length,before:size(binding),packed:size(trial),portable:size(all.replace(binding,()=>trial))}
// Exercise the staged path using each family of the documentation set.
// Never move a parsed model between independent provider registries.
const subset=await import('../dist/subset/index.js')
const full=await import('../dist/index.js')
const options={now:1768478400000}
const deferred={subset:0,additional:0}
for(const {source} of documents()){
  const expected=full.render(source,options)
  if(!subset.supports(source)){deferred.additional++;continue}
  deferred.subset++
  const model=subset.parse(source)
  assert.deepEqual(subset.render(model,options),expected)
  assert.throws(()=>full.render(model,options),TypeError)
}
assert.ok(deferred.subset>0 && deferred.additional>0)
console.log(JSON.stringify({files,bundles,entities,deferred},null,2))
