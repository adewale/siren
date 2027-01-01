// Keep the flowchart study independent of the earlier eight-budget reports.
// Reject samples from another renderer, grading policy or input selection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {hash} from '../tests/contract.mjs';
import {ids,verifyTimes} from './trident-verify.mjs';
const load=(name,set='shared')=>JSON.parse(readFileSync('docs/data/performance/'+set+'/'+name+'.json'));
const previous=name=>load(name,'four');
const replay=load('replay'),before=previous('replay'),check=load('replay-check');
const {revision,moduleHash}=replay;
assert.equal(revision,'37a6143c6cc4b37a1753e8a1d6c2510ef70933cf');
assert.equal(check.before.revision,before.revision);
assert.equal(check.candidate.revision,revision);
assert.equal(check.candidate.artifacts.module,moduleHash);
assert.equal(check.reference,before.reference);
assert.equal(replay.comparisons,113532);
assert.deepEqual(replay.suites,before.suites);
assert.deepEqual(check.traces,previous('replay-check').traces);
const suites=Object.values(replay.suites);
const differences=suites.reduce((n,s)=>n+s.incompatible,0);
assert.equal(differences,1256);
console.log(suites.length,'suites,',replay.comparisons-differences,'strict matches,',differences,'known differences');
const access=load('access');
assert.equal(access.files['dist/index.js'],moduleHash);
assert.deepEqual(access.checks,previous('access').checks);
const times=load('trident-ports'),drawing=load('drawing'),observer=load('observer-replay');
verifyTimes(times,load('trident-time'),previous('trident-ports'));
const previousRun=load('previous-trident-ports');
verifyTimes(previousRun,load('previous-trident-time'),previous('trident-ports'));
const previousOperand=previousRun.projects[ids.Siren].operand;
assert.equal(previousOperand.sha256,before.moduleHash);
assert.equal(previousOperand.revision,before.revision);
const subject=times.projects[ids.Siren];
assert.equal(subject.operand.sha256,moduleHash);
assert.equal(subject.operand.revision,revision);
assert.equal(drawing.siren.artifactSha256,moduleHash);
assert.equal(drawing.siren.drawingSha256,subject.drawingSha256);
assert.equal(observer.siren,drawing.siren.structureSha256);
assert.deepEqual(drawing.siren.labels,previous('drawing').siren.labels);
assert.deepEqual(drawing.svg,previous('drawing').svg);
assert.equal(drawing.previousSiren.revision,before.revision);
assert.equal(drawing.previousSiren.identical,126);
assert.deepEqual(drawing.previousSiren.different,[]);
assert.deepEqual(drawing.previousSiren.neither,['drawing:d7362afef7c26051']);
assert.deepEqual(drawing.previousSiren.labelChanges,[]);
const layout=load('trident-layout'),visibility=load('trident-visibility');
assert.equal(layout.selected,72);
assert.deepEqual(layout.metrics,previous('trident-layout').metrics);
assert.equal(visibility.siren.drawingSha256,subject.drawingSha256);
for(const key of ['checks','counts'])assert.deepEqual(visibility.siren[key],previous('trident-visibility').siren[key]);
const results={};
for(const [name,id] of Object.entries(ids)){
  const result=times.projects[id];
  const row=results[name]={labels:result.labels.correct};
  for(const format of ['svg','png']){
    const sample=result[format];
    assert.deepEqual(sample.completedByRun,[1306,1306,1306]);
    assert.equal(sample.medianMs,sample.times.toSorted((a,b)=>a-b)[1]);
    row[format+'Ms']=sample.medianMs;
    row[format+'Rank']=sample.rank;
  }
}
console.table(results);
console.log('Earlier renderer, repeated on this host',previousRun.projects[ids.Siren].svg.medianMs,
  previousRun.projects[ids.Siren].png.medianMs);
const browser=load('flow-browser');
assert.equal(browser.driver,hash(readFileSync('evaluation/flow-browser.mjs')));
assert.equal(browser.builds.shared,moduleHash);
assert.equal(browser.builds.previous,before.moduleHash);
assert.equal(browser.rounds.length,12);
const orders=new Map();
for(const round of browser.rounds){
  const order=round.order.join(',');
  assert.deepEqual(round.order.toSorted(),['previous','shared','source']);
  orders.set(order,1+(orders.get(order)??0));
  for(const arm of round.order){
    const sample=round[arm];
    assert.equal(sample.digest,browser.rounds[0].previous.digest);
    assert.equal(sample.flows,287);
    assert.equal(sample.returned,1306);
    assert.ok(sample.flowMs>0 && sample.otherMs>0 && sample.total===sample.flowMs+sample.otherMs);
  }
}
assert.equal(orders.size,6);
for(const count of orders.values())assert.equal(count,2);
for(const field of ['flowMs','total']){
  for(const key of ['previous','source','shared']){
    const ms=browser.rounds.map(r=>r[key][field]).sort((a,b)=>a-b);
    const wins=browser.rounds.filter(r=>r.shared[field]<r[key][field]).length;
    console.log('Browser',field,key,(ms[5]+ms[6])/2,key==='shared'?'':'shared won '+wins+'/12');
  }
}
const fidelity=load('fidelity-raw');
assert.equal(fidelity.selectedFiles,352);
assert.equal(fidelity.candidate.moduleSha256,moduleHash);
assert.equal(fidelity.candidate.archiveSha256,access.tarball);
assert.deepEqual(fidelity.candidate.stockScored,previous('fidelity-raw').candidate.stockScored);
assert.deepEqual(fidelity.candidate.vitestStatuses,previous('fidelity-raw').candidate.vitestStatuses);
const earlier=previous('fidelity-raw');
assert.deepEqual(fidelity.rawChangedFiles,[]);
assert.deepEqual(earlier.rawChangedFiles,[]);
assert.equal(fidelity.previous.revision,earlier.previous.revision);
assert.equal(fidelity.files.length,352);
for(const [i,file] of fidelity.files.entries()){
  const old=earlier.files[i];
  assert.equal(file.file,old.file);
  assert.equal(file.beforeDigest,old.beforeDigest);
  assert.deepEqual(file.changedFields,[]);
  assert.deepEqual(old.changedFields,[]);
}
assert.deepEqual(fidelity.candidate.missingFiles,earlier.candidate.missingFiles);
assert.deepEqual(fidelity.files.filter((f,i)=>f.afterDigest!==earlier.files[i].afterDigest)
  .map(f=>f.file),fidelity.fullTraceChangedFiles);
console.log('Mermaid Fidelity',fidelity.candidate.stockScored);
execFileSync(process.execPath,['evaluation/flow-transfer.mjs','--check'],{stdio:'inherit'});
