// Compare complete, single-project Trident SVG runs. All input directories
// are read-only. Structure diagnostics are independent of the label score.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {hash} from '../tests/contract.mjs';

const args=process.argv.slice(2);
assert.ok(args.length===4||args.length===6,'Expected Pele, Siren and optional previous Siren draw/ and structure/ pairs');
const sha=/^[a-f0-9]{64}$/;
const labelStates=['correct','incorrect','unknown','renderer-failure','invalid-format','unrun'];
const structureStates=['passed','failed','unassessed','not-applicable'];
const axes=['labels','topology','layout'];
const digest=value=>hash(JSON.stringify(value));
function results(dir) {
  const bytes=readFileSync(join(dir,'results.json'));
  const data=JSON.parse(bytes);
  assert.equal(data.state,'complete','Incomplete Trident run');
  return {data,sha256:hash(bytes)};
}

function load(project,drawDir,structureDir) {
  const {data:draw,sha256:drawingSha256}=results(drawDir);
  const {data:structure,sha256:structureSha256}=results(structureDir);
  assert.equal(draw.benchmark,'Drawing Correctness');
  assert.equal(structure.benchmark,'Rendered structure');
  assert.deepEqual(draw.blocked,[]);
  assert.deepEqual(draw.corpus,structure.corpus);
  assert.deepEqual(structure.collection,{startedAt:draw.startedAt,finishedAt:draw.updatedAt});
  const {protocol,lanes,cases,rounds,inputsSha256,scope,identity}=draw.plan;
  assert.equal(protocol,'campaign-plan-v1');
  assert.equal(rounds,1);
  assert.equal(lanes.length,1);
  assert.match(inputsSha256,sha);
  assert.match(draw.corpus.contractSha256,sha);
  // Mirror Trident unified/campaign-plan.ts, including the field order.
  assert.equal(identity,digest({lanes,cases,rounds,inputsSha256,scope}),'Campaign identity mismatch');
  const {version,operand}=lanes[0];
  assert.equal(lanes[0].project,project);
  assert.equal(lanes[0].format,'svg');
  assert.match(operand.sha256,sha);
  if (operand.revision) assert.match(operand.revision,/^[0-9a-f]{40,64}$/);
  const ids=new Set(cases);
  assert.ok(ids.size>0);
  assert.equal(ids.size,cases.length);
  assert.equal(ids.size,draw.corpus.cases);
  assert.deepEqual(cases,draw.corpus.ids);
  function index(rows,output=false) {
    const map=new Map();
    for (const row of rows) {
      assert.equal(row.project,project);
      assert.equal(row.format,'svg');
      if (!output) assert.equal(row.version,version);
      assert.ok(ids.has(row.caseId) && !map.has(row.caseId),'Unknown or duplicate ID '+row.caseId);
      map.set(row.caseId,row);
    }
    if (!output) assert.equal(map.size,ids.size,'Missing observations');
    return map;
  }
  const labels=index(draw.rows),observations=index(structure.rows),outputs=index(draw.outputs,true);
  const rows=new Map(),timeouts=[];
  for (const id of ids) {
    const label=labels.get(id),obs=observations.get(id),out=outputs.get(id);
    // Failed producers have no drawing or per-row source hash. They still
    // belong to the paired campaign and must remain in the denominator.
    for(const [phase,record] of [['drawing',label],['structure',obs]]){
      // Drawing Correctness records one deadline, Rendered structure a list.
      const deadlines=record.timeouts??(record.timeout?[record.timeout]:[]);
      for(const {stage,budgetMs,elapsedMs} of deadlines){
        assert.ok(typeof stage==='string' && budgetMs>0 && elapsedMs>=0,id);
        timeouts.push({id,phase,stage,budgetMs,elapsedMs});
      }
    }
    assert.equal(obs.producerStatus,label.status,id);
    assert.equal(obs.sourceSha256,out?.sourceSha256,id);
    assert.equal(obs.outputSha256,out?.outputSha256,id);
    assert.equal(!!out,['correct','incorrect','unknown'].includes(label.status),'Missing or unexpected drawing '+id);
    if (out) {
      assert.match(out.outputSha256,sha);
      assert.match(out.sourceSha256,sha);
      assert.match(id,/^(drawing|regression):[a-f0-9]{16}$/);
      assert.equal(id.split(':')[1],out.sourceSha256.slice(0,16));
      const svg=gunzipSync(readFileSync(join(drawDir,'outputs',out.outputSha256+'.gz')));
      assert.equal(hash(svg),out.outputSha256,'Retained SVG mismatch '+id);
      assert.match(svg.toString('utf8'),/<svg[\s>]/,id);
    }
    rows.set(id,{labels:label.status,topology:obs.topology.status,layout:obs.layout.status,
      source:out?.sourceSha256,svg:out?.outputSha256});
  }
  assert.equal(structure.results.length,1);
  const summary=structure.results[0];
  assert.equal(summary.project,project);
  assert.equal(summary.version,version);
  assert.equal(summary.format,'svg');
  const counts={};
  for (const axis of axes) {
    const states=axis==='labels'?labelStates:structureStates;
    const totals=Object.fromEntries(states.map(state=>[state,0]));
    for (const row of rows.values()) {
      assert.ok(states.includes(row[axis]),'Unknown '+axis+' verdict');
      totals[row[axis]]++;
    }
    if (axis!=='labels') assert.deepEqual(totals,summary[axis],'Stale '+axis+' summary');
    counts[axis]=totals;
  }
  // Whole collection windows include launch/observation overhead. Only
  // DaveBench reports render timings.
  const window=(start,end)=>{
    const elapsedMs=Date.parse(end)-Date.parse(start);
    assert.ok(Number.isFinite(elapsedMs)&&elapsedMs>=0);
    return {start,end,elapsedMs};
  };
  const collection={drawing:window(draw.startedAt,draw.updatedAt),structure:window(structure.startedAt,structure.assessedAt)};
  return {draw,structure,rows,report:{project,version,revision:operand.revision,artifactSha256:operand.sha256,collection,
    planSha256:identity,drawingSha256,structureSha256,retained:outputs.size,timeouts,...counts}};
}

