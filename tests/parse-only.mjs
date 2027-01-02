// Bundle the public exports exactly as a parser-only application would.
// No implementation flag or test-only resolver should be required.
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import {build} from 'esbuild'
import * as api from '@ade_oshineye/siren'
const result=await build({
  stdin:{contents:"export {parse,registered,register,supports,detectType} from '@ade_oshineye/siren'",resolveDir:process.cwd()},
  write:false,bundle:true,treeShaking:true,minify:true,format:'esm',target:'es2022',platform:'browser',
})
import {gzipSync} from 'node:zlib'
const code=result.outputFiles[0].text
assert.ok(gzipSync(code,{level:9}).length<=125*1024,'Parser exceeds 125 KiB gzip')
assert.doesNotMatch(code,/WebAssembly\.Module|[A-Za-z0-9+/=]{10000,}/)
const parser=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
assert.ok(parser.supports('sequenceDiagram\nA->>B: Hi'))
assert.equal(parser.registered('pie'),true)
assert.throws(()=>parser.parse('pie\n"A": -1'),{code:'semantic'})
await fc.assert(fc.property(fc.integer({min:1,max:100}),n=>{
  const source='flowchart LR\nA & B -->|label '+n+'| C & D'
  assert.equal(parser.detectType(source),'flowchart')
  assert.deepEqual(parser.parse(source).edges,api.parse(source).edges)
  const pie='pie\n"item":'+n
  assert.deepEqual(parser.parse(pie).sections,api.parse(pie).sections)
}),{seed:210477,numRuns:32})
parser.register({type:'info',parse(){return {type:'info',custom:true}}})
assert.equal(parser.parse('info').custom,true)
assert.equal(api.parse('info').custom,undefined)
console.log('Parser-only bundle retains the public syntax and omits the binary renderer')
