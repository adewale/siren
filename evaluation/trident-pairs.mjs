// Pair official reports while retaining omissions and unknown verdicts.
// Do not average counts from different denominators or invent a joint rank.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';

const [mode,a,b]=process.argv.slice(2);
assert.ok(['layout','time'].includes(mode)&&a&&b,'Expected layout|time PELE_DIR SIREN_DIR');
const paths=[a,b].map(d=>readFileSync(join(d,'results.json')));
const [p,s]=paths.map(bytes=>JSON.parse(bytes));
const report={inputs:paths.map(hash)};
const common=keys=>{for(const k of keys)assert.deepEqual(p[k],s[k],'Different '+k)};
common(['schema']);
if(mode==='layout'){
  common(['policy','viewport','browser','observerSha256','corpus']);
  const draw=JSON.parse(readFileSync('dist/drawing.json'));
  const metrics=p.summaries.map(x=>x.metric);
  assert.deepEqual(s.summaries.map(x=>x.metric),metrics);
  for(const [data,ref] of [[p,draw.pele],[s,draw.siren]]){
    assert.equal(data.sourceRunSha256,ref.drawingSha256);
    assert.equal(new Set(data.rows.map(r=>r.caseId)).size,data.rows.length);
    for(const row of data.rows)assert.equal(row.project,ref.project);
  }
  assert.equal(p.rows.length,s.rows.length);
  const rows=p.rows.map(x=>{
    const y=s.rows.find(y=>x.caseId===y.caseId);
    assert.ok(y&&x.sourceSha256===y.sourceSha256);
    return {id:x.caseId,pele:x.observation.metrics,siren:y.observation.metrics};
  });
  report.policy=p.policy.id;
  report.selected=rows.length;
  report.metrics={};
  for(const field of metrics){
    const paired=rows.filter(r=>['pele','siren'].every(k=>r[k]?.[field]?.status==='assessed'));
    const sum=k=>paired.reduce((n,r)=>{const v=r[k][field].value;assert.ok(Number.isSafeInteger(v)&&v>=0);return n+v},0);
    report.metrics[field]={assessed:paired.length,pele:sum('pele'),siren:sum('siren'),
      differences:paired.filter(r=>r.pele[field].value!==r.siren[field].value)
        .map(r=>({id:r.id,pele:r.pele[field].value,siren:r.siren[field].value})),
      excluded:rows.filter(r=>!paired.includes(r)).map(r=>r.id)};
  }
  console.table(Object.entries(report.metrics).map(([metric,{assessed,pele,siren}])=>({metric,assessed,pele,siren})));
} else {
  common(['method','rankingRule','environment','corpus']);
  assert.equal(p.plan.inputsSha256,s.plan.inputsSha256);
  assert.deepEqual(p.plan.cases,s.plan.cases);
  assert.deepEqual(p.plan.cases,readFixtures('trident').map(c=>c.id));
  Object.assign(report,{inputsSha256:p.plan.inputsSha256,commit:p.corpus.commit,
    examples:p.plan.cases.length,warmups:p.method.warmupsPerRun,rule:p.rankingRule});
  for(const format of ['svg','png']){
    let failed;
    report[format]={};
    for(const [engine,data,project] of [['pele',p,'obsidianmd/pele'],['siren',s,'adewale/siren']]){
      assert.equal(data.state,'complete');
      assert.deepEqual(data.blocked,[]);
      const rows=data.runs.filter(r=>r.format===format);
      assert.equal(rows.length,3);
      for(const r of rows){
        assert.equal(r.project,project);
        assert.equal(r.boundaryKind,'persistent-api');
        assert.equal(r.attempted,report.examples);
        assert.equal(r.timeouts,0);
        assert.equal(r.strictXmlInvalid,0);
        const indices=Object.values(r.failures).flatMap(groups=>groups.split(',').flatMap(range=>{
          const [a,b=a]=range.split('-').map(Number);
          return Array.from({length:b-a+1},(_,i)=>i+a);
        })).sort((a,b)=>a-b);
        assert.equal(indices.length,r.failed);
        failed??=indices;
        assert.deepEqual(indices,failed,'Different failures');
      }
      const times=rows.map(r=>r.totalMs);
      assert.ok(times.every(t=>Number.isFinite(t)&&t>0));
      report[format][engine]={version:rows[0].version,completed:rows[0].completed,failed:rows[0].failed,
        medianMs:times.toSorted((a,b)=>a-b)[1],times};
    }
    const {pele,siren}=report[format];
    report[format].overlap=Math.max(...pele.times)>=Math.min(...siren.times)&&Math.max(...siren.times)>=Math.min(...pele.times);
    console.log(format,report[format]);
  }
}
writeFileSync('dist/trident-'+mode+'.json',JSON.stringify(report,null,2)+'\n');
