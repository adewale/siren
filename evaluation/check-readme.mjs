// Check the public table offline. Refuse mixed build hashes and catch
// accidental changes to a denominator or to an engine's displayed result.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync('docs/data/'+name+'.json'))
const replay=read('replay')
const {reference,now,suites,sizes}=read('performance/ports')
const extra=read('performance/extra-ports')
const {projects,failureDifferences}=read('performance/trident-ports')
assert.equal(reference,replay.reference)
assert.equal(reference,extra.reference)
assert.equal(now,extra.now)
assert.equal(sizes.Siren.sha256,replay.moduleHash)
assert.equal(projects['adewale/siren'].operand.sha256,replay.moduleHash)
assert.deepEqual(failureDifferences,{svg:[],png:[]})
const comparisons={
  Siren:['Siren','adewale/siren'],'Pele 1.13':['Pele','obsidianmd/pele'],
  Ondine:['Ondine','wevm/ondine'],Bezel:['Bezel','crabtalk/bezel'],
  'pele.mbt':['MoonBit'],Nimaki:['Nimaki'],'pele-go':['Go'],Pelers:['Pelers'],
  'pele-rs (Hexuria)':['Hexuria'],pele_dart:['Dart'],'Pelago, themeable':['PelagoRaw'],
  'pele-rs (autistic-computer)':['Rust']
}
const total=key=>Object.values(suites).reduce((n,r)=>n+r[key],0)
const rows=readFileSync('README.md','utf8').split('\n').filter(r=>r.startsWith('| ')&&r.split('|').length===8).slice(2)
assert.equal(rows.length,Object.keys(comparisons).length)
assert.equal(total('total'),5790)
assert.equal(total('accepted'),5634)
const checked=new Set()
for(const row of rows){
  const [label,...cells]=row.slice(1,-1).replaceAll('**','').split('|').map(s=>s.trim())
  assert.ok(Object.hasOwn(comparisons,label)&&!checked.has(label),label)
  checked.add(label)
  const [key,id]=comparisons[label]
  const aggregate=field=>{
    let value=0
    for(const [suite,data] of Object.entries(suites)){
      if(key==='Pele'){value+=data.accepted; continue}
      const record=data.ports[key]??extra.results[key].suites[suite]
      if(record.total!==undefined)assert.equal(record.total,data.total)
      value+=record[field]
    }
    return value.toLocaleString('en-US')
  }
  const expected=[aggregate('drawn'),aggregate('exactSvg')]
  if(id){
    const {labels,svg,png}=projects[id]
    assert.equal(svg.completed,1306)
    assert.equal(png.completed,1306)
    expected.push(String(labels.correct),svg.medianMs.toFixed(0)+' ms',(png.medianMs/1000).toFixed(2)+' s')
  }else expected.push('—','—','—')
  assert.deepEqual(cells,expected,label)
}
console.log('Verified',checked.size,'README rows against the pinned reports')

const node=read('performance/node-ports')
assert.equal(node.modules.siren.digest,replay.moduleHash)
assert.equal(node.modules.ondine.library.digest,sizes.OndineSpeed.sha256)
assert.equal(node.cases,522)
const text=readFileSync('README.md','utf8').replaceAll('**','')
for(const [key,label] of [['native','took'],['ondine','Ondine'],['siren','standard Siren'],['pele','Pele']]){
  assert.ok(text.includes(label+' '+node.medianMs[key].toFixed(1)+' ms'),key)
}
