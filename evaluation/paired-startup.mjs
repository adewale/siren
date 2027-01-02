// Measure public entries in new processes. Keep setup, source I/O and
// digest checks outside the timed import and first draw.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {checkout,verifyCheckout} from '../tools/checkout.mjs';
import {hash} from '../tests/contract.mjs';

const read=path=>JSON.parse(readFileSync(path));
const now=1768478400000;
if(process.argv[2]==='--worker'){
  const {source,svg,path}=read(0);
  const url=pathToFileURL(path);
  const start=performance.now();
  const api=await import(url.href);
  const ready=performance.now();
  const result=api.render(source,{now});
  const drawn=performance.now();
  assert.equal(hash(result.svg),svg);
  console.log(JSON.stringify({import:ready-start,draw:drawn-ready,total:drawn-start}));
}else{
  const [, ,out,previous,current='dist']=process.argv;
  assert.ok(previous,'Usage: node evaluation/paired-startup.mjs report.json old-dist [new-dist]');
  verifyCheckout();
  const {id,actual:svg}=read('dist/corpus.json').records[0];
  const source=read(resolve(checkout,'tests/corpus/agentflow-docs.json'))[0];
  assert.equal(id,'agentflow-0-'+hash(source).slice(0,12));
  const arms={previous,current};
  const size={};
  for(const [name,dir] of Object.entries(arms)){
    size[name]={};
    for(const file of ['index.js','node.js','browser.js','siren-web.wasm']){
      const bytes=readFileSync(resolve(dir,file));
      size[name][file]={sha256:hash(bytes),bytes:bytes.length,gzip9:gzipSync(bytes,{level:9}).length};
    }
  }
  const modules=['index.js','node.js'];
  const rounds=[];
  const median=list=>{
    const v=list.toSorted((a,b)=>a-b);
    return (v[v.length/2-1]+v[v.length/2])/2;
  };
  for(let i=0;i<32;i++){
    const round={};
    for(const file of i%4<2?modules:modules.toReversed()){
      const pair=round[file]={};
      const names=Object.keys(arms);
      for(const name of i%2?names.toReversed():names){
        const input=JSON.stringify({path:resolve(arms[name],file),source,svg});
        pair[name]=JSON.parse(execFileSync(process.execPath,[import.meta.filename,'--worker'],{input}));
      }
    }
    rounds.push(round);
  }
  const summary={};
  for(const file of modules){
    const stages=summary[file]={};
    for(const stage of ['import','draw','total']){
      const times=name=>rounds.map(r=>r[file][name][stage]);
      const ratios=rounds.map(r=>r[file].current[stage]/r[file].previous[stage]);
      stages[stage]={previousMs:median(times('previous')),currentMs:median(times('current')),
        pairedRatio:median(ratios),wins:ratios.filter(r=>r<1).length};
    }
    console.log(file,stages);
  }
  const report={driver:hash(readFileSync(import.meta.filename)),node:process.version,cpu:cpus()[0].model,
    id,svg,now,size,summary,rounds};
  writeFileSync(out,JSON.stringify(report,null,2)+'\n');
}
