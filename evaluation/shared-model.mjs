// Keep the flowchart study independent of the earlier eight-budget reports.
// Reject samples from another renderer, grading policy or input selection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {hash} from '../tests/contract.mjs';
import {ids,verifyTimes} from './trident-verify.mjs';
const path=process.argv.includes('--path');
const compact=path || process.argv.includes('--compact');
const campaign=path?'path':compact?'compact':'shared';
const load=(name,set=campaign)=>JSON.parse(readFileSync('docs/data/performance/'+set+'/'+name+'.json'));
const previous=name=>load(name,compact?'shared':'four');
const replay=load('replay'),before=previous('replay'),check=load('replay-check');
const {revision,moduleHash}=replay;
assert.equal(revision,path?'c6e16ac411917cc78f51a5e135014ab6ee1c5b56':compact?'a954931dd86a1d66f3c56127dbecbb65f2b72248':'37a6143c6cc4b37a1753e8a1d6c2510ef70933cf');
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
if(path){
  // The standalone UI was removed after the timed run. Compare the installed
  // renderer and its observations separately from the changed CLI and archive.
  const installed=load('access-compatibility');
  for(const key of ['checks','diagnostics','corpus','groups','versions'])
    assert.deepEqual(installed[key],access[key]);
  assert.deepEqual(Object.keys(access.files).filter(k=>installed.files[k]!==access.files[k]),['js/compile.mjs']);
  assert.ok(readFileSync('docs/PREVIEW.md','utf8').includes(installed.tarball));
}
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
if(path){
  const readme=readFileSync('README.md','utf8');
  for(const [name,row] of Object.entries(results)){
    const cells=[name,row.labels,row.svgMs.toFixed(1),(row.pngMs/1000).toFixed(2)];
    assert.ok(readme.includes('| '+cells.join(' | ')+' |'),name+' row in README');
  }
  const report=load('compact');
  for(const mode of ['fresh','parsed','edit'])assert.ok(readme.includes(report.summary[mode].compact.toFixed(2)+' ms'));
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
if(compact){
  const wire=load('flow-wire'),memory=load('flow-memory');
  if(path){
    const validation=load('path-control');
    assert.equal(validation.driver,hash(readFileSync('evaluation/path-control.mjs')));
    assert.equal(validation.reference,load('replay','compact').moduleHash);
    assert.equal(validation.candidate,moduleHash);
    assert.equal(validation.numRuns,2000);
    assert.deepEqual(wire.sets,load('flow-wire','compact').sets);
  }
  assert.equal(load('compact').compact,moduleHash);
  assert.equal(wire.driver,hash(readFileSync('tests/flow-model.mjs')));
  assert.equal(memory.driver,hash(readFileSync('evaluation/flow-memory.mjs')));
  assert.equal(memory.corpus,load('compact').corpus);
  assert.equal(memory.pageBytes,65536);
  for(const key of ['previous','current']){
    assert.equal(wire[key],key==='current'?moduleHash:before.moduleHash);
    assert.equal(memory[key].moduleHash,wire[key]);
    const sets=Object.values(wire.sets);
    const sum=fn=>sets.reduce((a,s)=>a+fn(s),0);
    assert.equal(sum(s=>s.valid),1377);
    assert.equal(sum(s=>s.used),1164);
    console.log(key,'bytes of graph / text',sum(s=>s[key].graph),sum(s=>s[key].text));
    let held=0;
    for(const phase of Object.values(memory[key].phases)){
      assert.equal(phase.draws,phase.handleRenders+phase.otherRenders);
      held+=phase.prepared-phase.released;
      assert.equal(held,phase.retainedHandles);
      assert.ok(held>=0 && held<=128);
    }
  }
  for(const [name,phase] of Object.entries(memory.current.phases)){
    assert.equal(phase.svgDigest,memory.previous.phases[name].svgDigest);
  }
  assert.equal(memory.current.phases.repeat.prepared,0);
  assert.equal(memory.current.phases.repeat.handleRenders,wire.sets.docs.used);
  assert.ok(memory.current.phases.small.released>0 && memory.current.phases.large.released>0);
  console.log('Linear memory growth vs previous, KiB',
    (memory.current.highWaterPages-memory.previous.highWaterPages)*memory.pageBytes/1024);
  execFileSync(process.execPath,['evaluation/compact.mjs','--check','docs/data/performance/'+campaign+'/compact.json'],{stdio:'inherit'});
}else execFileSync(process.execPath,['evaluation/flow-transfer.mjs','--check'],{stdio:'inherit'});
