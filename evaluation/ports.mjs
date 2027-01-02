// Compare exactly the same sources, without XML normalization or version
// substitutions. Native probes receive and return one JSON value per line.
import {runInNewContext} from 'node:vm';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {documents} from '../tests/edits.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
const directory=resolve(process.argv[2]);
verifyCheckout();
const local=createRequire(join(directory,'package.json'));
const entry=local.resolve('ondine/compiler');
const ondine=await import(pathToFileURL(entry));
assert.equal(JSON.parse(readFileSync(join(directory,'node_modules/ondine/package.json'))).version,'0.0.3');
const now=Date.UTC(2026,0,15,12);
function result(api,source){
  try { const {svg}=api.render(source,{now});return {svg} }
  catch(error){
    if(api===engines.Bezel){
      if(typeof error!=='string' && error?.name!=='Error')throw error;
      return {error:'unclassified'};
    }
    if(!['syntax','semantic','unsupported-diagram','limit'].includes(error.code))throw error;
    return {error:error.code};
  }
}
const bin={Go:'go',Dart:'dart-reader',Rust:'rust/debug/pele'};
const engines={Siren:siren,Ondine:ondine};
// This is the pinned Trident adapter for bezel-mermaid 0.2.26, built from
// its published crate. It throws messages with no structured error code.
const bezel=process.argv[3];
if(bezel){
  const bundle=readFileSync(bezel);
  const pinned=process.argv[4]??'5a2ea66dc75db98c34d9075b73d76955475caeadf67d01b01d84adbfc3009055';
  assert.match(pinned,/^[a-f0-9]{64}$/);
  assert.equal(hash(bundle),pinned);
  const env={atob,TextDecoder,TextEncoder,Date:class extends Date {
    static now(){return now}
    constructor(...args){if(args.length)super(...args);else super(now)}
  }};
  runInNewContext(bundle.toString('utf8'),env);
  assert.equal(typeof env.bezelRender,'function');
  engines.Bezel={render:source=>({svg:env.bezelRender(source)})};
}
const examples=new Set([
  'drawing:22e97a0fc1fff023','drawing:3042977d4e6d813b','drawing:90e78c1ed707e7e4',
  'drawing:e54c4b6195e240be','sequence-0-b2066a62d878','class-3-2f728b32041c',
  'gantt-2-c79e89c00972','pie-0-f41484cd94dd'
]);
const gallery=[];
const stats={reference:lock.commit,node:process.version,now,suites:{},sizes:{}};
function native(program,items){
  const input=items.map(({source})=>JSON.stringify({source,now})+'\n').join('');
  const p=spawnSync(join(directory,program),[],{input,encoding:'utf8',timeout:240000,maxBuffer:192*1024**2});
  if (p.error || p.status!==0) throw Error(program+': '+p.stderr?.slice(0,500),{cause:p.error});
  const rows=p.stdout.trimEnd().split('\n').map(line=>JSON.parse(line));
  assert.equal(rows.length,items.length);
  return rows;
}
mkdirSync('dist/ports',{recursive:true});
for(const [name,items] of Object.entries({documents:documents(),...Object.fromEntries(['drawing','trident','mermaid13'].map(n=>[n,readFixtures(n)]))})) {
  const expected=items.map(i=>result(pele,i.source));
  const suite=stats.suites[name]={total:items.length,accepted:expected.filter(x=>x.svg).length,ports:{}};
  const pairs=items.map((q,i)=>examples.has(q.id)?{...q,drawings:{Pele:expected[i]}}:null);
  for(const key of [...Object.keys(engines),...Object.keys(bin)]) {
    const observed=engines[key]?items.map(i=>result(engines[key],i.source)):native(bin[key],items);
    const row=suite.ports[key]={drawn:0,exactSvg:0,faults:[],sameErrorCode:0,bothRejected:0,onlyCandidate:0,onlyPele:0};
    if(key==='Bezel')row.sameErrorCode=null;
    const rows=observed.map((r,i)=>{
      const e=expected[i];
      if(pairs[i])pairs[i].drawings[key]=r;
      if(r.fault){
        row.faults.push([items[i].id,r.fault]);
        return [items[i].id,hash(items[i].source),e.svg?hash(e.svg):e.error,{fault:r.fault}];
      }
      const error=r.error?.code??r.error;
      assert.ok(typeof r.svg==='string' && r.svg.startsWith('<svg') || ['syntax','semantic','unsupported-diagram','limit'].includes(error) || (key==='Bezel' && error==='unclassified'),items[i].id);
      if (r.svg)row.drawn++;
      if (e.svg && e.svg===r.svg)row.exactSvg++;
      if (e.error && error===e.error)row.sameErrorCode++;
      if (e.error && error) row.bothRejected++;
      if (!e.svg && r.svg)row.onlyCandidate++;
      if (e.svg && !r.svg)row.onlyPele++;
      return [items[i].id,hash(items[i].source),e.svg?hash(e.svg):e.error,r.svg?hash(r.svg):error];
    });
    writeFileSync('dist/ports/'+name+'-'+key+'.json',JSON.stringify(rows)+'\n');
    console.log(name,key,row.exactSvg,row.sameErrorCode);
  }
  gallery.push(...pairs.filter(Boolean));
}
for(const [id,file] of Object.entries({...(bezel?{BezelAdapter:bezel}:{}),Pele:'node_modules/pele/dist/pele.js',Siren:'dist/index.js',SirenWasm:'dist/siren-web.wasm',SirenFactory:'js/siren.mjs',OndineSpeed:join(directory,'node_modules/ondine/dist/internal/all.fast.generated.wasm'),OndineSize:join(directory,'node_modules/ondine/dist/internal/all.generated.wasm')})){
  const bytes=readFileSync(file);
  stats.sizes[id]={bytes:bytes.length,gzip:gzipSync(bytes,{level:9}).length,sha256:hash(bytes)};
}
writeFileSync('dist/ports/summary.json',JSON.stringify(stats,null,2)+'\n');

assert.equal(gallery.length,examples.size);
const galleryTemplate=readFileSync('evaluation/ports/gallery.html','utf8');
writeFileSync('dist/ports/gallery.html',galleryTemplate.replace('/*DRAWINGS*/null',()=>JSON.stringify(gallery).replaceAll('<','\\u003c')));
