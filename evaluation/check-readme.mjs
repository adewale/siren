// The README is generated offline from the saved runs. Check the data before
// formatting it so --write cannot conceal an inconsistent measurement.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync('docs/data/'+name+'.json'))
const replay=read('replay')
const {reference,now,suites,sizes}=read('performance/ports')
const extra=read('performance/extra-ports')
const {projects,failureDifferences}=read('performance/trident-ports')
const node=read('performance/node-ports')
const report=read('performance/resources-all')
const {engines,rounds}=report
const number=n=>n.toLocaleString('en-US')
const median=items=>{
  const a=items.toSorted((a,b)=>a-b)
  assert.ok(a.length&&a.every(t=>Number.isFinite(t)&&t>0))
  return (a[(a.length-1)>>1]+a[a.length>>1])/2
}
const sum=items=>items.reduce((a,b)=>a+b,0)
const hash=v=>assert.match(v,/^[a-f0-9]{64}$/)
for(const ref of [replay.reference,extra.reference,report.reference,node.lock.commit])assert.equal(reference,ref)
assert.equal(report.referenceRowsSha256,extra.referenceRowsSha256)
assert.equal(now,extra.now)
assert.equal(now,report.clockMs)
assert.equal(report.warmups,3)
assert.equal(report.batches,7)
assert.equal(rounds.length,8)
assert.equal(report.cases,new Set(report.ids).size)
assert.equal(report.cases,sum(Object.values(report.families)))
const original=read('performance/resources')
assert.deepEqual(report.ids,original.ids)
assert.deepEqual(report.families,original.families)
for(const key of ['node','linux','arch','cpu','clockMs','reference','referenceRowsSha256']){
  assert.equal(report[key],original[key],key)
}
assert.equal(sizes.Siren.sha256,replay.moduleHash)
assert.equal(projects['adewale/siren'].operand.sha256,replay.moduleHash)
assert.deepEqual(failureDifferences,{svg:[],png:[]})
assert.equal(node.modules.siren.digest,replay.moduleHash)
assert.equal(node.modules.ondine.library.digest,sizes.OndineSpeed.sha256)
assert.equal(node.cases,522)
const total=key=>sum(Object.values(suites).map(r=>r[key]))
assert.equal(total('total'),5790)
assert.equal(total('accepted'),5634)

const labels={
  Siren:['**Siren**','Node · WASM'],Pele:['Pele 1.13','Node · JS'],
  Addon:['**Siren**','Node-API'],Ondine:['Ondine','Node · fast WASM'],
  Bezel:['Bezel','Node · Trident adapter'],MoonBit:['pele.mbt','Node · WASM'],
  Nimaki:['Nimaki','Node · JS'],
  Blood:['**Siren**','Native Blood'],
  Go:['pele-go (Broderick-Westrope)','Go'],elvis:['pele-go (elvis972602)','Go'],
  imuxin:['pele-go (imuxin)','Go'],limu:['Limu','Go'],Dart:['pele_dart','Dart AOT'],
  zig:['pele-zig','Zig'],fermaid:['Fermaid','Rust'],limurs:['limu-rs','Rust'],
  PelagoRaw:['Pelago (themeable)','Rust'],Pelers:['Pelers','Rust'],
  Rust:['pele-rs (autistic-computer)','Rust'],Hexuria:['pele-rs (Hexuria)','Rust'],
  nexmoe:['pele-rs (nexmoe)','Rust'],vijay:['pele-rs (vijayksingh)','Rust'],
  typst:['pele_typst (core)','Rust'],rune:['Rune (core)','Rust'],
  zebra:['Zebra Mermaid','Rust'],
  tnorbye:['pele (tnorbye)','Kotlin/JVM'],reaziii:['pele_kotlin (Reaziii)','Kotlin/JVM']
}
const keys=Object.keys(labels)
assert.deepEqual(Object.keys(engines).sort(),keys.toSorted())
for(const [i,r] of rounds.entries()){
  hash(r.inputSha256)
  assert.deepEqual(r.order.toSorted(),keys.toSorted())
  assert.deepEqual(Object.keys(r.samples),r.order)
  if(i%2)assert.deepEqual(r.order,rounds[i-1].order.toReversed())
  assert.equal(r.inputSha256,original.rounds[i].inputSha256)
}
for(const [key,e] of Object.entries(engines)){
  for(const field of ['bytes','gzip9'])assert.equal(e[field],sum(e.files.map(f=>f[field])),key)
  e.files.forEach(f=>hash(f.sha256))
  if(original.engines[key]){
    for(const field of ['files','outputHashes','svgBytes','runtime']){
      assert.deepEqual(e[field],original.engines[key][field],key+' '+field)
    }
  }
  hash(e.outputHashes)
  assert.ok(e.svgBytes>0)
  const samples=rounds.map(r=>r.samples[key])
  assert.ok(samples.every(s=>s.timesMs.length===report.batches&&s.peakKiB>0))
  const medians=samples.map(s=>median(s.timesMs))
  assert.equal(e.medianMs,median(medians),key)
  assert.deepEqual(e.rangeMs,[Math.min(...medians),Math.max(...medians)])
  assert.equal(e.peakKiB,median(samples.map(s=>s.peakKiB)),key)
}
for(const key of ['Addon','Blood'])assert.equal(engines[key].outputHashes,engines.Siren.outputHashes)
assert.equal(engines.Siren.files[0].sha256,replay.moduleHash)
assert.equal(engines.Pele.files[0].sha256,sizes.Pele.sha256)
assert.equal(engines.Ondine.files.at(-1).sha256,sizes.OndineSpeed.sha256)

