// Counterfactual only. Force the unmodified public binding's simple
// source guard open for families without deferred validation. This
// uses a temporary module. Neither the built artifact
// nor the authoritative parse() path is replaced.
import {readFileSync,writeFileSync,mkdtempDisposableSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {hash} from '../tests/contract.mjs'
import {documents,replayEdit} from '../tests/edits.mjs'
import {readFixtures} from '../tests/differential.mjs'
import * as full from '@ade_oshineye/siren'

const text=readFileSync(new URL(import.meta.resolve('@ade_oshineye/siren')),'utf8')
const [gate,kind]=text.match(/function simplePublicSource\((\w+),\w+\)\{/)??[]
assert.ok(gate,'Review the generated source predicate')
assert.equal(text.split(gate).length,2)
const scratch=mkdtempDisposableSync('dist/.host-grammar-')
const cases=documents()
const probes=['pAr','Actor'].map(name=>({id:'reserved-sequence-'+name,source:'sequenceDiagram\na->>'+name+': Ping'}))
const batches={docs:cases,probes,...Object.fromEntries(['drawing','trident','mermaid13','upstream'].map(k=>[k,readFixtures(k)]))}
if(process.argv[2])batches.mutations=JSON.parse(readFileSync(process.argv[2])).rows.map(row=>replayEdit(cases,row))

function observe(api,source){
  try{return {document:api.render(source,{now:1768478400000})}}
  catch(e){
    if(!(e instanceof api.PeleError))throw e
    const {code,message,line,column,snippet,type,mermaidType}=e
    return {error:{code,message,line,column,snippet,type,mermaidType}}
  }
}
try{
  const module=join(scratch.path,'trial.mjs')
  writeFileSync(module,text.replace(gate,gate+'return !["sankey","gantt","c4","xychart","block"].includes('+kind+');'))
  const trial=await import(pathToFileURL(module))
  const byBatch={},examples={}
  for(const [name,rows] of Object.entries(batches)){
    const counts={total:rows.length,exact:0,rejection:0,acceptedInstead:0,rejectedInstead:0,changedDrawing:0,changedDiagnostic:0}
    for(const {id,source} of rows){
      const a=observe(full,source),b=observe(trial,source)
      if(isDeepStrictEqual(a,b)){counts[a.error?'rejection':'exact']++;continue}
      const key=a.error ? b.error?'changedDiagnostic':'acceptedInstead' : b.error?'rejectedInstead':'changedDrawing'
      counts[key]++
      examples[key]??={batch:name,id}
    }
    byBatch[name]=counts
  }
  console.log(JSON.stringify({module:hash(text),byBatch,examples},null,2))
}finally{scratch.remove()}
