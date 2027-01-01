import {addonAssets} from './addon-assets.mjs';
// End-to-end synchronous API calls in one fresh process per engine and
// pair. The parent validates the complete workload and the child verifies
// the exact module, sources and SVG digests before starting its timer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {cpus,arch,platform} from 'node:os';
import {gzipSync} from 'node:zlib';
import {hash} from '../tests/contract.mjs';

const median=values=>{
  const ordered=values.toSorted((a,b)=>a-b);
  return (ordered[(ordered.length-1)>>1]+ordered[ordered.length>>1])/2;
};
const warmups=4,batches=7,pairs=6;
if(process.argv[2]==='--worker'){
  const {file,digest,rows,seed,customLimit,library}=JSON.parse(readFileSync(0,'utf8'));
  assert.equal(hash(readFileSync(file)),digest);
  if(library)assert.equal(hash(readFileSync(library.file)),library.digest);
  const {render}=await import(new URL('../'+file,import.meta.url));
  // A non-default parser budget deliberately bypasses Siren's validation
  // map. Both engines receive the same budget and must return the same SVGs.
  const options={now:Date.UTC(2026,0,15,12),...(customLimit?{limit:50001}:{})};
  let length=0;
  for(const {source,svg,id} of rows){
    const result=render(source,options).svg;
    assert.equal(hash(result),svg,id);
    length+=result.length;
  }
  const times=[];
  let state=seed;
  for(let r=0;r<warmups+batches;r++){
    const list=rows.map(row=>row.source);
    for(let i=list.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=state%(i+1);
      [list[i],list[j]]=[list[j],list[i]];
    }
    let n=0;
    const start=process.hrtime.bigint();
    for(const source of list)n+=render(source,options).svg.length;
    const ms=Number(process.hrtime.bigint()-start)/1e6;
    assert.equal(n,length);
    if(r>=warmups)times.push(ms);
  }
  process.stdout.write(JSON.stringify({times,median:median(times)}));
}else{
  const customLimit=process.argv.includes('--custom-limit');
  const {cases,...meta}=(await import('./inputs.mjs')).inputs();
  const files={pele:'node_modules/pele/dist/pele.js',siren:'dist/index.js'};
  if(process.argv.includes('--addon'))files.native='dist/native.js';
  const modules={},rounds=[];
  const different=cases.filter(c=>c.pele.svg!==c.siren.svg).map(c=>c.id);
  for(const [name,file] of Object.entries(files)){
    const bytes=readFileSync(file);
    modules[name]={file,bytes:bytes.length,gzip9:gzipSync(bytes,{level:9}).length,digest:hash(bytes)};
  }
  if(files.native){
    const {node,wasm}=addonAssets();
    modules.native.fallback=wasm;
    const binary=readFileSync(node.file);
    modules.native.library={...node,bytes:binary.length,gzip9:gzipSync(binary,{level:9}).length};
  }
  for(let i=0;i<pairs;i++){
    const order=Object.keys(files);
    // With three engines, reversing alone leaves the standard module
    // permanently in the middle. Cover all six permutations while still
    // alternating Pele and the standard Siren build within each pair.
    if(files.native){
      order.pop();
      order.splice(2-(i>>1),0,'native');
    }
    if(i%2)order.reverse();
    const seed=424242+i,round={seed,order};
    for(const name of order){
      const rows=cases.map(c=>({id:c.id,source:c.source,svg:hash(c[name==='native'?'siren':name].svg)}));
      const input=JSON.stringify({...modules[name],rows,seed,customLimit});
      round[name]=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--worker'],{input}));
    }
    rounds.push(round);
  }
  if(files.native)assert.equal(new Set(rounds.map(r=>r.order.join('/'))).size,6);
  const medianMs=Object.fromEntries(Object.keys(files).map(name=>[name,median(rounds.map(r=>r[name].median))]));
  const report={...meta,options:customLimit?{limit:50001}:{},platform:platform()+' '+arch(),cpu:cpus()[0].model,modules,cases:cases.length,
    different,corpus:hash(JSON.stringify(cases.map(c=>[c.id,c.source]))),warmups,batches,pairs,rounds,medianMs};
  writeFileSync(customLimit?'dist/custom-limit.json':'dist/isolated.json',JSON.stringify(report,null,2)+'\n');
  console.log({medianMs,different});
}
