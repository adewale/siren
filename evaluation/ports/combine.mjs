// Join the release and Rust probes only if all rows match the original
// four suites by ID, source hash, order and Pele observation.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const [portable,rust]=process.argv.slice(2)
assert.ok(portable&&rust,'Usage: node evaluation/ports/combine.mjs RELEASE_DIR RUST_DIR')
const read=file=>JSON.parse(readFileSync(file))
const sha=data=>createHash('sha256').update(data).digest('hex')
const digest=rows=>sha(JSON.stringify(rows)+'\n')
const {reference,now}=read('dist/ports/summary.json')
const suites=['documents','drawing','trident','mermaid13']
const refs=suites.map(s=>read('dist/ports/'+s+'-Siren.json').map(r=>r.slice(0,3)))
const referenceRowsSha256=digest(refs.flat())
assert.equal(referenceRowsSha256,'d094cae12ccc84301d3695a87df83bb98fe90656cf2d04c08c59d6bf135c6b63')
const results={}
for(const [name,key,file] of [
  ['Nimaki','Nimaki','nimaki.js'],['MoonBit','MoonBit','plugin.wasm'],
  ['Pelers','pelers'],['Hexuria','pele'],['PelagoRaw','pelagoraw'],['PelagoStatic','pelago']
]){
  const rows=file?suites.flatMap(s=>read(join(portable,s+'-'+key+'.json'))):read(join(rust,key+'.json'))
  const summary=file?read(join(portable,key+'.json')):read(join(rust,key+'-summary.json'))
  if(!file){
    assert.equal(summary.reference,reference)
    assert.equal(summary.now,now)
    assert.equal(summary.rowsSha256,digest(rows))
  }
  const stats={}, total={}
  let offset=0
  for(const [index,s] of suites.entries()){
    const record=stats[s]={total:0,drawn:0,exactSvg:0,onlyCandidate:0,onlyPele:0,bothRejected:0,sameErrorCode:0,faults:0}
    for(const ref of refs[index]){
      const row=rows[offset++]
      assert.deepEqual(row.slice(0,3),ref)
      const expected=ref[2], actual=row[3]
      const accepted=expected.length===64
      record.total++
      if(typeof actual!=='string'||actual==='panic'){record.faults++; continue}
      assert.match(actual,/^(?:[a-f0-9]{64}|syntax|semantic|unsupported-diagram|not-yet-ported|limit)$/)
      if(actual.length===64){
        record.drawn++
        if(!accepted)record.onlyCandidate++
        if(expected===actual)record.exactSvg++
      }else if(accepted)record.onlyPele++
      else{
        record.bothRejected++
        if(expected===actual)record.sameErrorCode++
      }
    }
    const reported=(file?summary:summary.suites)[s]
    for(const [k,v] of Object.entries(record)){
      assert.equal(v,file&&k==='faults'?reported[k].length:reported[k]??0,name+' '+s+' '+k)
      total[k]=(total[k]??0)+v
    }
  }
  assert.equal(offset,rows.length)
  const binarySha256=file?sha(readFileSync(join(portable,file))):summary.readerSha256
  results[name]={binarySha256,rowsSha256:digest(rows),suites:stats,total}
  console.log(name,total.drawn,total.exactSvg,total.sameErrorCode,total.faults)
}
writeFileSync('dist/extra-ports.json',JSON.stringify({reference,now,referenceRowsSha256,results},null,2)+'\n')
