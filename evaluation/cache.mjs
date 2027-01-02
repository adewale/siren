// Public Node API cache controls. See docs/CACHE-BENCHMARK.md.
// The coordinator never times subprocess creation, file I/O or verification.
import {execFileSync} from 'node:child_process';
import {readFileSync as read,readdirSync,writeFileSync} from 'node:fs';
import {arch,cpus,platform,release} from 'node:os';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {lock,verifyCheckout} from '../tools/checkout.mjs';
import {budget,canonical,hotCount,now,stringOnly} from './cache-worker.mjs';

const str={type:'string'};
const {values:args}=parseArgs({options:{
  ondine:str,bezel:str,agentic:str,panel:str,rounds:str,out:str,check:str,'verify-only':{type:'boolean'}
}});
const load=path=>JSON.parse(read(path));
const data='docs/data/performance/';
const panelPin=load(data+'resources-all.json');
const native=load(data+'boost/native.json');
const ports=load(data+'ports.json');
const git=(...params)=>execFileSync('git',params,{encoding:'utf8'}).trim();
const hashes=files=>files.map(path=>hash(read(path)));
const scripts=()=>hashes(['evaluation/cache.mjs','evaluation/cache-worker.mjs']);
const worker='evaluation/cache-worker.mjs';
const seed=424242;
const median=xs=>{
  const v=xs.toSorted((a,b)=>a-b);
  return (v[(v.length-1)>>1]+v[v.length>>1])/2;
};

// Digest of the ordered, newline-terminated JSON array of SVG hashes.
// The 522 hashes precede this study (dist/ports/documents-*.json).
// Agentic Mermaid is pinned independently on the shared 247.
const svgPins={
  522:{siren:native.outputHashes['522'],node:native.outputHashes['522'],
    pele:'1235860eb4d39a5f8a60f10dd3c686c7932ae488b2bfd648c571ff47b73f350e',
    ondine:'83273e21af6d241d64f86e4cb3a344f95eb4e73fa31a09e58b79bd9c0a435911',
    bezel:'b205786c0c4a8ab08727398912b9b7df138715786cdc29792d9f4cfb474b42ad'},
  247:{siren:panelPin.engines.Siren.outputHashes,node:panelPin.engines.Siren.outputHashes,
    pele:panelPin.engines.Pele.outputHashes,ondine:panelPin.engines.Ondine.outputHashes,
    bezel:panelPin.engines.Bezel.outputHashes,agentic:'83e6e4f1634b8969bb7f13d3198ba89de28231e7fad6b055e717289e885a7eca'}
};

function assets(){
  const ondine=join(args.ondine,'node_modules/ondine');
  const sources={
    siren:['dist/index.js'],node:['dist/node.js','dist/siren-web.wasm'],
    pele:['node_modules/pele/dist/pele.js'],
    ondine:['compiler/index.js','Render.js','internal/Wasm.js','internal/all.fast.generated.wasm']
      .map(name=>join(ondine,'dist',name)),
    bezel:[args.bezel]
  };
  const versions={siren:load('package.json').version,node:load('package.json').version,
    pele:lock.tag,ondine:'0.0.3',bezel:'0.2.26'};
  assert.equal(load(join(ondine,'package.json')).version,versions.ondine);
  if(args.agentic){
    const root=args.agentic;
    assert.equal(git('-C',root,'rev-parse','HEAD'),'f49196e7f5d6d2f0970a4a76fe62644ee5e9d004');
    versions.agentic=load(join(root,'package.json')).version;
    assert.equal(versions.agentic,'0.5.7');
    const dist=join(root,'dist');
    sources.agentic=[join(dist,'index.js'),join(root,'bun.lock'),
      ...readdirSync(dist).sort().filter(f=>/^chunk-.*\.js$/.test(f)).map(f=>join(dist,f))];
  }
  const modules={},files={};
  for(const [name,paths] of Object.entries(sources)){
    files[name]=resolve(paths[0]);
    modules[name]={version:versions[name],sha256:hashes(paths)};
  }
  assert.equal(modules.pele.sha256[0],ports.sizes.Pele.sha256);
  assert.equal(modules.bezel.sha256[0],ports.sizes.BezelAdapter.sha256);
  assert.deepEqual(modules.ondine.sha256,[
    '57edf049d726b8f4dd86443c75e0a18eff7fc18c3b3655d1fbb9fc5bb788834b',
    '0a2d66d69ac46a668b72a943b2fac4da23628c819803ac1608d60b82d99f194a',
    '995ed2b121d5395320f230435b6d236cc88f85a2a9d04bf504c390fab5f9e791',
    ports.sizes.OndineSpeed.sha256]);
  return {modules,files};
}

