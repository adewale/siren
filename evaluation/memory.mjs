import {addonAssets} from './addon-assets.mjs';
// Fresh Node processes isolate the allocator, compiler and live JS graph.
// Report RSS as well as external, ArrayBuffer and linear memory. They
// overlap. Never add them together or treat JS heap as the entire process.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {hash} from '../tests/contract.mjs';
import {verifyCheckout} from '../tools/checkout.mjs';

if(process.argv[2]==='--measure'){
  const {sources,file}=JSON.parse(readFileSync(0,'utf8'));
  const collect=()=>{global.gc();global.gc();return process.memoryUsage()};
  // Observe allocated pages separately. No references to dead instances
  // are retained, and the renderer under test is the packaged JS module.
  let memory,initialLinear=null;
  const Native=WebAssembly.Instance;
  WebAssembly.Instance=class extends Native {
    constructor(...args){
      super(...args);
      const mem=this.exports.memory;
      if(mem) {
        initialLinear??=mem.buffer.byteLength;
        memory=new WeakRef(mem);
      }
    }
  };
  const base=collect();
  const start=performance.now();
  const {render}=await import(pathToFileURL(file));
  const imported=performance.now();
  const first=render(sources[0],{now:Date.UTC(2026,0,15,12)});
  const firstMs=performance.now()-start;
  const loaded=collect();
  let total=first.svg.length;
  for(let round=0;round<3;round++)for(const source of sources)total+=render(source,{now:Date.UTC(2026,0,15,12)}).svg.length;
  const warm=collect();
  const warmLinear=memory?.deref()?.buffer.byteLength??null;
  const maxRSS=process.resourceUsage().maxRSS*1024;
  process.stdout.write(JSON.stringify({importMs:imported-start,firstMs,base,loaded,warm,maxRSS,total,initialLinear,warmLinear}));
} else {
  verifyCheckout();
  const {documents}=await import("../tests/edits.mjs");
  const selected=process.argv.includes('--matched')?(await import('./inputs.mjs')).matchedInputs():null;
  const sources=(selected?.cases??documents()).map(r=>r.source);
  const paths={pele:'node_modules/pele/dist/pele.js',siren:'dist/index.js'};
  if(process.argv.includes('--node'))paths.split='dist/node.js';
  if(process.argv.includes('--addon'))paths.native='dist/native.js';
  const before=process.argv.slice(2).find(v=>!v.startsWith('--'));
  if(before)paths.before=before;
  const median=list=>list.toSorted((a,b)=>a-b)[list.length>>1];
  const report={node:process.version,excluded:selected?.excluded??[],cases:sources.length,passes:3,versions:{},runs:{},summary:{}};
  if(paths.native)report.versions.addon=addonAssets().node.digest;
  if(paths.split||paths.native)report.versions.wasm=hash(readFileSync('dist/siren-web.wasm'));
  for(const [name,file] of Object.entries(paths)){
    report.versions[name]=hash(readFileSync(file));
    report.runs[name]=[];
  }
  for(let i=0;i<5;i++){
    const order=Object.keys(paths);
    if(i%2)order.reverse();
    for(const name of order){
      const input=JSON.stringify({file:resolve(paths[name]),sources});
      const row=JSON.parse(execFileSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'--measure'],{input}));
      report.runs[name].push(row);
    }
  }
  for(const [name,rows] of Object.entries(report.runs)){
    if(rows.some(r=>r.total!==report.runs.pele[0].total))throw Error(name+' drew different output lengths');
    const delta=key=>median(rows.map(r=>r.warm[key]-r.base[key]));
    report.summary[name]={importMs:median(rows.map(r=>r.importMs)),firstMs:median(rows.map(r=>r.firstMs)),
      retainedHeap:delta('heapUsed'),retainedExternal:delta('external'),retainedRSS:delta('rss'),
      peakRSS:median(rows.map(r=>r.maxRSS)),initialLinear:median(rows.map(r=>r.initialLinear)),
      warmLinear:median(rows.map(r=>r.warmLinear))};
  }
  console.table(report.summary);
  writeFileSync('dist/memory.json',JSON.stringify(report,null,2)+'\n');
}
