// Keep Trident's original outcome alongside a separate, local review.
// Require identical evidence, source, control and scoring definition.
// Only the exact Siren archive in the supplied review can qualify.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {hash} from '../tests/contract.mjs'

const [original,local,moved]=process.argv.slice(2)
assert.ok(original&&local&&original!==local,'Supply the original run and its separately rescored copy')
const siren='adewale/siren',pele='obsidianmd/pele'
const load=(root,file)=>JSON.parse(readFileSync(join(root,file)))
const sha=(root,file)=>hash(readFileSync(join(root,file)))
const a=load(original,'results.json'), b=load(local,'results.json')
const replay=load('docs/data','replay.json')
assert.equal(a.benchmark,'Mermaid Fidelity')
assert.deepEqual(a.blocked,[])
assert.equal(a.selectedFiles,352)
assert.ok(a.referenceQualifiedCallbacks>0)
for(const key of ['controlIdentity','pin','scoring','scoredPopulation','environment','inventory','referenceQualifiedCallbacks','selectedFiles','blocked'])
  assert.deepEqual(a[key],b[key],key)
const select=(r,project)=>{
  const found=r.results.filter(row=>row.project===project)
  assert.equal(found.length,1)
  return found[0]
}
for(const name of ['mermaid-js/mermaid',pele])assert.deepEqual(select(a,name),select(b,name),name)
const evidence={}
for(const name of [pele,siren]){
  const dir=encodeURIComponent(name)
  evidence[name]={}
  for(const f of ['job.json','vitest.json','audit.jsonl','environments.jsonl']){
    const path=join(dir,f)
    assert.equal(sha(original,path),sha(local,path),path)
    evidence[name][f]=sha(original,path)
  }
}
const {artifact}=load(original,join(encodeURIComponent(siren),'job.json')).target.peer
assert.equal(artifact.revision,replay.revision)
assert.equal(artifact.candidate.sourceRevision,artifact.revision)
assert.equal(artifact.sha256,replay.moduleHash)
assert.equal(artifact.sha256,hash(readFileSync(artifact.module)))
assert.equal(artifact.candidate.sha256,hash(readFileSync(artifact.candidate.tarball)))
assert.equal(artifact.candidate.sha256,'9fd374d2157ce90f48d82f13068db92d47a024bef3db445d90a4c26124a0af15')
const raw=select(a,siren), reviewed=select(b,siren)
assert.equal(raw.revision,reviewed.revision)
assert.equal(raw.counts['trident-blocked'],a.referenceQualifiedCallbacks)
const reasons=new Set(raw.cases.filter(r=>r.status==='trident-blocked').map(r=>r.reason))
assert.equal(reasons.size,1)
const [reason]=reasons
assert.ok(reason.includes('view not reviewed')&&reason.includes(artifact.candidate.sha256)&&reason.includes(artifact.revision))
const operations=r=>r.cases.map(({file,name,calls,rejections})=>[file,name,calls,rejections])
assert.deepEqual(operations(raw),operations(reviewed))
const summarize=(root,row)=>({sha256:sha(root,'results.json'),counts:row.counts,scored:row.scored})
const report={
  controlIdentity:a.controlIdentity,revision:artifact.revision,moduleSha256:artifact.sha256,archiveSha256:artifact.candidate.sha256,
  modelTestSha256:sha('tests','models.mjs'),reviewSha256:sha('evaluation/ports','trident-model-review.patch'),evidence,
  original:{...summarize(original,raw),reason},localReview:summarize(local,reviewed)
}
if(moved){
  const other=load(moved,'results.json')
  assert.equal(other.controlIdentity,b.controlIdentity)
  assert.deepEqual(other.scoring,b.scoring)
  const statusChanges=[]
  for(const name of [pele,siren]){
    for(const [file,digest] of Object.entries(evidence[name]))
      assert.equal(sha(moved,join(encodeURIComponent(name),file)),digest)
    const same=select(b,name),different=select(other,name)
    assert.deepEqual(operations(same),operations(different))
    for(const [i,row] of same.cases.entries()){
      const alt=different.cases[i]
      if(row.status!==alt.status)statusChanges.push({name,file:row.file,test:row.name,
        originalPath:row.status,movedPath:alt.status,reason:row.reason})
    }
  }
  report.differentCheckout={sha256:sha(moved,'results.json'),statusChanges}
}
writeFileSync('dist/trident-archive.json',JSON.stringify(report,null,2)+'\n')
console.log('Original and local review use identical receipts, control, Pele outcomes, candidate calls and rejections.')