function inputDigest(rows){
  const buffers=[];
  for(const {source} of rows){
    const utf8=Buffer.from(source);
    const size=Buffer.allocUnsafe(4);
    size.writeUInt32LE(utf8.length);
    buffers.push(size,utf8);
  }
  return hash(Buffer.concat(buffers));
}
function shuffle(items,state){
  const order=items.slice();
  for(let i=order.length-1;i>0;i--){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const j=Math.floor(state*(i+1)/4294967296);
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}
function names(engines){
  return engines.flatMap(engine=>{
    const variants=['default','svg'];
    if(!stringOnly(engine))variants.push('record');
    if(['siren','node','agentic'].includes(engine))variants.push('off');
    return variants.map(mode=>engine+'.'+mode);
  });
}
function order(keys,r){
  const list=shuffle(keys,seed*2+(r>>1));
  return r%2?list.reverse():list;
}
function run(task){
  const input=JSON.stringify(task);
  return JSON.parse(execFileSync(process.execPath,[worker],{
    input,timeout:240000,maxBuffer:1024*1024,env:{...process.env,TZ:'UTC'}
  }));
}

function summary(report,rows){
  const {panel,references,rounds}=report;
  assert.equal(panel,rows.length);
  assert.equal(report.clockMs,now);
  assert.equal(report.sourceHash,inputDigest(rows));
  assert.equal(report.reference,lock.commit);
  assert.deepEqual(report.driver,scripts());
  assert.equal(report.outerBudget,budget);
  assert.equal(report.local,hotCount);
  const engines=Object.keys(svgPins[panel]);
  if(!report.modules.agentic && panel===247)engines.pop();
  const keys=names(engines);
  assert.deepEqual(Object.keys(report.modules),engines);
  assert.deepEqual(Object.keys(references),engines);
  for(const engine of engines){
    assert.equal(references[engine].svg,svgPins[panel][engine]);
    if(!stringOnly(engine))assert.match(references[engine].record,/^[0-9a-f]{64}$/);
  }
  assert.equal(references.siren.record,references.node.record);
  assert.ok(rounds.length>=2 && rounds.length%2===0);
  const stages={empty:1,steady:7,local:7,mixed:1};
  const medians={};
  for(const [r,round] of rounds.entries()){
    assert.equal(round.input,inputDigest(shuffle(rows,seed+r)));
    assert.deepEqual(Object.keys(round.samples),order(keys,r));
    for(const [name,batch] of Object.entries(round.samples)){
      const [engine,mode]=name.split('.');
      const stagesHere=Object.keys(stages).filter(k=>name!=='agentic.default'||k!=='mixed');
      assert.deepEqual(Object.keys(batch),stagesHere);
      const outer=mode==='svg'||mode==='record';
      for(const [stage,{times,cache}] of Object.entries(batch)){
        assert.ok(times.length===stages[stage] && times.every(t=>t>0 && Number.isFinite(t)));
        const calls=times.length*(stage==='local'?hotCount:panel);
        if(outer || engine==='siren'||engine==='node'){
          assert.equal(cache.hits+cache.bypasses+cache.misses,calls);
          assert.ok(Object.values(cache).every(v=>Number.isSafeInteger(v) && v>=0));
          assert.ok(cache.bytes<=budget);
          if(outer){
            const expected=stage==='empty'?0:stage==='mixed'?Math.ceil(panel/2):calls;
            assert.equal(cache.hits,expected);
            assert.equal(cache.misses,calls-expected);
            assert.equal(cache.entries,panel);
            assert.equal(cache.evictions,0);
          }
          if(mode==='off')assert.equal(cache.bypasses,calls);
        }
        (medians[name]??={})[stage]??=[];
        medians[name][stage].push(median(times));
      }
    }
  }
  const table={};
  for(const [name,measurements] of Object.entries(medians)){
    const [engine]=name.split('.');
    const row=table[name]={};
    for(const [stage,ms] of Object.entries(measurements)){
      const observed=rounds.map(r=>r.samples[name][stage].cache?.hits);
      const n=(stage==='local'?hotCount:panel)*stages[stage];
      const times=medians[engine+'.default'][stage];
      const item=row[stage]={medianMs:median(ms),rangeMs:[Math.min(...ms),Math.max(...ms)]};
      if(observed.every(Number.isFinite))item.hitFraction=observed.reduce((a,b)=>a+b,0)/(n*rounds.length);
      if(times && name!==engine+'.default'){
        const ratios=ms.map((x,i)=>x/times[i]);
        item.pairedRatioToDefault=median(ratios);
        item.fasterPairs=ratios.filter(x=>x<1).length;
      }
    }
  }
  return table;
}

assert.equal([args.check,args.out,args['verify-only']].filter(Boolean).length,1,
  'Specify --check FILE, --out FILE or --verify-only');
const stored=args.check && load(args.check);
const panel=Number(stored?.panel??args.panel??522);
assert.ok(panel===522 || panel===247);
verifyCheckout();
const {documents}=await import('../tests/edits.mjs');
const docs=documents();
assert.equal(inputDigest(docs),native.allocationInputs['522']);
assert.equal(new Set(docs.map(d=>d.source)).size,522);
assert.deepEqual(docs.map(d=>d.id),Object.keys(load('tests/coverage.json')));
const common=new Set(panelPin.ids);
const rows=panel===522?docs:docs.filter(d=>common.has(d.id));
if(panel===247)assert.deepEqual(rows.map(d=>d.id),panelPin.ids);
if(stored){
  assert.deepEqual(stored.summary,summary(stored,rows));
  console.log('Verified schedules, pinned SVG aggregates, hit counts and arithmetic');
}else{
  assert.ok(args.ondine && args.bezel,'Provide --ondine PROJECT --bezel SCRIPT');
  assert.ok(!args.agentic || panel===247,'Agentic Mermaid is included on the shared 247 only');
  const {modules,files}=assets();
  const verify=args['verify-only'];
  const count=Number(args.rounds??8);
  assert.ok(Number.isSafeInteger(count) && count>0 && count%2===0);
  const engines=Object.keys(files);
  const keys=names(engines);
  const references={},controls={},observations={};
  const report={revision:git('rev-parse','HEAD'),reference:lock.commit,driver:scripts(),
    node:process.version,platform:platform()+' '+release()+' '+arch(),cpu:cpus()[0].model,
    clockMs:now,zone:'UTC',outerBudget:budget,panel,sourceHash:inputDigest(rows),
    local:hotCount,modules,references,observations,rounds:[]};
  for(const engine of engines){
    const baseline=run({engine,file:files[engine],mode:'reference',rows});
    controls[engine]=rows.map((row,i)=>({...row,...baseline[i]}));
    const svg=canonical(baseline.map(r=>r.svg));
    assert.equal(svg,svgPins[panel][engine],engine+' render drift');
    const record=stringOnly(engine)?undefined:canonical(baseline.map(r=>r.record));
    references[engine]={svg,record,svgBytes:baseline.reduce((sum,row)=>sum+row.bytes,0)};
  }
  assert.equal(references.siren.record,references.node.record);
  function sample(name,r,observe){
    const [engine,mode]=name.split('.');
    return run({engine,file:files[engine],mode,rows:shuffle(controls[engine],seed+r),observe});
  }
  // Capture Agentic Mermaid's optional internal diagnostics on one
  // independent replay. No observer runs inside any measured process.
  for(const name of keys)if(verify || name==='agentic.default'||name==='agentic.off'){
    const result=sample(name,0,true);
    if(result.events)observations[name]=result.events;
    console.error('Checked',name);
  }
  if(!verify){
    for(let i=0;i<count;i++){
      const samples={};
      for(const name of order(keys,i))samples[name]=sample(name,i,false).samples;
      report.rounds.push({input:inputDigest(shuffle(rows,seed+i)),samples});
      console.error('Completed pair member',i+1,'of',count);
    }
    assert.deepEqual(modules,assets().modules,'Renderer changed during measurement');
    report.summary=summary(report,rows);
    writeFileSync(args.out,JSON.stringify(report)+'\n',{flag:'wx'});
  }
}
