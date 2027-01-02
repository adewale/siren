// Link saved timings to their actual build and count a speed comparison
// only for runs with matching inputs and decisions. No live timing here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=(file,dir='boost')=>JSON.parse(readFileSync('docs/data/performance/'+dir+'/'+file+'.json'));
function verify(summary,before,after){
  const median=v=>{
    const a=v.toSorted((x,y)=>x-y);
    return (a[(a.length-1)>>1]+a[a.length>>1])/2;
  };
  const ratios=after.map((value,i)=>value/before[i]);
  assert.equal(summary.pairedRatio,median(ratios));
  assert.equal(summary.wins,ratios.filter(x=>x<1).length);
  assert.equal(summary.medianMs??summary.currentMs,median(after));
  if('previousMs' in summary)assert.equal(summary.previousMs,median(before));
}
for(const campaign of ['boost','boost/default']){
  const read=(file,dir=campaign)=>load(file,dir);
  const prior=read('drawing','preview'),draw=read('drawing'),access=read('access-compatibility');
  const replay=read('replay'),startup=read('startup'),coverage=read('coverage');
  assert.equal(replay.revision,draw.revision);
  assert.equal(replay.moduleHash,draw.module);
  assert.deepEqual(replay.suites,read('replay','preview').suites);
  assert.deepEqual(replay.missing,[]);
  assert.equal(draw.previous,prior.revision);
  for(const key of ['trident','cases','correct','blocked','failure','outputs','decisions'])
    assert.deepEqual(draw[key],prior[key],key);
  assert.equal(access.tarball,draw.tarball);
  assert.equal(access.files['dist/index.js'],draw.module);
  assert.deepEqual(coverage.modules,[prior.module,draw.module]);
  for(const key of Object.keys(coverage.total))
    assert.equal(coverage.total[key],Object.values(coverage.counts).reduce((s,c)=>s+c[key],0));
  assert.equal(startup.rounds.length,32);
  for(const file of Object.keys(startup.size.current)){
    assert.equal(startup.size.previous[file].sha256,read('replay','preview').builds['dist/'+file]);
    assert.equal(startup.size.current[file].sha256,replay.builds['dist/'+file]);
  }
  for(const [file,stages] of Object.entries(startup.summary)){
    for(const [stage,summary] of Object.entries(stages)){
      const times=key=>startup.rounds.map(row=>row[file][key][stage]);
      verify(summary,times('previous'),times('current'));
    }
  }
  verifyTrident(read('trident-time'),draw);
}
verifyTrident(load('preview-rerun','boost/default'),load('drawing','preview'));
function verifyTrident(time,draw){
  const baseline=load('trident-time','preview');
  assert.equal(time.candidate.revision,draw.revision);
  assert.equal(time.candidate.integrity,'sha256-'+Buffer.from(draw.tarball,'hex').toString('base64'));
  assert.equal(time.trident,draw.trident);
  assert.deepEqual(time.failureIndexes,baseline.failureIndexes);
  assert.equal(time.runs.length,6);
  for(const format of ['svg','png']){
    const trials=time.runs.filter(row=>row.format===format);
    assert.deepEqual(trials.map(t=>t.run).sort(),[1,2,3]);
    for(const trial of trials){
      const old=baseline.runs.find(t=>t.format===format&&t.run===trial.run);
      for(const key of ['attempted','completed','failed','timeouts','failures','strictXmlInvalid'])
        assert.deepEqual(trial[key],old[key],format+' '+key);
    }
    const median=trials.map(t=>t.totalMs).sort((a,b)=>a-b)[1];
    assert.equal(time.summary.find(row=>row.format===format).medianTotalMs,median);
  }
}
const prior=load('drawing','preview');
const small=load('drawing').module,standard=load('drawing','boost/default').module;
const incident=load('incident'),browser=load('browser'),counter=load('projection');
const linking=load('linking'),normal=load('browser','boost/default');
assert.deepEqual(linking.modules,[standard,small]);
assert.deepEqual(normal.modules,[prior.module,standard]);
assert.equal(counter.module,prior.module);
assert.equal(counter.digest,incident.digest);
assert.equal(counter.positiveControl,1);
assert.equal(incident.modules[2],prior.module);
assert.deepEqual(browser.modules,[incident.modules[0],prior.module,incident.modules[0],small]);
for(const key of ['inputs','warmups','now','digest','browser'])assert.equal(browser[key],incident[key]);
for(const study of [incident,browser,linking,normal]){
  const n=study.modules.length;
  assert.equal(study.digest,incident.digest);
  assert.equal(study.inputs,incident.inputs);
  assert.equal(study.rounds.length,n===4?16:12);
  for(let i=0;i<n;i++){
    const times=arm=>study.rounds.map(row=>row.times[arm]);
    verify(study.summary[i],times(0),times(i));
    for(let j=0;j<n;j++)assert.equal(study.rounds.filter(row=>row.order[j]===i).length,study.rounds.length/n);
  }
}
console.log('Post-preview replay, paired measurements and Trident reports agree');
