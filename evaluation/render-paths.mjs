// Isolate two decisions outside the leaderboard. Change one public layer
// or one released binary, with a fresh process per arm. Both builds of
// each engine must match its pinned 522 output hashes on every visit.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
const read=file=>JSON.parse(readFileSync(file));
const digest=rows=>hash(JSON.stringify(rows));
const reportDir='docs/data/performance/four/';
const pin=read(reportDir+'visits.json');
const replay=read(reportDir+'replay.json');
const clock={now:pin.now};
const redraw={...clock,limit:50001};
const names=['siren','raw','ondine','compact'];
const median=a=>{
  const b=a.toSorted((x,y)=>x-y);
  return (b[(b.length-1)>>1]+b[b.length>>1])/2;
};
const isSiren=k=>k==='siren'||k==='raw';
const script=import.meta.filename;
async function worker(){
  const {name,assets,rows,seed}=read(0);
  for(const [file,sha] of assets)assert.equal(hash(readFileSync(file)),sha);
  const [entry,binary]=[assets[0][0],assets.at(-1)[0]];
  const api=await import(pathToFileURL(entry));
  // The public Siren node entry also compiles this external binary on
  // its first call. Ondine's two builds use the same compiler wrapper.
  let instance;
  const build=()=>{
    const all=new WebAssembly.Module(readFileSync(binary));
    return name==='raw'?api.createSiren(all):api.create({modules:{all}});
  };
  const render=name==='siren'?api.render:(source,options)=>(instance??=build()).render(source,options);
  let state=seed;
  const times=[];
  for(let pass=0;pass<11;pass++){
    const order=rows.slice();
    for(let i=order.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=state%(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    const options=pass?redraw:clock;
    const output=new Array(order.length);
    const start=process.hrtime.bigint();
    for(let i=0;i<order.length;i++)output[i]=render(order[i].source,options).svg;
    times.push(Number(process.hrtime.bigint()-start)/1e6);
    for(let i=0;i<order.length;i++)assert.equal(hash(output[i]),order[i].svg,order[i].id);
  }
  process.stdout.write(JSON.stringify(times));
}
function summarize(result){
  assert.equal(result.driver,hash(readFileSync(script)));
  assert.equal(result.corpus,pin.corpus);
  assert.equal(result.rounds.length,8);
  assert.deepEqual(result.files.siren,[replay.builds['dist/node.js'],replay.builds['dist/siren-web.wasm']]);
  assert.deepEqual(result.files.raw,result.files.siren);
  assert.deepEqual(result.files.ondine,pin.modules.ondine.files);
  assert.deepEqual(result.files.compact,[...result.files.ondine.slice(0,-1),
    'dfc55a0542b71e496c5f7effbd3e02f7126c0012f8fd84ecb07d5ca7736e3890']);
  const summarize={};
  for(const k of names){
    assert.deepEqual(result.rounds.map(r=>r.order.indexOf(k)).sort(),[0,0,1,1,2,2,3,3]);
    for(const [i,r] of result.rounds.entries()){
      assert.equal(r.seed,pin.rounds[i].seed);
      assert.deepEqual(r.order.toSorted(),names.toSorted());
      if(i%2)assert.deepEqual(r.order,result.rounds[i-1].order.toReversed());
      assert.equal(r[k].length,11);
      assert.ok(r[k].every(v=>Number.isFinite(v)&&v>0));
    }
    summarize[k]={first:median(result.rounds.map(r=>r[k][0])),
      redraw:median(result.rounds.map(r=>median(r[k].slice(4))))};
  }
  return summarize;
}
async function collect(){
  const {checkout,verifyCheckout}=await import('../tools/checkout.mjs');
  verifyCheckout();
  const dir=resolve(process.argv[2],'node_modules/ondine');
  assert.equal(read(join(dir,'package.json')).version,'0.0.3');
  const docs=read('dist/corpus.json').records,oracle=read('dist/ports/documents-Ondine.json');
  const rows=docs.map(({id,target,actual},i)=>{
    const [,family,j]=id.match(/^(.+)-(\d+)-[0-9a-f]{12}$/);
    const source=read(join(checkout,'tests/corpus/'+family+'-docs.json'))[j];
    assert.deepEqual(oracle[i].slice(0,3),[id,hash(source),target]);
    return {source,id,siren:actual,ondine:oracle[i][3]};
  });
  assert.equal(rows.length,522);
  assert.equal(digest(rows.map(r=>[r.id,r.source])),pin.corpus);
  for(const k of ['siren','ondine'])assert.equal(digest(rows.map(r=>[r.id,r[k]])),pin.modules[k].expected);
  const siren=['node.js','siren-web.wasm'].map(f=>resolve('dist',f));
  const ondine=['compiler/index.js','Render.js','internal/Wasm.js','internal/all.fast.generated.wasm'].map(f=>join(dir,'dist',f));
  const paths={siren,raw:siren,ondine,compact:[...ondine.slice(0,-1),join(dir,'dist/internal/all.generated.wasm')]};
  const files=Object.fromEntries(names.map(k=>[k,paths[k].map(f=>hash(readFileSync(f)))]));
  const result={driver:hash(readFileSync(script)),node:process.version,zone:process.env.TZ,
    corpus:pin.corpus,files,rounds:[]};
  for(let i=0;i<8;i++){
    const shift=i>>1,order=names.slice(shift).concat(names.slice(0,shift));
    if(i%2)order.reverse();
    const round={order,seed:pin.rounds[i].seed};
    for(const name of order){
      const input=JSON.stringify({name,seed:round.seed,assets:paths[name].map((f,j)=>[f,files[name][j]]),
        rows:rows.map(r=>({id:r.id,source:r.source,svg:r[isSiren(name)?'siren':'ondine']}))});
      round[name]=JSON.parse(execFileSync(process.execPath,[script,'--worker'],{input,timeout:120000}));
    }
    result.rounds.push(round);
  }
  result.summary=summarize(result);
  writeFileSync('dist/render-paths.json',JSON.stringify(result,null,2)+'\n');
  console.table(result.summary);
}
if(process.argv[2]==='--worker')await worker();
else if(process.argv[2]==='--check'){
  const data=read(reportDir+'render-paths.json');
  assert.deepEqual(summarize(data),data.summary);
  console.table(data.summary);
}else await collect();
