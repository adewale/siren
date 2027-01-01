// Compare original and extended-budget structure observations. Never
// score a timeout as a failure to draw or substitute a replay in the ranks.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {hash} from '../tests/contract.mjs'

const [pele,siren,...selection]=process.argv.slice(2)
const load=dir=>{
  const bytes=readFileSync(join(dir,'results.json')),d=JSON.parse(bytes)
  assert.equal(d.state,'complete')
  return {sha256:hash(bytes),profile:d.profile,rows:d.rows}
}
const roots={pele,siren}
const base={pele:load(join(pele,'structure')),siren:load(join(siren,'structure'))}
const cases={}
const deadlines=new Set(Object.values(base).flatMap(d=>d.rows.filter(r=>r.timeouts?.length).map(r=>r.caseId)))
assert.equal(new Set(selection).size,selection.length)
for(const id of selection)assert.ok(deadlines.has(id),'No original deadline for '+id)
const unreplayed=[]
for(const id of deadlines){
  if(selection.length&&!selection.includes(id)){
    unreplayed.push(id)
    continue
  }
  assert.match(id,/^drawing:[0-9a-f]{16}$/)
  const data=cases[id]={}
  const get=r=>({topology:r.topology.status,layout:r.layout.status,timeouts:r.timeouts??[]})
  for(const name of Object.keys(roots)){
    const original=base[name].rows.find(r=>r.caseId===id)
    const replay=load(join(roots[name],'replay-'+id.split(':')[1]))
    assert.deepEqual(replay.profile,base[name].profile)
    assert.equal(replay.rows.length,1)
    const [row]=replay.rows
    for(const k of ['project','version','format','caseId','sourceSha256','outputSha256'])assert.equal(row[k],original[k])
    for(const k of ['sourceSha256','outputSha256']){
      assert.match(row[k],/^[0-9a-f]{64}$/)
      data[k]??=row[k]
      assert.equal(row[k],data[k])
    }
    data[name]={original:get(original),replay:get(row),replaySha256:replay.sha256}
  }
}
writeFileSync('dist/observer-replay.json',JSON.stringify({budgetMs:8000,replayBudgetMs:60000,
  pele:base.pele.sha256,siren:base.siren.sha256,cases,unreplayed},null,2)+'\n')