const pele=load('obsidianmd/pele',args[0],args[1]);
const siren=load('adewale/siren',args[2],args[3]);
for (const key of ['corpus','assessmentPolicy','assessmentProfiles','assessmentEnvironments','observerChecks','observerSources']) {
  assert.deepEqual(pele.draw[key],siren.draw[key],'Unmatched '+key);
}
for (const key of ['profile','qualification','observerSources','runtime']) {
  assert.deepEqual(pele.structure[key],siren.structure[key],'Unmatched structure '+key);
}
const {plan,corpus,assessmentPolicy,assessmentProfiles}=pele.draw;
assert.equal(plan.inputsSha256,siren.draw.plan.inputsSha256);
const deltas={labels:[],topology:[],layout:[]};
const svg={identical:0,different:[],peleOnly:[],sirenOnly:[],neither:[]};
const issues={pele:{},siren:{}};
for (const id of corpus.ids) {
  const a=pele.rows.get(id),b=siren.rows.get(id);
  if (a.svg && b.svg) {
    assert.equal(a.source,b.source,'Unmatched source '+id);
    if (a.svg===b.svg) svg.identical++;
    else svg.different.push(id);
  } else svg[a.svg?'peleOnly':b.svg?'sirenOnly':'neither'].push(id);
  for (const axis of axes) {
    if (a[axis]!==b[axis]) deltas[axis].push({id,pele:a[axis],siren:b[axis]});
    for (const [name,row] of [['pele',a],['siren',b]]) {
      if (axis==='labels'?row.labels!=='correct':row[axis]==='failed') {
        (issues[name][axis]??=[]).push({id,status:row[axis]});
      }
    }
  }
}
const {node,bun,chromium,platform}=pele.structure.runtime;
const report={benchmark:'Trident Drawing Correctness',format:'svg',cases:corpus.cases,
  contractSha256:corpus.contractSha256,inputsSha256:plan.inputsSha256,
  labelsPolicy:assessmentPolicy,labelsProfileSha256:assessmentProfiles.svg,
  structureProfile:pele.structure.profile,runtime:{node,bun,chromium,platform},
  pele:pele.report,siren:siren.report,deltas,issues,svg};
// An earlier capture can distinguish changed bytes from a deadline on
// the same SVG. Keep the new verdict even when an old observation passed.
if(args.length===6){
  const previous=load('adewale/siren',args[4],args[5]);
  for(const key of ['corpus','assessmentPolicy','assessmentProfiles','assessmentEnvironments','observerChecks','observerSources']){
    assert.deepEqual(previous.draw[key],siren.draw[key],key);
  }
  const {revision,drawingSha256,structureSha256}=previous.report;
  const summary={revision,drawingSha256,structureSha256,identical:0,different:[],neither:[],labelChanges:[]};
  for(const [id,row] of siren.rows){
    const old=previous.rows.get(id);
    if(old.svg&&row.svg)assert.equal(old.source,row.source,id);
    if(!old.svg&&!row.svg)summary.neither.push(id);
    else if(old.svg===row.svg)summary.identical++;
    else summary.different.push(id);
    if(old.labels!==row.labels)summary.labelChanges.push({id,previous:old.labels,current:row.labels,
      previousSha256:old.svg,currentSha256:row.svg});
  }
  report.previousSiren=summary;
}
for(const {project,timeouts} of [report.pele,report.siren]){
  if(timeouts.length)console.warn(project,'observer timeouts',timeouts);
}
const file='dist/drawing.json';
const text=JSON.stringify(report,null,2)+'\n';
mkdirSync('dist',{recursive:true});
if (existsSync(file)) assert.equal(readFileSync(file,'utf8'),text,'A different dist/drawing.json already exists');
else writeFileSync(file,text,{flag:'wx'});
for (const axis of axes) {
  console.log(axis,'•',deltas[axis].length,'changed verdicts');
  console.table({pele:report.pele[axis],siren:report.siren[axis]});
}
console.log(svg.identical,'identical SVGs,',svg.different.length,'different,',corpus.cases-svg.identical-svg.different.length,'without paired output');
