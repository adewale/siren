// node evaluation/flow-memory.mjs <previous dist/index.js> > dist/flow-memory.json
// Inspect the real drawing instance behind each embedded public binding.
// Linear memory only grows. Its capacity includes free allocator space and
// says nothing about live allocations, JS heap, RSS or the unpacking module.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from '../tests/contract.mjs';
import {checkout,lock,verifyCheckout} from '../tools/checkout.mjs';

assert.equal(process.argv.length,3,'Supply the previous dist/index.js');
process.env.TZ='UTC';
verifyCheckout();
const archive=JSON.parse(readFileSync('docs/data/performance/shared/flow-transfer.json'));
const docs=JSON.parse(readFileSync(join(checkout,'tests/corpus/flowchart-docs.json')));
assert.equal(docs.length,114);
assert.equal(new Set(docs).size,docs.length);
const options={now:archive.now,limit:50001};
const digest=value=>hash(JSON.stringify(value));
const pageBytes=65536;
// First displace entries by count, then by aggregate packet length.
const pressure=(count,n)=>Array.from({length:count},(_,i)=>
  'flowchart LR\n A[Input '+i+'] --> B[Result '+i+' '+('x'.repeat(n))+']');
const small=pressure(384,0),large=pressure(192,320);
const workloads={first:docs,repeat:docs,small,large,revisit:docs};
const expected=new Map();

async function measure(file,previous){
  const bytes=readFileSync(file),moduleHash=hash(bytes);
  assert.equal(moduleHash===archive.shared,previous,'Expected the archived shared-model build as baseline');
  const Instance=WebAssembly.Instance;
  const counts={prepared:0,released:0,handleRenders:0,otherRenders:0};
  let memory,initialPages;
  const pages=()=>memory.buffer.byteLength/pageBytes;
  WebAssembly.Instance=class extends Instance {
    constructor(...args){
      super(...args);
      const raw=this.exports;
      if(!raw.siren_render_at)return; // Ignore the embedded payload decoder.
      assert.equal(memory,undefined,'Drawing instance was replaced');
      memory=raw.memory;
      initialPages=pages();
      assert.equal(!!raw.siren_flow_prepare,!previous);
      // Wrap calls on a shallow facade because WASM exports are immutable.
      // Count actual renders, including the previous build's one-shot path.
      const facade={...raw};
      for(const key of Object.keys(raw)){
        if(!key.startsWith('siren_render') && !key.startsWith('siren_flow_'))continue;
        facade[key]=(...a)=>{
          const result=raw[key](...a);
          if(key==='siren_flow_prepare')counts.prepared+=Number(!!result);
          else if(key==='siren_flow_release')counts.released+=Number(!!result);
          else if(key==='siren_flow_render')counts.handleRenders++;
          else counts.otherRenders++;
          return result;
        };
      }
      Object.defineProperty(this,'exports',{value:facade});
    }
  };
  try {
    const api=await import('data:text/javascript;base64,'+bytes.toString('base64'));
    const models=docs.map(source=>api.parse(source));
    const phases={};
    for(const [name,sources] of Object.entries(workloads)){
      const before={...counts},start=memory && pages();
      const hashes=sources.map((source,i)=>{
        const model=sources===docs?models[i]:api.parse(source);
        const svg=api.render(model,options).svg;
        assert.ok(svg.startsWith('<svg'),name+' '+i);
        const actual=hash(svg);
        if(!previous)assert.equal(actual,expected.get(name)[i],name+' SVG '+i);
        return actual;
      });
      if(previous)expected.set(name,hashes);
      if(sources===docs){
        const rows=docs.map((source,i)=>({
          id:'flowchart-'+i+'-'+hash(source).slice(0,12),source,svg:hashes[i]
        }));
        assert.equal(digest(rows),archive.corpus,'Pinned drawings changed in '+name);
      }
      assert.equal(counts.handleRenders+counts.otherRenders-before.handleRenders-before.otherRenders,
        sources.length,'Expected a WASM draw for every model in '+name);
      const retainedHandles=counts.prepared-counts.released;
      assert.ok(retainedHandles>=0 && retainedHandles<=128);
      phases[name]={draws:sources.length,svgDigest:digest(hashes),
        pages:pages(),growthPages:pages()-(start??initialPages),retainedHandles,
        ...Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]-before[k]]))};
    }
    if(!previous){
      assert.ok(phases.repeat.handleRenders>0 && phases.repeat.prepared===0);
      assert.equal(phases.small.retainedHandles,128);
      assert.ok(phases.small.released>0 && phases.large.released>0);
      assert.ok(phases.large.retainedHandles<128 && phases.revisit.prepared>0);
    }
    return {moduleHash,initialPages,highWaterPages:pages(),growthPages:pages()-initialPages,phases};
  } finally {
    WebAssembly.Instance=Instance;
  }
}

const report={driver:hash(readFileSync(import.meta.filename)),node:process.version,v8:process.versions.v8,
  reference:lock.commit,corpus:archive.corpus,options,zone:process.env.TZ,pageBytes,
  pressure:{small:digest(small),large:digest(large)},
  scope:'Drawing WebAssembly linear memory capacity only. Excludes JS heap, decoder and process RSS.',
  previous:await measure(process.argv[2],true),current:await measure('dist/index.js',false)};
console.log(JSON.stringify(report,null,2));