function counts(key){
  if(key==='Pele')return [5634,0,5634]
  // Addon and native agree with standard Siren on these four suites.
  if(key==='Addon'||key==='Blood')key='Siren'
  const e=engines[key]
  if(e.suites)hash(e.rowsSha256)
  const rows=Object.entries(suites).map(([suite,data])=>{
    const r=data.ports[key]??extra.results[key]?.suites[suite]??e.suites[suite]
    if(r.total!==undefined)assert.equal(r.total,data.total)
    if(r.accepted!==undefined)assert.equal(r.accepted,data.accepted)
    const faults=Array.isArray(r.faults)?r.faults.length:(r.faults??0)
    assert.equal(r.drawn+(r.bothRejected??0)+(r.onlyPele??0)+faults,data.total,key+' '+suite)
    assert.ok(r.exactSvg<=r.drawn-r.onlyCandidate&&r.drawn-r.onlyCandidate<=data.accepted)
    if(key==='Siren'){
      const native=replay.suites['native-'+(suite==='documents'?'documentation':suite)]
      assert.deepEqual([native.siren,native.exact,native.rejectedByBoth],[r.drawn,r.exactSvg,r.bothRejected])
    }
    return r
  })
  const aggregate=field=>{
    const value=sum(rows.map(r=>r[field]??0))
    if(e.suites)assert.equal(value,e.total[field],key+' '+field)
    return value
  }
  if(e.suites){
    assert.equal(aggregate('faults'),Object.keys(e.faults).length)
    aggregate('onlyPele')
    aggregate('total')
    aggregate('accepted')
  }
  const drawn=aggregate('drawn')
  const disagreement=5790-(drawn-aggregate('onlyCandidate')+aggregate('bothRejected'))
  assert.ok(disagreement>=0)
  return [drawn,disagreement,aggregate('exactSvg')]
}

