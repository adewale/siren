// Verify the unranked observer against the exact retained drawing pairs.
// Keep partial ink evidence even for drawings without a full owner match.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {hash} from '../tests/contract.mjs'

const args=process.argv.slice(2)
assert.equal(args.length,4,'Expected PELE_DRAW PELE_VISIBILITY SIREN_DRAW SIREN_VISIBILITY')
const drawing=JSON.parse(readFileSync('dist/drawing.json'))
const statuses=['observed','missing-content','topology-conflict','unassessed','observation-error','no-drawing']
const controls=[['intact','observed'],['obscured','missing-content'],['clipped','missing-content'],['reversed','topology-conflict']]
const common={}
const paired=new Map()
function load(engine,source,dir){
  const ref=drawing[engine]
  const raw=readFileSync(join(source,'results.json'))
  assert.equal(hash(raw),ref.drawingSha256)
  const draw=JSON.parse(raw)
  const bytes=readFileSync(join(dir,'visibility.json'))
  const result=JSON.parse(bytes)
  assert.equal(result.profile,'trident-visible-ink-v1')
  assert.equal(result.ranked,false)
  assert.equal(result.chromium,drawing.runtime.chromium)
  assert.deepEqual(result.corpus,draw.corpus)
  assert.deepEqual(result.selection,{projects:'all',case:null})
  assert.deepEqual(result.qualification,controls.map(([name,expected])=>({name,expected,observed:expected})))
  for(const key of ['profile','ranked','qualification','chromium','svgTimeoutMs','observerSources']){
    assert.ok(result[key]!==undefined)
    if(engine==='pele')common[key]=result[key]
    else assert.deepEqual(result[key],common[key],key)
  }
  const outputs=new Map(draw.outputs.map(row=>[row.caseId,row]))
  const labels=new Map(draw.rows.map(row=>[row.caseId,row.status]))
  const ids=new Set(draw.corpus.ids)
  const counts={}
  const checks={stroke:{},marker:{}}
  const exceptions=[],overlap=[],unclipped=[]
  for(const row of result.rows){
    const {caseId:id,status}=row
    assert.ok(ids.delete(id),'Duplicate or unknown visibility case '+id)
    assert.equal(row.project,ref.project)
    assert.equal(row.version,ref.version)
    assert.equal(row.producerStatus,labels.get(id))
    assert.equal(row.sourceSha256,outputs.get(id)?.sourceSha256)
    assert.equal(row.outputSha256,outputs.get(id)?.outputSha256)
    assert.equal(status==='no-drawing',!outputs.has(id))
    assert.ok(statuses.includes(status),status)
    counts[status]=(counts[status]??0)+1
    if(!paired.has(id))paired.set(id,{id})
    paired.get(id)[engine]=status
    if(!['observed','unassessed'].includes(status)){
      const missing=row.ink?.checks.filter(c=>c.status==='missing-content')
      exceptions.push({id,status,failed:row.failed,detail:row.detail,timeout:row.timeout,missing})
    }
    for(const check of row.ink?.checks??[]){
      assert.ok(['stroke','start','end'].includes(check.part))
      assert.ok(['visible','missing-content','unassessed'].includes(check.status))
      const parts=check.part==='stroke'?checks.stroke:checks.marker
      parts[check.status]=(parts[check.status]??0)+1
      if(check.overlaps?.length)overlap.push({id,...check})
      if(check.restoredByUnclipping>0)unclipped.push({id,...check})
    }
  }
  assert.equal(ids.size,0)
  assert.deepEqual(counts,result.counts)
  return {drawingSha256:ref.drawingSha256,visibilitySha256:hash(bytes),counts,checks,exceptions,overlap,unclipped}
}
const pele=load('pele',...args.slice(0,2)),siren=load('siren',...args.slice(2))
const differences=[...paired.values()].filter(r=>r.pele!==r.siren)
assert.equal(paired.size,drawing.cases)
const jointlyObserved=[...paired.values()].filter(r=>r.pele==='observed'&&r.siren==='observed').length
const data={...common,paired:paired.size,jointlyObserved,pele,siren,differences}
writeFileSync('dist/trident-visibility.json',JSON.stringify(data,null,2)+'\n')
console.table({pele:pele.counts,siren:siren.counts})
