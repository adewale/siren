// Compare four local single-project runs. Published leaderboard timings were
// collected separately and cannot substitute for any of these measurements.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';

const dirs=process.argv.slice(2,6);
const trident=process.argv[6];
const timingRuns=[];
const projects=['obsidianmd/pele','adewale/siren','wevm/ondine','crabtalk/bezel'];
const formats=['svg','png'];
assert.equal(dirs.length,projects.length,'Pass Pele, Siren, Ondine and Bezel directories, each containing draw/ and time/');
const drawings=readFixtures('drawing');
const sources=readFixtures('trident').map(({id,source})=>({id,source}));
const commit=JSON.parse(readFileSync('tests/corpora/lock.json')).trident.commit;
const digest=x=>hash(JSON.stringify(x));
const sha=/^[0-9a-f]{64}$/;
const report={};
function read(dir,study){
  const bytes=readFileSync(join(dir,study,'results.json'));
  const data=JSON.parse(bytes);
  assert.equal(data.state,'complete');
  assert.deepEqual(data.blocked,[]);
  return {data,sha256:hash(bytes)};
}

// Match unified/campaign-plan.ts field order, including the admission policy.
function verifyPlan(plan,fixtures,roundsExpected,inputs){
  const {lanes,cases,rounds,inputsSha256,scope}=plan;
  assert.equal(plan.protocol,'campaign-plan-v1');
  assert.equal(rounds,roundsExpected);
  assert.deepEqual(cases,fixtures.map(r=>r.id));
  assert.equal(inputsSha256,digest(inputs),'Unexpected campaign inputs');
  assert.equal(plan.identity,digest({lanes,cases,rounds,inputsSha256,scope}),'Campaign identity mismatch');
}

// Trident encodes zero-based inclusive ranges grouped by failure reason.
function failures(row){
  const ids=new Set();
  for(const ranges of Object.values(row.failures??{})){
    for(const part of ranges.split(',')){
      assert.match(part,/^\d+(?:-\d+)?$/);
      const [a,b=a]=part.split('-').map(Number);
      assert.ok(a<=b && b<sources.length,'Invalid case range '+part);
      for(let i=a;i<=b;i++){
        assert.ok(!ids.has(i),'Duplicate failed case '+i);
        ids.add(i);
      }
    }
  }
  assert.equal(ids.size,row.failed);
  return ids;
}

let firstDraw,firstTime;
const runs={svg:[],png:[]};
for(const [i,dir] of dirs.entries()){
  const project=projects[i];
  const {data:d,sha256:drawingSha256}=read(dir,'draw');
  const {data:t,sha256:timeSha256}=read(dir,'time');
  firstDraw??=d;
  firstTime??=t;
  assert.equal(d.benchmark,'Drawing Correctness');
  verifyPlan(d.plan,drawings,1,{contractSha256:d.corpus.contractSha256,assessmentProfiles:d.assessmentProfiles});
  for(const key of ['corpus','assessmentPolicy','assessmentProfiles','assessmentEnvironments','assessmentLimits','observerChecks','observerSources'])
    assert.deepEqual(d[key],firstDraw[key],key);
  assert.equal(d.plan.lanes.length,1);
  const {version,operand}=d.plan.lanes[0];
  assert.equal(d.plan.lanes[0].project,project);
  assert.equal(d.plan.lanes[0].format,'svg');
  assert.match(operand.sha256,sha);
  assert.deepEqual(d.plan.cases,d.corpus.ids);
  assert.deepEqual(d.rows.map(r=>r.caseId),d.plan.cases);
  const outputs=new Map(d.outputs.map(out=>[out.caseId,out]));
  assert.equal(outputs.size,d.outputs.length);
  const statuses={};
  for(const [j,row] of d.rows.entries()){
    assert.equal(row.project,project);
    assert.deepEqual(row.timeouts??[],[],project+' observer timeout on '+row.caseId);
    assert.equal(row.version,version);
    assert.equal(row.format,'svg');
    assert.ok(['correct','incorrect','unknown','renderer-failure','invalid-format'].includes(row.status));
    (statuses[row.status]??=[]).push(row.caseId);
    const out=outputs.get(row.caseId);
    assert.equal(!!out,['correct','incorrect','unknown'].includes(row.status),row.caseId);
    if(out){
      assert.equal(out.project,project);
      assert.equal(out.format,'svg');
      assert.equal(out.sourceSha256,hash(drawings[j].source),row.caseId);
      assert.match(out.outputSha256,sha);
      const svg=gunzipSync(readFileSync(join(dir,'draw','outputs',out.outputSha256+'.gz')));
      assert.equal(hash(svg),out.outputSha256,row.caseId);
      outputs.delete(row.caseId);
    }
  }
  assert.equal(outputs.size,0);
  const labels={...statuses,correct:statuses.correct?.length??0};
  // The timing plan records only the version. Keep drawing provenance separate.
  const item=report[project]={version,operand,drawingSha256,timeSha256,labels};
  assert.equal(t.schema,'davebench-simple-v2');
  assert.equal(t.corpus.commit,commit);
  verifyPlan(t.plan,sources,3,{commit,sources,admission:t.method.admission,admissionProfile:t.method.admissionProfile});
  for(const key of ['method','rankingRule','environment','corpus'])assert.deepEqual(t[key],firstTime[key],key);
  assert.deepEqual(t.plan.lanes,formats.map(format=>({project,version,format})));
  assert.equal(t.runs.length,6);
  timingRuns.push(...t.runs);
  const excluded=new Set(Object.keys(t.corpus.referenceRejected));
  assert.equal(sources.filter(s=>excluded.has(s.id)).length,excluded.size);
  for(const format of formats){
    const rows=t.runs.filter(r=>r.format===format).sort((a,b)=>a.run-b.run);
    assert.deepEqual(rows.map(r=>r.run),[1,2,3]);
    const accepted=[];
    for(const r of rows){
      assert.equal(r.project,project);
      assert.equal(r.version,version);
      assert.equal(r.boundaryKind,'persistent-api');
      if(format==='png')assert.equal(r.pngPath,'trident-conversion');
      assert.equal(r.attempted,sources.length);
      assert.equal(r.completed+r.failed,r.attempted);
      assert.equal(r.timeouts,0);
      assert.equal(r.untimedCalls??0,0);
      assert.ok(r.totalMs>0 && Number.isFinite(r.totalMs));
      const failed=failures(r);
      runs[format].push({project,run:r.run,failed});
      accepted.push(sources.filter(({id},k)=>!excluded.has(id)&&!failed.has(k)).length);
    }
    const times=rows.map(r=>r.totalMs);
    const counts=rows.map(r=>r.completed);
    item[format]={completed:new Set(counts).size===1?counts[0]:null,completedByRun:counts,
      referenceAcceptedCompleted:accepted,strictXmlInvalid:rows.map(r=>r.strictXmlInvalid),
      times,medianMs:times.toSorted((a,b)=>a-b)[1]};
  }
}

