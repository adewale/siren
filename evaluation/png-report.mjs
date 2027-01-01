// Aggregate only a complete, paired campaign. Timings are observations,
// never pass/fail thresholds. See docs/PNG.md for attribution boundaries.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const corpus=read('../tests/corpora/trident.jsonl');
const inputs=corpus.toString().trimEnd().split('\n').map(s=>JSON.parse(s));
const official=JSON.parse(read('../docs/data/performance/seven/trident-ports.json'));
const siren=official.projects['adewale/siren'];
const stages=['svg','xml','serialize','decode','context','draw','readback','encodeWait'];
const clock=1768478400000;
const digits=/^[0-9a-f]{64}$/;
const rounded=n=>Number(n.toFixed(2));
const sum=a=>a.reduce((x,y)=>x+y,0);
const median=items=>{
  const a=items.toSorted((x,y)=>x-y);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
};
const failed=new Set(official.failed.png);

export function load(path){
  const file=readFileSync(path);
  return JSON.parse(path.endsWith('.gz')?gunzipSync(file):file);
}

// The diagnostic collector can evaluate an unpublished build. For a
// published comparison require the identity from the separate timing run.
export function published(data,project,archive){
  assert.deepEqual([data.candidate,data.siren,data.module,data.archive,data.baseline],
    [true,project.operand.revision,project.operand.sha256,archive,project.timeSha256]);
  return summarize(data);
}

export function summarize(data){
  assert.equal(data.diagnostic,true);
  if(data.candidate){
    assert.match(data.siren,/^[0-9a-f]{40}$/);
    for(const key of ['archive','module','bundle','baseline'])assert.match(data[key],digits);
    assert.equal(data.collector,hash(read('png-profile.mjs')));
  }else{
    // The original capture predates support for a second local candidate.
    const first='cc476f35b81e69399cf01cb6a8ca2f3f1d896c5ccc797748b6ee66f667529e65';
    assert.ok(data.collector===first || data.collector===hash(read('png-profile.mjs')));
    assert.equal(data.baseline,siren.timeSha256);
    assert.equal(data.siren,siren.operand.revision);
    assert.equal(data.module,siren.operand.sha256);
    assert.equal(data.bundle,'e864e0e0fbfbd7f45319be0be9ed4e4293a5f2274c03d0b6896de899f0fc3b3c');
  }
  assert.equal(data.inputs,official.davebench);
  assert.equal(data.corpus,hash(corpus));
  assert.equal(data.revision,'2e0df3ef766f06a89a5445261f6981f31126c92a');
  assert.deepEqual(data.environment,{bun:official.environment.version,timezone:'UTC',chromium:official.environment.chromium});
  assert.equal(data.clock,clock);
  assert.equal(data.warmup,30);
  assert.equal(data.occurrences,inputs.length);
  assert.equal(data.proofs.length,inputs.length);
  const digest=hash(JSON.stringify(data.proofs));
  assert.equal(digest,'511d16d8e781c26e8551880c21206b796a1ae59bbcf9735e18902f6821ae1ff1');
  let pngBytes=0,pixels=0;
  assert.equal(Object.keys(data.failures).length,failed.size);
  for(const [i,proof] of data.proofs.entries()){
    if(failed.has(i)){
      assert.equal(proof.length,1);
      assert.equal('error: '+proof[0].replace(/\d+/g,'N'),data.failures[inputs[i].id]);
    }else{
      assert.equal(proof.length,5);
      assert.ok(digits.test(proof[0])&&digits.test(proof[1]));
      assert.ok(proof.slice(2).every(n=>Number.isSafeInteger(n)&&n>0));
      pngBytes+=proof[2];
      pixels+=proof[3]*proof[4];
    }
  }
  // Classify by source encounters, never by an assumed cache hit. Every
  // mode warms the first 30 inputs in the same order before the full pass.
  const seen=new Set(inputs.slice(0,data.warmup).map(row=>row.source));
  const groups={first:[],adjacent:[],later:[]};
  for(const [i,{source}] of inputs.entries()){
    const group=inputs[i-1]?.source===source?'adjacent':seen.has(source)?'later':'first';
    if(!failed.has(i))groups[group].push(i);
    seen.add(source);
  }
  const encounters={};
  for(const [group,indices] of Object.entries(groups)){
    const times=data.rounds.filter(r=>r.mode==='profile').map(r=>sum(indices.map(i=>r.times[i][0])));
    encounters[group]={count:indices.length,svgMs:rounded(median(times))};
  }
  const modes=['profile','replay','readback'];
  assert.ok(data.rounds.length>1 && (data.rounds.length-1)%3===0);
  const totals=data.rounds.map(({mode,digest:actual,elapsed,times},r)=>{
    assert.equal(mode,r===0?'control':modes[(r-1+Math.floor((r-1)/3))%3]);
    assert.equal(actual,digest,'PNG or SVG outcome drift');
    assert.equal(times.length,inputs.length);
    const out={mode,total:elapsed,failed:0};
    for(const [i,t] of times.entries()){
      assert.equal(t.length,mode==='control'||failed.has(i)?1:stages.length);
      assert.ok(t.every(n=>Number.isFinite(n)&&n>=0));
      if(failed.has(i))out.failed+=t[0];
      else if(mode!=='control')stages.forEach((k,j)=>out[k]=(out[k]??0)+t[j]);
    }
    assert.ok(elapsed>0 && Math.abs(sum(times.flat())-elapsed)<1e-5,'Stage times do not balance');
    if(mode!=='control'){
      out.conversion=elapsed-out.svg-out.failed;
      out.svgPercent=100*out.svg/elapsed;
      // Hold all other work constant, including the 36 failed calls.
      out.ceiling=elapsed/(elapsed-out.svg);
      out.halfSavingPercent=out.svgPercent/2;
    }
    return out;
  });
  const summary={};
  for(const mode of modes){
    const rows=totals.filter(row=>row.mode===mode);
    const values=Object.keys(rows[0]).filter(k=>k!=='mode');
    summary[mode]=Object.fromEntries(values.map(k=>[k,rounded(median(rows.map(r=>r[k])))]));
  }
  const attempts=inputs.length;
  return {attempts,completed:attempts-failed.size,failed:failed.size,pngBytes,pixels,digest,encounters,summary,
    rounds:totals.map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,k==='mode'?v:rounded(v)])))};
}

if(import.meta.main)console.log(JSON.stringify(summarize(load(process.argv[2])),null,2));
