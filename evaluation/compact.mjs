// node evaluation/compact.mjs <35b6d48 index.js> <37a6143 index.js>
// node evaluation/compact.mjs --check path/to/compact.json
//
// Reuse the original worker, including its shuffle, edit sequence and timers.
// "fresh" forces full source validation on every call in an imported process.
// It measures a batch of 114 documents, not startup or first-draw latency.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {resolve} from 'node:path';
import {hash,exactDocument} from '../tests/contract.mjs';

const read=file=>JSON.parse(readFileSync(file));
const fingerprint=file=>hash(readFileSync(file));
const worker=resolve('evaluation/flow-transfer.mjs');
const output='dist/compact.json';
const arms=['legacy','previous','compact'];
const modes=['parse','fresh','parsed','edit'];
const warmups=3,batches=8,rounds=12;
const archived=read('docs/data/performance/shared/flow-transfer.json');
const legacy=read('docs/data/performance/four/replay.json');
const previous=read('docs/data/performance/shared/replay.json');
const edits=archived.rounds[0].previous.changes;
assert.equal(archived.driver,fingerprint(worker));
assert.equal(archived.previous,legacy.moduleHash);
assert.equal(archived.shared,previous.moduleHash);
assert.equal(legacy.reference,previous.reference);
assert.notEqual(edits[0],edits[1]);
assert.equal(edits.length,warmups+batches);
for(const [i,value] of edits.entries())assert.equal(value,edits[i%2]);

const median=values=>{
  const a=values.toSorted((x,y)=>x-y);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
};

function schedule(i){
  const shift=(i>>1)%arms.length;
  const order=arms.slice(shift).concat(arms.slice(0,shift));
  if(i%2)order.reverse();
  return {seed:24272+i,order};
}

// The archived corpus digest covers the complete ordered fixture set,
// including the source text and the SVG hash checked by the worker.
function validate(report){
  assert.equal(report.driver,fingerprint(import.meta.filename));
  assert.equal(report.worker,archived.driver);
  assert.equal(report.worker,fingerprint(worker));
  assert.equal(report.reference,legacy.reference);
  assert.equal(report.now,archived.now);
  assert.equal(report.zone,'UTC');
  assert.equal(report.legacy,legacy.moduleHash);
  assert.equal(report.previous,previous.moduleHash);
  assert.match(report.compact,/^[a-f0-9]{64}$/);
  assert.equal(new Set(arms.map(k=>report[k])).size,arms.length);
  assert.equal(report.cases,114);
  assert.equal(report.rows.length,report.cases);
  assert.equal(report.corpus,archived.corpus);
  assert.equal(hash(JSON.stringify(report.rows)),report.corpus);
  assert.equal(report.warmups,warmups);
  assert.equal(report.batches,batches);
}

function summarize(report){
  validate(report);
  assert.equal(report.rounds.length,rounds);
  const orders=new Map();
  for(const [i,round] of report.rounds.entries()){
    const {seed,order}=schedule(i);
    assert.equal(round.seed,seed);
    assert.deepEqual(round.order,order);
    const key=order.join(',');
    orders.set(key,(orders.get(key)??0)+1);
    for(const arm of arms){
      const {changes,times}=round[arm];
      // Unlike the unedited drawings, edits have no per-document oracle in
      // this worker. Compare each full ordered batch against the old study.
      assert.deepEqual(changes,edits,arm+' edit mismatch in round '+i);
      assert.deepEqual(Object.keys(times).sort(),modes.toSorted());
      for(const mode of modes){
        assert.equal(times[mode].length,warmups+batches);
        assert.ok(times[mode].every(n=>Number.isFinite(n)&&n>0));
      }
    }
  }
  assert.equal(orders.size,6);
  for(const n of orders.values())assert.equal(n,2);
  const summary={};
  for(const mode of modes){
    const samples=Object.fromEntries(arms.map(arm=>[arm,report.rounds.map(round=>
      median(round[arm].times[mode].slice(warmups)))]));
    const row=Object.fromEntries(arms.map(arm=>[arm,median(samples[arm])]));
    // Pair before taking the median. Ratios below one favor compact.
    for(const control of ['legacy','previous']){
      const ratios=samples.compact.map((ms,i)=>ms/samples[control][i]);
      row['compactOver_'+control]=median(ratios);
      row['winsVs_'+control]=ratios.filter(r=>r<1).length;
    }
    summary[mode]=row;
  }
  return summary;
}

async function run(args){
  assert.equal(args.length,2,'Supply legacy and previous index.js paths');
  const {checkout,lock,verifyCheckout}=await import('../tools/checkout.mjs');
  verifyCheckout();
  const corpus=read('dist/corpus.json');
  assert.equal(corpus.ref,lock.commit);
  assert.equal(corpus.candidate,lock.commit);
  const docs=read(resolve(checkout,'tests/corpus/flowchart-docs.json'));
  const rows=corpus.records.filter(r=>r.id.startsWith('flowchart-')).map((r,i)=>{
    const source=docs[i];
    assert.equal(r.id,'flowchart-'+i+'-'+hash(source).slice(0,12));
    assert.ok(exactDocument(r),r.id);
    return {id:r.id,source,svg:r.actual};
  });
  assert.equal(rows.length,docs.length);
  const paths={legacy:resolve(args[0]),previous:resolve(args[1]),compact:resolve('dist/index.js')};
  const report={
    driver:fingerprint(import.meta.filename),worker:fingerprint(worker),reference:lock.commit,
    node:process.version,v8:process.versions.v8,cpu:cpus()[0].model,zone:'UTC',now:1768478400000,
    cases:rows.length,corpus:hash(JSON.stringify(rows)),rows,warmups,batches,
    ...Object.fromEntries(arms.map(arm=>[arm,fingerprint(paths[arm])])),
    rounds:[]
  };
  validate(report);
  for(let i=0;i<rounds;i++){
    const round=schedule(i);
    for(const arm of round.order){
      const input=JSON.stringify({rows,seed:round.seed,arm,file:paths[arm],sha:report[arm]});
      round[arm]=JSON.parse(execFileSync(process.execPath,[worker,'--worker'],{
        input,env:{...process.env,TZ:report.zone},timeout:120000,maxBuffer:16*1024*1024
      }));
      assert.deepEqual(round[arm].changes,edits,arm+' edit mismatch in round '+i);
    }
    report.rounds.push(round);
  }
  for(const arm of arms)assert.equal(report[arm],fingerprint(paths[arm]),arm+' changed');
  report.summary=summarize(report);
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  return report;
}

const args=process.argv.slice(2);
if(args[0]==='--check'){
  assert.ok(args.length<=2,'Supply one archive path');
  const report=read(args[1]??output);
  assert.deepEqual(report.summary,summarize(report));
  console.table(report.summary);
}else{
  console.table((await run(args)).summary);
}
