// Run in a built checkout. Timings use ordinary installed entry points and
// separate processes, never this controller's copies of the packages.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdtempDisposableSync,readFileSync,writeFileSync} from 'node:fs';
import {cpus,tmpdir} from 'node:os';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {documents} from '../tests/edits.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';
import {verifyCheckout,lock} from '../tools/checkout.mjs';

const checkOnly=process.argv.includes('--check'),strict=process.argv.includes('--strict');
assert.equal(process.argv.length,2+Number(checkOnly)+Number(strict),'Usage: node evaluation/access.mjs [--check] [--strict]');
verifyCheckout();
const groups={docs:documents()};
for(const name of ['trident','drawing','mermaid13','upstream'])groups[name]=readFixtures(name);
const inputs=Object.entries(groups).flatMap(([group,items])=>items.map(({id,source})=>({group,id,source})));
const now=1768478400000,review=readFileSync('docs/examples/review.mmd','utf8');
const digest=value=>hash(JSON.stringify(value));
const read=path=>JSON.parse(readFileSync(path));
assert.deepEqual(groups.docs.map(row=>row.id),Object.keys(read('tests/coverage.json')),'Documentation input drift');
const bin={node:process.execPath,bun:process.env.BUN||'bun'};
const entries={node:'@adewale/siren/node',embedded:'@adewale/siren',pele:import.meta.resolve('pele')};
assert.equal(read('node_modules/pele/package.json').version,lock.tag);
const temp=mkdtempDisposableSync(join(tmpdir(),'siren-access-'));
const cwd=temp.path;
const env={...process.env,NODE_PATH:'',TZ:'UTC',npm_config_cache:join(cwd,'.npm'),
  npm_config_offline:'true',npm_config_update_notifier:'false'};
