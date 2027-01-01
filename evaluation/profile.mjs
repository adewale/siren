// CPU and wall clocks both matter on a shared machine. Compare equivalent
// drawing work with identical per-round order, no cache of rendered SVGs.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {documents} from '../tests/edits.mjs';
import {hash} from '../tests/contract.mjs';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
verifyCheckout();
const paths={pele:'node_modules/pele/dist/pele.js',siren:'dist/index.js'};
const before=process.argv.slice(2).find(v=>v!=='--matched');
if(before)paths.before=before;
const median=values=>{
  const sorted=values.toSorted((a,b)=>a-b);
  return (sorted[Math.floor((values.length-1)/2)]+sorted[Math.floor(values.length/2)])/2;
};
const cpu=()=>{const {user,system}=process.threadCpuUsage();return (user+system)/1000};
const options={now:Date.UTC(2026,0,15,12)};
const selected=process.argv.includes('--matched')?(await import('./inputs.mjs')).matchedInputs():null;
const rows=(selected?.cases??documents()).map(({source})=>source);
const engines={},artifacts={},rounds=[],modes=['pele','siren'];
for(const [name,file] of Object.entries(paths)){
  const bytes=readFileSync(file);
  artifacts[name]={sha256:hash(bytes),bytes:bytes.length,gzip9:gzipSync(bytes,{level:9}).length};
  engines[name]=await import(pathToFileURL(resolve(file)));
}
if(engines.before)modes.push('before');
for(const src of rows){
  const expected=engines.pele.render(src,options);
  for(const mode of modes.slice(1))assert.deepEqual(engines[mode].render(src,options),expected,mode+' output differs');
}
// Measure the separate Blood factory as a diagnostic control. It has
// no JS grammar, provider registry or equivalent malformed-input contract.
const raw=engines.siren.createSiren(readFileSync('dist/siren-web.wasm'));
const models=rows.map(src=>engines.pele.parse(src,options));
const candidates=rows.map(src=>engines.siren.parse(src,options));
for(const [i,model] of models.entries()) {
  const expected=engines.pele.render(rows[i],options);
  assert.deepEqual(engines.pele.render(model,options),expected);
  assert.deepEqual(engines.siren.render(candidates[i],options),expected);
  assert.deepEqual(raw.render(rows[i],options),expected);
}

let consumed=0;
const calls={
  pele:i=>engines.pele.render(rows[i],options).svg.length,
  siren:i=>engines.siren.render(rows[i],options).svg.length,
  before:i=>engines.before.render(rows[i],options).svg.length,
  redetect:i=>{
    // Approximate the redundant second type lookup in the old binding.
    const n=engines.siren.render(rows[i],options).svg.length;
    return n+engines.siren.detectType(rows[i]).length;
  },
  sirenParse:i=>engines.siren.parse(rows[i],options).type.length,
  sirenDraw:i=>engines.siren.render(candidates[i],options).svg.length,
  bloodFactory:i=>raw.render(rows[i],options).svg.length,
  parse:i=>engines.pele.parse(rows[i],options).type.length,
  draw:i=>engines.pele.render(models[i],options).svg.length
};
modes.push('parse','draw','sirenParse','sirenDraw','bloodFactory','redetect');
for(let round=-3;round<12;round++){
  const sequence=rows.map((_,i)=>i);
  let seed=424242+round;
  for(let i=sequence.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=seed%(i+1);
    [sequence[i],sequence[j]]=[sequence[j],sequence[i]];
  }
  const order=modes.slice();
  for(let i=0;i<(round+3)%order.length;i++)order.push(order.shift());
  if(round%2)order.reverse();
  const rec={order};
  for(const name of order){
    const fn=calls[name],start=performance.now(),begin=cpu();
    for(const i of sequence)consumed+=fn(i);
    rec[name]={cpuMs:cpu()-begin,wallMs:performance.now()-start};
  }
  if(round>=0)rounds.push(rec);
}
assert.ok(consumed>0);
const summary={};
for(const name of modes){
  summary[name]={};
  for(const field of ['cpuMs','wallMs'])summary[name][field]=median(rounds.map(r=>r[name][field]));
}
console.table(summary);
writeFileSync('dist/profile.json',JSON.stringify({reference:lock.commit,node:process.version,artifacts,excluded:selected?.excluded??[],inputs:rows.length,summary,rounds},null,2)+'\n');
