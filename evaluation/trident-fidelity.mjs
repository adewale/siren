// Cross-check the original Vitest callbacks by file, full name and occurrence.
// Worker scheduling can reorder files. Repeated parameterized rows count too.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';

const [first,second=first,receipts]=process.argv.slice(2);
assert.ok(!receipts||receipts==='--receipts');
// Where full runs and their prepared packages are still available, bind the
// callback comparison to the exact entry points and Siren tarball used.
function audit(dir,run,{project,version,revision}) {
  const folder=join(dir,encodeURIComponent(project));
  const {controlIdentity,target}=JSON.parse(readFileSync(join(folder,'job.json')));
  assert.equal(controlIdentity,run.controlIdentity);
  assert.equal(target.project,project);
  assert.equal(target.version,version);
  const artifact=target.peer.artifact;
  assert.equal(artifact.revision,revision);
  assert.equal(artifact.version,version);
  assert.equal(target.entry,artifact.module);
  assert.equal(hash(readFileSync(target.entry)),artifact.sha256);
  let archiveSha256;
  if(project==='adewale/siren'){
    assert.equal(artifact.candidate.sourceRevision,revision);
    archiveSha256=hash(readFileSync(artifact.candidate.tarball));
    assert.equal(archiveSha256,artifact.candidate.sha256);
  }
  const files=['job.json','vitest.json','audit.jsonl','environments.jsonl'];
  const evidence=Object.fromEntries(files.map(name=>[name,hash(readFileSync(join(folder,name)))]));
  return {moduleSha256:artifact.sha256,archiveSha256,evidence};
}
function load(dir,project) {
  const bytes=readFileSync(join(dir,'results.json'));
  const run=JSON.parse(bytes);
  assert.equal(run.benchmark,'Mermaid Fidelity');
  assert.deepEqual(run.blocked,[]);
  const select=name=>{
    const matches=run.results.filter(r=>r.project===name);
    assert.equal(matches.length,1,name);
    return matches[0];
  };
  const control=select('mermaid-js/mermaid');
  const candidate=select(project);
  assert.ok(run.referenceQualifiedCallbacks>0 && run.scoredPopulation>0);
  assert.equal(control.counts.passed,run.referenceQualifiedCallbacks);
  const index=({cases})=>{
    const seen=new Map(),rows=new Map();
    for(const row of cases){
      const key=JSON.stringify([row.file,row.name]);
      const n=seen.get(key)??0;
      seen.set(key,n+1);
      rows.set(key+'#'+n,row);
    }
    return rows;
  };
  const refs=index(control), rows=index(candidate);
  assert.deepEqual(new Set(rows.keys()),new Set(refs.keys()));
  const {version,revision,counts,scored,missingFiles}=candidate;
  for(const [field,count] of Object.entries(counts)){
    assert.equal(count,candidate.cases.filter(r=>r.status===field).length);
  }
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),rows.size);
  assert.equal(Object.values(scored).reduce((a,b)=>a+b,0),run.scoredPopulation);
  const evidence=receipts?audit(dir,run,candidate):undefined;
  return {run,refs,rows,summary:{project,version,revision,sha256:hash(bytes),counts,scored,...evidence,
    missingFiles:missingFiles.map(r=>r.path).sort()}};
}
const pele=load(first,'obsidianmd/pele'),siren=load(second,'adewale/siren');
const report={};
for(const key of ['pin','controlIdentity','referenceMode','environment','scoring','inventory',
  'referenceQualifiedCallbacks','scoredPopulation','inventoryCallbacks','selectedFiles']) {
  assert.deepEqual(pele.run[key],siren.run[key],key);
  report[key]=pele.run[key];
}
assert.deepEqual(new Set(pele.rows.keys()),new Set(siren.rows.keys()));
const deltas=[],diagnostics=[];
for(const [key,a] of pele.rows){
  const b=siren.rows.get(key);
  assert.equal(pele.refs.get(key).status,siren.refs.get(key).status);
  for(const field of ['status','calls','rejections']){
    if(a[field]!==b[field]) deltas.push({key,field,pele:a[field],siren:b[field]});
  }
  const message=value=>value?.split(/\n\s*at /)[0];
  if(message(a.reason)!==message(b.reason))deltas.push({key,field:'reason',pele:message(a.reason),siren:message(b.reason)});
  if(a.reason!==b.reason)diagnostics.push({key,pele:hash(a.reason??''),siren:hash(b.reason??'')});
}
Object.assign(report,{pele:pele.summary,siren:siren.summary,paired:pele.rows.size,deltas,diagnostics});
// Compare the full environments above. Omit the host installation path.
if(report.environment?.controller)delete report.environment.controller.executable;
writeFileSync('dist/trident-fidelity.json',JSON.stringify(report,null,2)+'\n');
console.log({paired:report.paired,deltas:deltas.length,fullTraceDifferences:diagnostics.length});
assert.deepEqual(pele.summary.missingFiles,siren.summary.missingFiles);
assert.deepEqual(pele.summary.scored,siren.summary.scored);
assert.deepEqual(deltas,[]);
