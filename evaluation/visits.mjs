// A visit renders each document once. Hold its SVG strings only until
// verification, outside the timer. Unlike isolated.mjs, no untimed renderer
// call precedes visit one. All assets are read for verification first.
// Import is separate. firstMs and secondMs each time a full shuffled batch.
// Visits 1–4 warm the renderer. warmMs summarizes visits 5–11.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {arch,cpus,platform} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {checkRegression,hash} from '../tests/contract.mjs';

const script=fileURLToPath(import.meta.url);
const now=Date.UTC(2026,0,15,12), warmups=4, batches=7;
const elapsed=start=>Number(process.hrtime.bigint()-start)/1e6;
const fingerprint=file=>hash(readFileSync(file));
const digest=value=>hash(JSON.stringify(value));
function median(values){
  assert.ok(values.length && values.every(v=>Number.isFinite(v) && v>=0));
  const sorted=values.toSorted((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
}

// The same independent permutation in each engine at a given round/visit.
function schedule(count,seed,n){
  return Array.from({length:n},()=>{
    const order=Array.from({length:count},(_,i)=>i);
    for(let i=count-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order;
  });
}

function visit(render,rows,order,options){
  const docs=order.map(i=>rows[i]);
  const output=new Array(docs.length);
  const start=process.hrtime.bigint();
  for(let i=0;i<docs.length;i++)output[i]=render(docs[i].source,options).svg;
  const ms=elapsed(start);
  for(let i=0;i<docs.length;i++)assert.equal(hash(output[i]),docs[i].svg,docs[i].id);
  return ms;
}
async function worker(){
  // The only renderer import in this process is below the timer.
  const {assets,rows,seed,smoke}=JSON.parse(readFileSync(0,'utf8'));
  for(const {file,sha256} of assets)assert.equal(fingerprint(file),sha256,file);
  const orders=schedule(rows.length,seed,smoke?3:warmups+batches);
  const options=Object.freeze({now});
  const url=pathToFileURL(assets[0].file);
  const start=process.hrtime.bigint();
  const {render}=await import(url);
  const importMs=elapsed(start);
  const times=orders.map(order=>visit(render,rows,order,options));
  // Release the last visit's array and sample the live renderer, inputs and
  // harness together. This is process memory after GC, not peak or a delta.
  await new Promise(resolve=>setImmediate(resolve));
  globalThis.gc();
  globalThis.gc();
  const {rss,heapUsed,external,arrayBuffers}=process.memoryUsage();
  process.stdout.write(JSON.stringify({
    importMs,times,orderDigest:digest(orders),checked:rows.length*times.length,
    retained:{rss,heapUsed,external,arrayBuffers}
  }));
}

async function main(){
  const {values:{previous,ondine,smoke}}=parseArgs({options:{
    previous:{type:'string'},ondine:{type:'string'},smoke:{type:'boolean',default:false}
  }});
  assert.ok(previous && ondine,'Supply --previous <f052659 dist/index.js> --ondine <directory containing node_modules>');
  const {checkout,lock,verifyCheckout}=await import('../tools/checkout.mjs');
  verifyCheckout();
  const read=file=>JSON.parse(readFileSync(file,'utf8'));
  const baseline=read('docs/data/performance/seven/node-current.json');
  const pin=read('docs/data/performance/seven/current.json').engines;
  const corpus=read('dist/corpus.json');
  assert.equal(corpus.ref,lock.commit);
  assert.equal(corpus.candidate,lock.commit);
  checkRegression(corpus.records,read('tests/coverage.json'));
  const oracle=read('dist/ports/documents-Ondine.json');
  assert.equal(oracle.length,522);
  const cases=corpus.records.map(({id,target,actual,type},i)=>{
    const [,family,n,short]=id.match(/^(.+)-(\d+)-([0-9a-f]{12})$/);
    const source=read(join(checkout,'tests/corpus',family+'-docs.json'))[Number(n)];
    const sourceHash=hash(source);
    assert.equal(short,sourceHash.slice(0,12));
    assert.deepEqual(oracle[i].slice(0,3),[id,sourceHash,target]);
    assert.match(oracle[i][3],/^[a-f0-9]{64}$/);
    return {id,type,source,pele:target,siren:actual,previous:actual,ondine:oracle[i][3]};
  });
  const corpusHash=digest(cases.map(c=>[c.id,c.source]));
  assert.equal(corpusHash,baseline.corpus);
  assert.equal(new Set(cases.map(c=>c.source)).size,522);
  const root=resolve(ondine,'node_modules/ondine');
  assert.equal(read(join(root,'package.json')).version,'0.0.3');
  const files={
    siren:['dist/index.js'],previous:[previous],pele:['node_modules/pele/dist/pele.js'],
    ondine:['compiler/index.js','Render.js','internal/Wasm.js','internal/all.fast.generated.wasm'].map(f=>join(root,'dist',f))
  };
  const keys=Object.keys(files);
  const assets={};
  for(const name of keys){
    assets[name]=files[name].map(file=>({file:resolve(file),sha256:fingerprint(file)}));
  }
  // f052659 changed the offline editor, not the measured embedded module.
  assert.equal(assets.previous[0].sha256,baseline.jsSha256,'Unexpected previous module');
  for(const k of ['pele','ondine'])assert.deepEqual(assets[k].map(a=>a.sha256),pin[k==='pele'?'Pele':'Ondine'].files.map(f=>f.sha256));
  const sample=smoke?[...new Map(cases.map(c=>[c.type,c])).values()]:cases;
  const modules=Object.fromEntries(keys.map(k=>[k,{
    files:assets[k].map(a=>a.sha256),expected:digest(cases.map(c=>[c.id,c[k]]))
  }]));
  const rounds=[];
  const driver=fingerprint(script);
  const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  for(let i=0;i<(smoke?1:8);i++){
    const shift=i>>1,seed=424242+i;
    const order=keys.slice(shift).concat(keys.slice(0,shift));
    if(i%2)order.reverse();
    const count=smoke?3:warmups+batches;
    const round={order,seed,orderDigest:digest(schedule(sample.length,seed,count))};
    for(const k of order){
      const rows=sample.map(c=>({id:c.id,source:c.source,svg:c[k]}));
      const input=JSON.stringify({assets:assets[k],rows,seed,smoke});
      const result=JSON.parse(execFileSync(process.execPath,['--expose-gc',script,'--worker'],{
        input,env:{...process.env,TZ:'UTC'},timeout:120000
      }));
      assert.equal(result.checked,sample.length*count);
      assert.equal(result.times.length,count);
      assert.equal(result.orderDigest,round.orderDigest);
      assert.ok(result.importMs>0 && result.times.every(t=>Number.isFinite(t) && t>0));
      round[k]=result;
    }
    rounds.push(round);
  }
  assert.equal(driver,fingerprint(script));
  for(const list of Object.values(assets))for(const {file,sha256} of list)
    assert.equal(fingerprint(file),sha256,'Asset changed during the study: '+file);
  if(smoke){
    console.log('Smoke checked',sample.length,'inputs, three visits, four engines. No timing report written.');
    return;
  }
  const summary={};
  for(const k of keys){
    assert.deepEqual(rounds.map(r=>r.order.indexOf(k)).sort(),[0,0,1,1,2,2,3,3]);
    const across=fn=>median(rounds.map(r=>fn(r[k])));
    summary[k]={
      importMs:across(r=>r.importMs),firstMs:across(r=>r.times[0]),secondMs:across(r=>r.times[1]),
      warmMs:across(r=>median(r.times.slice(warmups))),
      rssBytes:across(r=>r.retained.rss),heapBytes:across(r=>r.retained.heapUsed)
    };
  }
  const report={revision,
    previous:'f05265968e3b30c4fc766b4b7f81b41e34c55658',driver,node:process.version,v8:process.versions.v8,
    platform:platform()+' '+arch(),cpu:cpus()[0].model,zone:'UTC',now,reference:lock.commit,
    corpus:corpusHash,cases:cases.length,modules,warmups,batches,rounds,summary};
  writeFileSync('dist/visits.json',JSON.stringify(report,null,2)+'\n');
  console.table(summary);
}

if(process.argv[2]==='--worker')await worker();
else await main();