const ratio=(a,b)=>Math.round(100*(1-a/b))+'%'
const {Siren,Pele}=engines
const resources=[
  '**Standard Siren took '+ratio(Siren.medianMs,Pele.medianMs)+' less time and used '+ratio(Siren.peakKiB,Pele.peakKiB)+' less peak memory than Pele** on this batch. Its gzip bundle was '+(Siren.gzip9/Pele.gzip9).toFixed(1)+'× as large.',
  '',
  '| Renderer | Build | ms | RSS MiB | Raw / gzip KiB | Drawn | Disagree | Exact SVG |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...keys.map(key=>{
    const e=engines[key]
    const sizes=[e.bytes,e.gzip9].map(v=>number(Math.round(v/1024))).join(' / ')
    return '| '+[...labels[key],e.medianMs.toFixed(2),(e.peakKiB/1024).toFixed(1),sizes,...counts(key).map(number)].join(' | ')+' |'
  })
]
const browser=[
  '| Renderer | Label checks passed / 127 | SVG / batch | PNG / batch |',
  '| --- | ---: | ---: | ---: |',
  ...Object.entries({'**Siren**':'adewale/siren','Pele 1.13':'obsidianmd/pele',Ondine:'wevm/ondine',Bezel:'crabtalk/bezel'}).map(([label,id])=>{
    const {labels,svg,png}=projects[id]
    for(const test of [svg,png]){
      assert.equal(test.completed,1306)
      assert.deepEqual(test.completedByRun,[1306,1306,1306])
      assert.equal(test.times.length,3)
      assert.equal(test.medianMs,median(test.times))
    }
    assert.equal(labels.correct+sum(Object.values(labels).filter(Array.isArray).map(ids=>ids.length)),127)
    return '| '+[label,labels.correct,svg.medianMs.toFixed(0)+' ms',(png.medianMs/1000).toFixed(2)+' s'].join(' | ')+' |'
  })
]
const wide=read('performance/resources-wide')
assert.equal(wide.cases,521)
assert.equal(Object.keys(wide.families).length,33)
assert.equal(wide.rounds.length,13)
assert.equal(wide.reference,reference)
assert.equal(wide.clockMs,now)
assert.equal(wide.batches,7)
assert.equal(wide.warmups,3)
const wideTable=[
  '| Renderer | Build | Pass 1 | Pass 7 | Batch | Peak RSS MiB |',
  '| --- | --- | ---: | ---: | ---: | ---: |',
  ...keys.filter(k=>wide.engines[k]).map(key=>{
    const e=wide.engines[key]
    assert.deepEqual(e.files,engines[key].files)
    const timings=wide.rounds.map(r=>r.samples[key])
    assert.equal(e.medianMs,median(timings.map(t=>median(t.timesMs))))
    assert.equal(e.peakKiB,median(timings.map(t=>t.peakKiB)))
    const perPass=i=>median(timings.map(t=>t.timesMs[i]))
    const values=[perPass(0),perPass(6),e.medianMs,e.peakKiB/1024]
    return '| '+[...labels[key],...values.map(v=>v.toFixed(1))].join(' | ')+' |'
  })
]
assert.equal(wideTable.length,15)
const old=readFileSync('README.md','utf8')
let text=old
for(const [tag,lines] of Object.entries({resources,browser})){
  const start='<!-- '+tag+' -->',end='<!-- /'+tag+' -->'
  assert.equal(text.split(start).length,2)
  assert.equal(text.split(end).length,2)
  assert.ok(text.indexOf(start)<text.indexOf(end))
  text=text.slice(0,text.indexOf(start))+[start,...lines,end].join('\n')+text.slice(text.indexOf(end)+end.length)
}
assert.ok(text.includes(node.coldMs.pele.toFixed(1)+' vs '+node.coldMs.siren.toFixed(1)+' ms'))
assert.ok(text.includes((keys.length-2)+' renderers'))
assert.ok(text.includes(report.cases+' diagrams across '+Object.keys(report.families).length+' families'))
for(const [key,label] of [['native','took'],['ondine','Ondine'],['siren','standard Siren'],['pele','Pele']]){
  assert.ok(text.includes(label+' '+node.medianMs[key].toFixed(1)+' ms'),key)
}
const path='docs/BENCHMARKS.md'
const source=readFileSync(path,'utf8')
const marker=/<!-- wide -->[\s\S]*?<!-- \/wide -->/g
assert.equal(source.match(marker)?.length,1)
const detail=source.replace(marker,['<!-- wide -->',...wideTable,'<!-- /wide -->'].join('\n'))
if(process.argv.includes('--write')){
  writeFileSync('README.md',text)
  writeFileSync(path,detail)
}else assert.ok(text===old&&source===detail,'Tables differ from reports. Review node evaluation/check-readme.mjs --write')
console.log('Verified',keys.length,'headless builds and four Trident rows against the pinned reports')