// Preserve the common failures and each disagreement, even when equal totals
// conceal different cases or a single repeat drops an otherwise valid input.
const failed={},failureDifferences={};
for(const format of formats){
  const trials=runs[format];
  failed[format]=[];
  failureDifferences[format]=[];
  for(const [index,{id}] of sources.entries()){
    const misses=trials.filter(t=>t.failed.has(index));
    if(misses.length===trials.length)failed[format].push(index);
    else if(misses.length)failureDifferences[format].push({id,index,
      failedRuns:misses.map(({project,run})=>({project,run}))});
  }
  if(failureDifferences[format].length)console.warn(format,'has different completed inputs. Compare completion before elapsed times.');
}
for(const [project,{version,labels,svg,png}] of Object.entries(report))
  console.log(project,version,labels.correct,svg.medianMs,png.medianMs);
const {executable,...environment}=firstTime.environment;
const referenceRejected=Object.keys(firstTime.corpus.referenceRejected);
const result={projects:report,drawing:firstDraw.plan.inputsSha256,davebench:firstTime.plan.inputsSha256,
  drawingProfile:firstDraw.assessmentProfiles.svg,environment,commit,attempted:sources.length,
  referenceAccepted:sources.length-referenceRejected.length,referenceRejected,
  method:firstTime.method,rankingRule:firstTime.rankingRule,failed,failureDifferences};
// Let Trident itself apply its completion and range-overlap policy.
// Use the exact model file from the source revision of these campaigns.
if(trident){
  const path=join(trident,'unified','davebench-model.ts');
  const digest=hash(readFileSync(path));
  assert.equal(digest,'c223f39c287a8631675659f3612c98d0b4d998f88df3ab66e586907daf76f9bb');
  const {davebenchRankings,davebenchRankingRule}=await import(pathToFileURL(path));
  assert.deepEqual(davebenchRankingRule,result.rankingRule);
  const rankings=davebenchRankings(timingRuns,sources.length);
  assert.deepEqual(rankings.unranked,[]);
  for(const format of formats){
    assert.equal(rankings[format].length,projects.length);
    for(const row of rankings[format]){
      const recorded=report[row.project][format];
      assert.equal(recorded.medianMs,row.medianTotalMs);
      assert.equal(Math.min(...recorded.completedByRun),row.completed);
      recorded.rank=row.rank;
      recorded.rangeMs=row.totalMsRange;
    }
  }
  result.rankingModelSha256=digest;
}
mkdirSync('dist',{recursive:true});
writeFileSync('dist/trident-ports.json',JSON.stringify(result,null,2)+'\n');