const run=(command,args,input='')=>execFileSync(command,args,{cwd,input,encoding:'utf8',env,timeout:120000,maxBuffer:8*1024*1024});
const worker=(mode,runtime,entry)=>JSON.parse(run(bin[runtime],['worker.mjs',mode,runtime,entries[entry]]));
const save=(file,value)=>writeFileSync(join(cwd,file),JSON.stringify(value));
const fixtures=cases=>save('inputs.json',{now,review,sources:cases.map(c=>c.source)});
function stats(samples){
  assert.ok(samples.every(v=>Number.isFinite(v)&&v>0));
  const sorted=samples.toSorted((a,b)=>a-b);
  return {samples,median:(sorted[(samples.length-1)>>1]+sorted[samples.length>>1])/2};
}
try {
  save('package.json',{private:true,type:'module'});
  const [artifact]=JSON.parse(run('npm',['pack',process.cwd(),'--ignore-scripts','--json']));
  run('npm',['install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+artifact.filename]);
  copyFileSync('evaluation/access-worker.mjs',join(cwd,'worker.mjs'));
  const files={};
  for(const path of ['dist/index.js','dist/node.js','dist/siren-web.wasm','js/compile.mjs']){
    files[path]=hash(readFileSync(join(cwd,'node_modules/@adewale/siren',path)));
    assert.equal(files[path],hash(readFileSync(path)));
  }
  const report={now,zone:env.TZ,cpu:cpus()[0].model,platform:process.platform,arch:process.arch,
    tarball:hash(readFileSync(join(cwd,artifact.filename))),files,pele:lock.commit,
    peleModule:hash(readFileSync(new URL(entries.pele))),corpus:digest(inputs),total:inputs.length,
    groups:Object.fromEntries(Object.entries(groups).map(([name,rows])=>[name,rows.length])),
    versions:{},checks:{}};
  fixtures(inputs);
  let reference;
  const errors=new Map();
  for(const runtime of ['node','bun'])for(const entry of ['node','embedded']){
    const label=runtime+'/'+entry;
    const result=worker('check',runtime,entry);
    report.versions[runtime]=result.version;
    assert.equal(result.rows.length,inputs.length);
    reference??=result;
    assert.equal(result.review,reference.review);
    const differences={acceptance:[],output:[],diagnostic:[]};
    result.rows.forEach(({ok,digest},index)=>{
      const a=reference.rows[index],{group,id}=inputs[index];
      if(ok!==a.ok)differences.acceptance.push({group,id});
      else if(digest!==a.digest){
        differences[ok?'output':'diagnostic'].push({group,id});
        if(!ok){
          if(!errors.has(index))errors.set(index,{group,id,baseline:a.error,observed:{}});
          errors.get(index).observed[label]=result.rows[index].error;
        }
      }
    });
    const accepted=result.rows.filter(row=>row.ok).length;
    report.checks[label]={accepted,rejected:inputs.length-accepted,sha256:digest(result.rows),differences};
    console.log(label,accepted,'accepted',inputs.length-accepted,'rejected',
      Object.values(differences).flat().length,'differences vs node/node');
  }
  // Attribute a diagnostic difference only after reproducing the same
  // rejection in the independent, pinned Pele module on each engine.
  report.diagnostics=[...errors.values()];
  if(errors.size){
    fixtures([...errors.keys()].map(index=>inputs[index]));
    const pele={};
    for(const runtime of ['node','bun'])pele[runtime]=worker('check',runtime,'pele').rows;
    report.diagnostics.forEach((row,i)=>{
      row.pele={node:pele.node[i].error,bun:pele.bun[i].error};
      const {message,...fields}=row.baseline;
      row.sameFields=Object.values(row.observed).every(({message,...other})=>isDeepStrictEqual(fields,other));
      row.matchesPele=isDeepStrictEqual(row.baseline,row.pele.node)&&Object.entries(row.observed)
        .every(([label,error])=>isDeepStrictEqual(error,row.pele[label.split('/')[0]]));
    });
  }
  if(!checkOnly){
    // Alternate first position. The CLI time covers process launch, loading,
    // stdin, rendering, receiving stdout and teardown. Check bytes afterwards.
    const cli={node:[],bun:[]},output=join(cwd,'node_modules/.bin/siren');
    for(let i=0;i<10;i++)for(const runtime of i%2?['bun','node']:['node','bun']){
      const args=[...(runtime==='bun'?['--bun']:[]),output,'--now',String(now)];
      const start=performance.now();
      const svg=run(bin[runtime],args,review);
      cli[runtime].push(performance.now()-start);
      assert.equal(hash(svg),reference.review);
    }
    report.cliMs={input:hash(review),svg:reference.review,node:stats(cli.node),bun:stats(cli.bun)};
    fixtures(groups.docs);
    const batch={count:groups.docs.length,warmup:3,samples:5,order:[],measurements:{}};
    save('batch.json',batch);
    const order=['node/node','bun/node','node/embedded','bun/embedded','node/pele','bun/pele'];
    for(const wave of [order,order.toReversed()]){
      batch.order.push(wave);
      for(const label of wave){
        const [runtime,entry]=label.split('/');
        const trial=worker('batch',runtime,entry);
        assert.equal(trial.version,report.versions[runtime]);
        assert.equal(trial.times.length,batch.samples);
        const item=batch.measurements[label]??={digest:trial.digest,samples:[]};
        assert.equal(trial.digest,item.digest);
        if(entry!=='pele')assert.equal(trial.digest,digest(reference.rows.slice(0,batch.count).map(r=>r.digest)));
        item.samples.push(...trial.times);
      }
    }
    assert.equal(batch.measurements['node/pele'].digest,batch.measurements['bun/pele'].digest);
    for(const sample of Object.values(batch.measurements))Object.assign(sample,stats(sample.samples));
    report.batchMs=batch;
    console.log('CLI ms',report.cliMs.node.median,report.cliMs.bun.median);
    console.table(Object.fromEntries(order.map(key=>[key,batch.measurements[key].median])));
  }
  writeFileSync(checkOnly?'dist/access-compatibility.json':'dist/access.json',JSON.stringify(report,null,2)+'\n');
  for(const check of Object.values(report.checks)){
    assert.deepEqual(check.differences.acceptance,[]);
    assert.deepEqual(check.differences.output,[]);
  }
  for(const row of report.diagnostics){
    assert.ok(row.sameFields&&row.matchesPele,'Unexplained diagnostic difference for '+row.id);
    console.warn(row.id,'diagnostic wording also differs between the two Pele runtimes');
  }
  if(strict)assert.deepEqual(report.diagnostics,[]);
} finally {temp.remove()}
