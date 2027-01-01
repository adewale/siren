// Byte equality would preserve the four upstream geometry defects. Check
// the measured coordinates and the integrity of the positive controls.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hash} from './contract.mjs'

function bands({origin:[low,high],intervals,total}){
  assert.equal(intervals.length,3)
  let end=low
  for(const [a,b] of intervals){
    assert.ok(a>=end-1e-6 && b<=high+1e-6,'overlapping or uncontained ribbon')
    assert.ok(b-a>=1-1e-6,'missing minimum-width ribbon')
    end=b
  }
  assert.ok(Math.abs(total-(high-low))<1e-6,'unexpected source capacity')
}

export function checkAgentic(review){
  const {geometry:g,modelsAndPaint:m,font}=review
  const historical=JSON.parse(readFileSync('docs/data/agentic-review.json'))
  assert.equal(review.reference,JSON.parse(readFileSync('upstream.lock')).commit)
  assert.equal(review.corpus,historical.corpus,'review the pinned inputs')
  assert.equal(review.clock,historical.clock)
  assert.equal(g.referenceInputs,5790)
  assert.equal(g.literalMatches,9)
  assert.equal(g.pele.affected.length,5,'pinned bolt witnesses changed')
  assert.equal(g.pele.terminals,18)
  assert.equal(g.pele.markers.covered,true)
  assert.equal(g.pele.label.inside,true)
  assert.throws(()=>bands(g.pele.bands),assert.AssertionError)

  const {controls,affected,terminals,markers,label}=g.siren
  assert.deepEqual(controls.map(x=>x.id),['TB','BT','LR','RL'])
  for(const {id,distances} of controls){
    assert.equal(distances.length,2)
    for(const distance of distances)assert.ok(Number.isFinite(distance) && Math.abs(distance)<=0.02,id+' bolt boundary')
  }
  assert.deepEqual(affected,[])
  assert.equal(terminals,0)
  assert.equal(markers.covered,false,'circle centre is hidden by the arrowhead')
  assert.equal(label.inside,false,'fan-out intersects the loop caption')
  bands(g.siren.bands)

  assert.deepEqual(m.differences,[])
  assert.deepEqual(m.actual,m.expected)
  assert.equal(Object.keys(m.actual).length,21)
  for(const kind of ['pie','info'])assert.equal(m.actual[kind+' description'].text,'{state}')
  for(const value of [1e-7,1e-6,1e16,1e21])assert.equal(m.actual['value '+value].text,'A ['+value+']')
  assert.equal(m.actual['#0008'],m.actual['#000'])
  assert.notEqual(m.actual['#0000007f'],m.actual['#00000080'])

  assert.ok(font,'checked release requires --browser')
  assert.equal(font.before.faces,font.after.faces)
  assert.equal(font.before.status,'loaded')
  assert.equal(font.after.status,'loaded')
  assert.notEqual(font.before.canvas,font.after.canvas)
  assert.notEqual(font.before.diagram,font.after.diagram)
  assert.equal(font.after.diagram,font.cleared.diagram)
  assert.equal(font.stale,false)
}

if(import.meta.main){
  const file=process.argv[2]??'docs/data/agentic-release.json'
  const review=JSON.parse(readFileSync(file))
  if(process.argv[3])assert.equal(review.moduleHash,hash(readFileSync(process.argv[3])))
  checkAgentic(review)
  // Independent single-fault controls. Preserve counters and summary
  // fields to ensure that regressions in the measurements are visible.
  for(const change of [
    r=>r.geometry.siren.controls[0].distances[0]+=1,
    r=>r.geometry.siren.markers.covered=true,
    r=>r.geometry.siren.label.inside=true,
    r=>r.geometry.siren.bands.intervals[1][0]-=0.1,
    r=>r.modelsAndPaint.actual['value 1e-7'].text='wrong',
    r=>r.font.after.diagram=r.font.before.diagram,
  ]){
    const bad=structuredClone(review)
    change(bad)
    assert.throws(()=>checkAgentic(bad),assert.AssertionError)
  }
  console.log('Agentic geometry, model, paint and font controls passed. Six single-fault reports rejected.')
}
