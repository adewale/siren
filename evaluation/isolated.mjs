import {addonAssets} from './addon-assets.mjs';
// End-to-end synchronous API calls in one fresh process per engine and
// pair. The parent validates the complete workload and the child verifies
// the exact module, sources and SVG digests before the throughput timer.
// The separate first-result timer includes import and the first public call.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';
import {cpus,arch,platform} from 'node:os';
import {gzipSync} from 'node:zlib';
import {hash} from '../tests/contract.mjs';

const median=values=>{
  const ordered=values.toSorted((a,b)=>a-b);
  return (ordered[(ordered.length-1)>>1]+ordered[ordered.length>>1])/2;
};
const withOndine=process.argv.includes('--ondine');
const compareBuilds=process.argv.includes('--previous');
const warmups=4,batches=7,pairs=compareBuilds?12:withOndine?8:6;
if(process.argv[2]==='--worker'){
  const {file,digest,rows,seed,customLimit,library}=JSON.parse(readFileSync(0,'utf8'));
  assert.equal(hash(readFileSync(file)),digest);
  if(library)assert.equal(hash(readFileSync(library.file)),library.digest);
  const start=process.hrtime.bigint();
  const {render}=await import(pathToFileURL(resolve(file)));
  // A non-default parser budget deliberately bypasses Siren's validation
  // map. Both engines receive the same budget and must return the same SVGs.
  const options={now:Date.UTC(2026,0,15,12),...(customLimit?{limit:50001}:{})};
  let length=0,firstMs;
  for(const {source,svg,id} of rows){
    const result=render(source,options).svg;
    firstMs??=Number(process.hrtime.bigint()-start)/1e6;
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
  process.stdout.write(JSON.stringify({firstMs,times,median:median(times)}));
}else{
  const customLimit=process.argv.includes('--custom-limit');
  const {cases,...meta}=(await import('./inputs.mjs')).inputs();
  const files={pele:'node_modules/pele/dist/pele.js',siren:'dist/index.js'};
  if(process.argv.includes('--addon'))files.native='dist/native.js';
  if(compareBuilds){
    assert.ok(withOndine && files.native,'--previous requires --addon --ondine');
    files.previous=resolve(process.argv[process.argv.indexOf('--previous')+1]);
    files.external='dist/node.js';
  }
  const modules={},rounds=[];
  let ondine,fast;
  if(withOndine){
    assert.ok(files.native && !customLimit,'Use --addon --ondine <comparison directory> with default budgets');
    const root=resolve(process.argv[process.argv.indexOf('--ondine')+1],'node_modules/ondine');
    assert.equal(JSON.parse(readFileSync(join(root,'package.json'))).version,'0.0.3');
    const binary=join(root,'dist/internal/all.fast.generated.wasm');
    const pin=JSON.parse(readFileSync('docs/data/performance/ports.json')).sizes.OndineSpeed;
    assert.equal(hash(readFileSync(binary)),pin.sha256);
    files.ondine=join(root,'dist/compiler/index.js');
    ondine=JSON.parse(readFileSync('dist/ports/documents-Ondine.json'));
    assert.deepEqual(ondine.map(row=>row.slice(0,3)),cases.map(c=>[c.id,hash(c.source),hash(c.pele.svg)]));
    fast={file:binary,digest:pin.sha256,bytes:pin.bytes,gzip9:pin.gzip};
  }
  // Only Pele and Siren target byte parity. Ondine intentionally changes the theme.
  const different=cases.filter(c=>c.pele.svg!==c.siren.svg).map(c=>c.id);
  for(const [name,file] of Object.entries(files)){
    const bytes=readFileSync(file);
    modules[name]={file,bytes:bytes.length,gzip9:gzipSync(bytes,{level:9}).length,digest:hash(bytes)};
  }
  if(withOndine)modules.ondine.library=fast;
  if(compareBuilds){
    const file='dist/siren-web.wasm';
    const binary=readFileSync(file);
    modules.external.library={file,digest:hash(binary),bytes:binary.length,gzip9:gzipSync(binary,{level:9}).length};
    const baseline=JSON.parse(readFileSync('docs/data/replay.json'));
    assert.equal(modules.previous.digest,baseline.moduleHash);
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
    if(withOndine){
      // Rotations and their reversals balance ordinal position.
      order.push(...order.splice(0,i>>1));
    }else if(files.native){
      order.pop();
      order.splice(2-(i>>1),0,'native');
    }
    if(i%2)order.reverse();
    const seed=424242+i,round={seed,order};
    for(const name of order){
      const rows=cases.map((c,j)=>({id:c.id,source:c.source,
        svg:name==='ondine'?ondine[j][3]:hash(c[name==='pele'?'pele':'siren'].svg)}));
      const input=JSON.stringify({...modules[name],rows,seed,customLimit});
      round[name]=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--worker'],{input}));
    }
    rounds.push(round);
  }
  if(files.native)assert.equal(new Set(rounds.map(r=>r.order.join('/'))).size,pairs);
  if(withOndine){
    modules.ondine.file='ondine/dist/compiler/index.js';
    modules.ondine.library.file='ondine/dist/internal/all.fast.generated.wasm';
  }
  if(compareBuilds)modules.previous.file='previous/index.js';
  const coldMs=Object.fromEntries(Object.keys(files).map(name=>[name,median(rounds.map(r=>r[name].firstMs))]));
  const medianMs=Object.fromEntries(Object.keys(files).map(name=>[name,median(rounds.map(r=>r[name].median))]));
  const report={...meta,...(compareBuilds?{driver:hash(readFileSync(fileURLToPath(import.meta.url)))}:{}),options:customLimit?{limit:50001}:{},platform:platform()+' '+arch(),cpu:cpus()[0].model,modules,cases:cases.length,
    different,corpus:hash(JSON.stringify(cases.map(c=>[c.id,c.source]))),warmups,batches,pairs,rounds,medianMs,coldMs};
  writeFileSync(compareBuilds?'dist/node-current.json':withOndine?'dist/node-ports.json':customLimit?'dist/custom-limit.json':'dist/isolated.json',JSON.stringify(report,null,2)+'\n');
  console.log({medianMs,coldMs,different});
}
