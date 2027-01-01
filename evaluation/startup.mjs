// Diagnostics only. Each worker uses an unmodified embedded module. Put
// clock reads around the actual Node loader and WASM calls. Keep these
// samples out of the official first-draw comparison (isolated.mjs).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {hash} from '../tests/contract.mjs';

const stages=['import','prepare','unpack','compile','host','instance','draw'];
const read=path=>JSON.parse(readFileSync(path));
function workerHooks(){
  const marks=[];
  const mark=name=>marks.push([name,process.hrtime.bigint()]);
  const load=process.getBuiltinModule;
  process.getBuiltinModule=function(name){
    if(name==='node:zlib')mark('prepare');
    return load(name);
  };
  for(const [key,before,after] of [['Module','unpack','compile'],['Instance','host','instance']]){
    WebAssembly[key]=new Proxy(WebAssembly[key],{
      construct(target,args){
        mark(before);
        const value=Reflect.construct(target,args);
        mark(after);
        return value;
      }
    });
  }
  return {marks,mark};
}
if(process.argv[2]==='--worker'){
  const {file,digest,source,svg}=read(0);
  const url=pathToFileURL(resolve(file));
  assert.equal(hash(readFileSync(file)),digest);
  const {mark,marks}=workerHooks();
  mark('start');
  const {render}=await import(url);
  mark('import');
  const result=render(source,{now:Date.UTC(2026,0,15,12)});
  mark('draw');
  assert.equal(hash(result.svg),svg);
  assert.deepEqual(marks.map(([name])=>name),['start',...stages]);
  const samples=marks.slice(1).map(([name,end],i)=>[name,Number(end-marks[i][1])/1e6]);
  samples.push(['total',Number(marks.at(-1)[1]-marks[0][1])/1e6]);
  process.stdout.write(JSON.stringify(Object.fromEntries(samples)));
}else{
  const {checkout,verifyCheckout}=await import('../tools/checkout.mjs');
  verifyCheckout();
  const {id,actual:svg}=read('dist/corpus.json').records[0];
  const source=read(resolve(checkout,'tests/corpus/agentflow-docs.json'))[0];
  assert.equal(id,'agentflow-0-'+hash(source).slice(0,12));
  assert.match(svg,/^[a-f0-9]{64}$/);
  assert.ok(process.argv[2],'Pass the previous embedded module as an argument');
  const modules={current:'dist/index.js',previous:process.argv[2]};
  const previous=read('docs/data/performance/seven/node-current.json');
  const {revision,moduleHash}=read('dist/compatibility.json');
  const digests={current:moduleHash,previous:previous.jsSha256};
  const rounds=[];
  for(let i=0;i<12;i++){
    const round={},order=Object.keys(modules);
    if(i%2)order.reverse();
    for(const k of order){
      const input=JSON.stringify({file:modules[k],source,svg,digest:digests[k]});
      round[k]=JSON.parse(execFileSync(process.execPath,[import.meta.filename,'--worker'],{input,timeout:30000}));
    }
    rounds.push(round);
  }
  const data={driver:hash(readFileSync(import.meta.filename)),node:process.version,id,svg,revision,digests,rounds};
  writeFileSync('dist/startup.json',JSON.stringify(data,null,2)+'\n');
}
