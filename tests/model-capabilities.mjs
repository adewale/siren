// Regenerate after reviewing a provider change with
//   node tools/model-binding.mjs --write-capabilities
// Ordinary invocation verifies the checked-in artifact, independent of any
// hand-maintained list of supported families.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempDisposableSync,readFileSync,writeFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {verifyCapabilities,verifyDeclarationFiles} from '../tools/model-capabilities.mjs'
import * as fc from 'fast-check'
import * as pele from 'pele'
import * as siren from '@ade_oshineye/siren'
import {documents} from './edits.mjs'

const families=verifyCapabilities({write:process.argv[2]==='--write'})
// Check the names readers copy from the feature guide. New families
// should have both a usable header and a description of who needs them.
const guide=readFileSync('docs/FEATURES.md','utf8').split('## Choose a diagram')[1].split('## Installed CLI')[0]
const listed=Array.from(guide.matchAll(/^\| `(\w+)` \| `([^\x60]+)` \| ([^|]+) \| ([^|]+) \|$/gm))
assert.deepEqual(listed.map(m=>m[1]).sort(),families.map(f=>f.type).sort())
for(const [,type,header,audience,purpose] of listed){
  assert.equal(siren.detectType(header+'\n'),type,header)
  assert.ok(audience.trim() && purpose.trim(),type)
}
// An old but valid descriptor must fail the quick build without being rewritten.
const temp=mkdtempDisposableSync(join(tmpdir(),'siren-capabilities-'))
try {
  const path=join(temp.path,'stale.json')
  const stale=JSON.parse(readFileSync('docs/data/model-capabilities.json','utf8'))
  stale.families.pop()
  const before=JSON.stringify(stale,null,2)+'\n'
  writeFileSync(path,before)
  assert.throws(()=>verifyCapabilities({path}),/Stale CLI capabilities/)
  assert.equal(readFileSync(path,'utf8'),before)
  const root=join(temp.path,'declarations')
  mkdirSync(join(root,'nested'),{recursive:true})
  const expected=new Set([join('nested','model.d.ts')])
  assert.throws(()=>verifyDeclarationFiles(expected,root),/missing model declarations/)
  writeFileSync(join(root,'nested','model.d.ts'),'export {}')
  verifyDeclarationFiles(expected,root)
  const staleType=join(root,'nested','old.d.ts')
  writeFileSync(staleType,'export {}')
  assert.throws(()=>verifyDeclarationFiles(expected,root),/Stale or missing model declarations/)
  assert.equal(readFileSync(staleType,'utf8'),'export {}')
} finally {temp.remove()}
const source=readFileSync('js/model-source.mjs','utf8')
const samples=new Map(documents().map(({source})=>[siren.detectType(source),source]))
assert.deepEqual(families.map(x=>x.type),[...samples.keys()].sort())
function rejected(model){
  assert.throws(()=>siren.render(model),e=>e instanceof siren.SirenError && e.code==='semantic' && /Unsupported .* model edit/.test(e.message))
}
for(const {type} of families){
  const m=siren.parse(samples.get(type))
  const original=m.type
  m.type='unknown'
  rejected(m)
  m.type=original
  const options={now:1768478400000}
  assert.deepEqual(siren.render(m,options),siren.render(samples.get(type),options))
}

const flow='flowchart LR\nA & B -->|step| C & D'
for(const change of [
  m=>m.edges.reverse(),
  m=>m.edges.push({...m.edges[0]}),
  m=>m.edges.splice(1,1),
  m=>m.edges[0].end='D',
  m=>m.edges[0].id='other',
  m=>m.edges[0].labelType='mystery',
  m=>m.nodes.delete('A'),
  m=>m.nodes.get('A').shape='circle',
  m=>m.direction='unknown',
]){
  const model=siren.parse(flow)
  change(model)
  rejected(model)
}
const seq=siren.parse('sequenceDiagram\nA->>B: Old')
seq.messages[0].message='New'
rejected(seq)

// Graph labels are tied to the original expansion, even when two distinct
// pairs generate the same ID. Neither field edits nor their restoration
// should rewrite matching directives, metadata or comments in the source.
const samplesGraph=[
  flow,
  'flowchart LR\nA_B --> C\nA --> B_C',
  'flowchart LR\nA & B e1@--> C & D',
  '---\r\nconfig:\r\n  flowchart:\r\n    rankSpacing: 63\r\n  futureSetting: 42\r\n---\r\n%% flowchart LR\r\nflowchart LR\r\nA-->B-->C',
]
await fc.assert(fc.property(fc.constantFrom(...samplesGraph),fc.nat(20),fc.constantFrom('A #124; B','A < B','x & y','"text"','step'),(source,i,text)=>{
  const a=siren.parse(source),b=pele.parse(source)
  const index=i%a.edges.length
  const initial=a.edges[index].text
  for(const [label,direction] of [[text,'BT'],['step '+i,'RL'],[initial,'LR']]){
    for(const m of [a,b]){m.edges[index].text=label;m.direction=direction}
    assert.deepEqual(siren.render(a),pele.render(b))
  }
  a.edges.reverse()
  rejected(a)
  a.edges.reverse()
  assert.deepEqual(siren.render(a),pele.render(b))
}),{seed:724041,numRuns:42})
console.log(families.length,'authoritative model descriptors, structural edit diagnostics and stable edge identity')

// Count actual validation transitions inside the shipped registry source.
// A failed draw cannot publish a validation; an outer draw cannot undo a
// nested provider replacement; a cached record never contains a public model.
const registry=readFileSync('js/registry.mjs','utf8')
const makeRegistry=runInNewContext(source+'\n'+registry+'\ncreateRegistry')
// A bare participant uses the structural proof. A loop requires a full
// provider. Count preparation on both so a cache bug cannot hide behind
// the absence of a public model.
for(const [text,expectedParses] of [
  ['sequenceDiagram\nparticipant A',0],
  ['sequenceDiagram\nparticipant A\nloop Retry\nA->>A: Ping\nend',2]
]){
  let parses=0,preparations=0
  const provider={type:'sequence',parse(){parses++;return {}}}
  const syntax={
    all:[provider],
    preprocess(text){preparations++;return {text,withComments:text,config:{}}},
    detectDiagram:()=>({type:'sequence',mermaidType:'sequence'}),
    encodeEntities:s=>s,locatingIn:(_source,parse)=>parse(),
  }
  const failure=new Error('interrupted draw')
  let stage='failure'
  const replacement={type:'sequence',parse(){return {}},render(){return {svg:'replacement',links:[]}}}
  const api=makeRegistry({render(){
    if(stage==='failure')throw failure
    if(stage==='replace')api.register(replacement)
    return {svg:'original'}
  }},syntax)
  assert.throws(()=>api.render(text),e=>e===failure)
  stage='success'
  api.render(text)
  api.render(text)
  assert.equal(preparations,2)
  assert.equal(parses,expectedParses)
  assert.notEqual(api.parse(text),api.parse(text))
  assert.equal(parses,expectedParses+2)
  stage='replace'
  assert.equal(api.render(text+'\n').svg,'original')
  assert.equal(api.render(text+'\n').svg,'replacement')
}
console.log('Interrupted and nested draws cannot publish a stale provider validation')
