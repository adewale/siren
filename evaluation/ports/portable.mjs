// Compare official, hash-pinned release artifacts to Pele observations made
// by evaluation/ports.mjs. Run from the Siren root, with TZ=UTC.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const key=process.argv[3];
assert.ok(['Nimaki','MoonBit'].includes(key),'Usage: node evaluation/ports/portable.mjs PATH Nimaki|MoonBit');
const directory=resolve(process.argv[2]);
const now=Date.UTC(2026,0,15,12);
const pin='3a2f075ee0c3d914f0fad3545fc0f193693975ac';
const summary=JSON.parse(readFileSync('dist/ports/summary.json'));
assert.equal(summary.now,now);
assert.equal(summary.reference,pin);
assert.equal(JSON.parse(readFileSync('upstream.lock')).commit,pin);
const hash=x=>createHash('sha256').update(x).digest('hex');
function bytes(file,expected){
  const data=readFileSync(join(directory,file));
  assert.equal(hash(data),expected);
  return data;
}

function nimaki(){
  // v0.4.0 classic script, with a URL constructor for link validation.
  const binary=bytes('nimaki.js','15d4889f1ceeeb851100da73e243926d95a15c00e3a04cd6a3492f38d0d44b76');
  const context={TextDecoder,TextEncoder,URL,atob,btoa};
  runInNewContext(binary.toString(),context);
  assert.equal(context.nimaki.version,'0.4.0');
  assert.equal(context.nimaki.peleVersion,'1.13.0');
  return source=>context.nimaki.render(source,{now});
}

function moonbit(){
  // v0.2.0 Typst plugin. Reproduce the two byte arguments and decode the
  // result of try_render before any Typst theme or image transformations.
  const mod=new WebAssembly.Module(bytes('plugin.wasm','4c574ec0cf068db066b8e9b54dc3d8ffac722189654dbb6e43a117a590835974'));
  let args,result,api;
  const reset=()=>api=new WebAssembly.Instance(mod,{typst_env:{
    wasm_minimal_protocol_write_args_to_buffer(p){
      new Uint8Array(api.memory.buffer,p,args.length).set(args);
    },
    wasm_minimal_protocol_send_result_to_host(p,n){
      result=Buffer.from(api.memory.buffer,p,n).toString();
    }
  }}).exports;
  reset();
  return source=>{
    const data=Buffer.from(source),options=Buffer.from(JSON.stringify({now}));
    args=Buffer.concat([data,options]);
    result=undefined;
    try {
      const ret=api.try_render(data.length,options.length);
      if(ret!==0)throw Error('Typst protocol error '+ret);
      return JSON.parse(result);
    } catch(e){
      reset();
      throw e;
    }
  };
}

const draw=key==='Nimaki'?nimaki():moonbit();
const {documents}=await import(pathToFileURL(resolve('tests/edits.mjs')));
const {readFixtures}=await import(pathToFileURL(resolve('tests/differential.mjs')));
const errors=['syntax','semantic','limit','unsupported-diagram'];
const stats={};
for(const name of ['documents','drawing','trident','mermaid13']){
  const inputs=name==='documents'?documents():readFixtures(name);
  // Third column is the raw Pele SVG digest or rejection code. The fourth
  // column is Siren's observation, which this comparison never reads.
  const references=JSON.parse(readFileSync('dist/ports/'+name+'-Siren.json'));
  assert.equal(inputs.length,references.length);
  const m=stats[name]={total:inputs.length,drawn:0,exactSvg:0,faults:[],sameErrorCode:0,bothRejected:0,onlyCandidate:0,onlyPele:0};
  const data=inputs.map(({source,id},i)=>{
    const [refid,refhash,ref]=references[i];
    assert.equal(id,refid);
    assert.equal(hash(source),refhash);
    assert.ok(errors.includes(ref)||/^[a-f0-9]{64}$/.test(ref));
    let r;
    try { r=draw(source) } catch(e) { r={error:e} }
    const code=r?.error?.code, ok=typeof r?.svg==='string'&&r.svg.startsWith('<svg');
    if(!ok&&!errors.includes(code)){
      const fault=String(r?.error?.message||r?.error||'missing result').slice(0,120);
      m.faults.push([id,fault]);
      return [id,refhash,ref,{fault}];
    }
    const obs=ok?hash(r.svg):code;
    if(ok)m.drawn++;
    if(ref===obs)m[ok?'exactSvg':'sameErrorCode']++;
    if(ref.length===64&&!ok)m.onlyPele++;
    if(ref.length!==64)m[ok?'onlyCandidate':'bothRejected']++;
    return [id,refhash,ref,obs];
  });
  writeFileSync(join(directory,name+'-'+key+'.json'),JSON.stringify(data)+'\n');
  console.log(key,name,{...m,faults:m.faults.length});
  if(m.faults.length)process.exitCode=1;
}
writeFileSync(join(directory,key+'.json'),JSON.stringify(stats,null,2)+'\n');
