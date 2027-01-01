// Matched experiment on all pinned Pele flowchart docs. Run from a built
// Siren checkout with the previous dist/index.js as the argument. No timers
// include imports, engine startup, fixture generation or hash checks.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {cpus} from 'node:os';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {checkout} from '../tools/checkout.mjs';
const script=import.meta.filename;
const read=file=>JSON.parse(readFileSync(file));
const digest=data=>hash(JSON.stringify(data));
const fixtures=()=>read(resolve(checkout,'tests/corpus/flowchart-docs.json'));
const now=1768478400000;
const arms=['previous','source','shared'];
const modes=['parse','fresh','parsed','edit'];
const median=xs=>{
  const a=xs.toSorted((x,y)=>x-y);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
};
async function worker(){
  const {rows,arm,file,sha,seed}=read(0);
  const bytes=readFileSync(file);
  assert.equal(hash(bytes),sha);
  // Use identical loading in every arm. The source control disables just
  // the graph projection. Both paths run the same new Blood binary.
  const code=arm==='source'?Buffer.concat([bytes,Buffer.from('\nflowFields=()=>undefined;')]):bytes;
  const api=await import('data:text/javascript;base64,'+code.toString('base64'));
  // A non-default input budget disables source validation and drawing
  // cache hits. Each fresh call must run the full public grammar.
  const opts={now,limit:50001};
  const models=rows.map(r=>api.parse(r.source));
  const edit=rows.map(r=>api.parse(r.source));
  const render=r=>api.render(r.source,opts).svg;
  const tasks={
    parse:r=>api.parse(r.source),
    fresh:render,
    parsed:(r,i)=>api.render(models[i],opts).svg,
    edit:(r,i,pass)=>{
      edit[i].title='Run '+(pass%2);
      return api.render(edit[i],opts).svg;
    }
  };
  let state=seed;
  const times=Object.fromEntries(modes.map(k=>[k,[]]));
  const changes=[];
  for(let pass=0;pass<11;pass++){
    const indices=rows.map((_,i)=>i);
    for(let i=indices.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=state%(i+1);
      [indices[i],indices[j]]=[indices[j],indices[i]];
    }
    for(const mode of modes){
      const out=new Array(rows.length),run=tasks[mode];
      const start=process.hrtime.bigint();
      for(const i of indices)out[i]=run(rows[i],i,pass);
      times[mode].push(Number(process.hrtime.bigint()-start)/1e6);
      if(mode==='parse'){
        for(const m of out)assert.equal(m.type,'flowchart');
      } else if(mode==='edit')changes.push(digest(out));
      else for(const [i,r] of rows.entries())assert.equal(hash(out[i]),r.svg,r.id);
    }
  }
  process.stdout.write(JSON.stringify({times,changes}));
}
function summarize(report){
  assert.equal(report.driver,hash(readFileSync(script)));
  assert.equal(report.rounds.length,12);
  assert.equal(report.cases,114);
  assert.equal(report.now,now);
  const orders=new Map();
  for(const [i,round] of report.rounds.entries()){
    assert.equal(round.seed,24272+i);
    assert.deepEqual(round.order.toSorted(),arms.toSorted());
    const key=round.order.join(',');
    orders.set(key,(orders.get(key)??0)+1);
  }
  assert.equal(orders.size,6);
  for(const count of orders.values())assert.equal(count,2);
  const result={};
  for(const mode of modes){
    const runs=Object.fromEntries(arms.map(k=>[k,[]]));
    for(const round of report.rounds){
      for(const key of arms){
        const {times,changes}=round[key];
        assert.deepEqual(changes,round.previous.changes);
        assert.equal(changes.length,11);
        assert.notEqual(changes[0],changes[1]);
        assert.equal(times[mode].length,11);
        assert.ok(times[mode].every(n=>Number.isFinite(n)&&n>0));
        runs[key].push(median(times[mode].slice(3)));
      }
    }
    result[mode]=Object.fromEntries(arms.map(k=>[k,median(runs[k])]));
    for(const k of ['previous','source']){
      result[mode]['winsVs_'+k]=runs.shared.filter((n,i)=>n<runs[k][i]).length;
    }
  }
  return result;
}
if(process.argv[2]==='--worker')await worker();
else if(process.argv[2]==='--check'){
  const folder='docs/data/performance/shared/';
  const report=read(folder+'flow-transfer.json');
  assert.equal(report.previous,read('docs/data/performance/four/replay.json').moduleHash);
  assert.equal(report.shared,read(folder+'replay.json').moduleHash);
  assert.deepEqual(report.summary,summarize(report));
  console.table(report.summary);
}else{
  const previous=resolve(process.argv[2]),shared=resolve('dist/index.js');
  const sources=fixtures();
  const rows=read('dist/corpus.json').records.filter(r=>r.id.startsWith('flowchart-')).map(({id,actual},i)=>{
    const source=sources[i];
    assert.equal(id,'flowchart-'+i+'-'+hash(source).slice(0,12));
    return {id,source,svg:actual};
  });
  assert.equal(rows.length,sources.length);
  const report={driver:hash(readFileSync(script)),node:process.version,cpu:cpus()[0].model,
    now,cases:rows.length,corpus:digest(rows),previous:hash(readFileSync(previous)),
    shared:hash(readFileSync(shared)),rounds:[]};
  for(let i=0;i<12;i++){
    const offset=(i>>1)%arms.length;
    const order=arms.slice(offset).concat(arms.slice(0,offset));
    if(i%2)order.reverse();
    const round={seed:24272+i,order};
    for(const arm of order){
      const file=arm==='previous'?previous:shared;
      const sha=arm==='previous'?report.previous:report.shared;
      round[arm]=JSON.parse(execFileSync(process.execPath,[script,'--worker'],{
        input:JSON.stringify({rows,seed:round.seed,arm,file,sha}),maxBuffer:16*1024*1024
      }));
    }
    report.rounds.push(round);
  }
  report.summary=summarize(report);
  writeFileSync('dist/flow-transfer.json',JSON.stringify(report,null,2)+'\n');
  console.table(report.summary);
}
