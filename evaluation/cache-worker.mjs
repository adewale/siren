// All engine state, source strings and options live in one worker. One
// process serves one arm of one round. Only calls and byte counts are timed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {hash} from '../tests/contract.mjs';

export const budget=16*1024*1024;
export const now=Date.UTC(2026,0,15,12);
export const hotCount=32;
export const stringOnly=name=>name==='bezel'||name==='agentic';
export const canonical=items=>hash(JSON.stringify(items)+'\n');

// Benchmark control only. One fixed clock, configuration, provider and
// headless environment per instance make source alone a sufficient key.
// UTF-8 payload accounting is deterministic, not a JS-heap measurement.
export function memoize(render,records,maxBytes=budget){
  const table=new Map();
  let entries;
  function clear(){
    table.clear();
    entries={hits:0,misses:0,evictions:0,bytes:0};
  }
  clear();
  function draw(source){
    let item=table.get(source);
    if(item){
      entries.hits++;
      table.delete(source);
      table.set(source,item);
    }else{
      entries.misses++;
      const value=render(source);
      const bytes=Buffer.byteLength(source)+Buffer.byteLength(records?JSON.stringify(value):value);
      if(bytes<=maxBytes){
        while(entries.bytes+bytes>maxBytes){
          const oldest=table.keys().next().value;
          entries.bytes-=table.get(oldest).bytes;
          table.delete(oldest);
          entries.evictions++;
        }
        item={bytes,value};
        table.set(source,item);
        entries.bytes+=bytes;
      }else return value;
    }
    const {value}=item;
    return records?{...value,links:value.links.map(link=>({...link}))}:value;
  }
  return {draw,clear,snapshot:()=>({...entries,entries:table.size})};
}

async function renderer({engine,file,mode,observe}){
  const direct=mode==='default';
  const options=Object.freeze({now});
  if(engine==='bezel'){
    // Trident's adapter exposes a string function. Its clock uses Date.
    const realm={TextDecoder,TextEncoder,atob,Date:class extends Date {
      static now(){return now}
      constructor(...args){if(args.length)super(...args);else super(now)}
    }};
    runInNewContext(readFileSync(file,'utf8'),realm);
    return {draw:realm.bezelRender};
  }
  if(engine==='agentic'){
    delete process.env.AGENTIC_MERMAID_EXPERIMENTS;
    process.env.AGENTIC_MERMAID_ELK_CACHE=direct?'1':'0';
    const events={};
    if(observe)globalThis[Symbol.for('agentic-mermaid.performance-observer.v1')]=event=>{
      if(event.kind==='cache'){
        const key=event.owner+'/'+event.outcome;
        events[key]=(events[key]??0)+1;
      }
    };
    const {renderMermaidSVG}=await import(pathToFileURL(file));
    const date=Object.freeze({ganttToday:new Date(now).toISOString().slice(0,10)});
    return {draw:source=>renderMermaidSVG(source,date),observer:observe?()=>({...events}):undefined};
  }
  const api=await import(pathToFileURL(file));
  const draw=source=>api.render(source,options);
  if(engine!=='siren' && engine!=='node')return {draw};
  if(!direct)api.configureCache({enabled:false});
  api.clearCache();
  const stats=api.cacheStats();
  assert.equal(stats.enabled,direct);
  assert.equal(stats.maxBytes,budget);
  return {draw,clear:api.clearCache,snapshot:api.cacheStats};
}

function describe(value){
  const string=typeof value==='string';
  const svg=string?value:value.svg;
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  if(!string){
    // Explicitly bound the copy contract used by the record memoizer.
    assert.ok(Array.isArray(value.links));
    for(const [key,v] of Object.entries(value))if(key!=='links')
      assert.ok(typeof v==='string' || Number.isFinite(v),key);
    for(const link of value.links)for(const part of Object.values(link))
      assert.ok(typeof part==='string' || typeof part==='boolean');
  }
  return {bytes:Buffer.byteLength(svg),svg:hash(svg),record:string?undefined:hash(JSON.stringify(value))};
}

async function run(spec){
  const {mode,rows,engine,observe}=spec;
  const base=await renderer(spec);
  if(mode==='reference')return rows.map(({source})=>describe(base.draw(source)));
  const outer=mode==='record'||mode==='svg';
  const records=mode==='record' || (!outer && !stringOnly(engine));
  const project=!stringOnly(engine) && !records?source=>base.draw(source).svg:base.draw;
  const {draw,clear,snapshot}=outer?memoize(project,records):base;
  const batches=[],samples={},events={};
  function pass(list){
    const results=new Array(list.length);
    let bytes=0;
    const start=observe?0n:process.hrtime.bigint();
    for(let i=0;i<list.length;i++){
      const value=draw(list[i].source);
      results[i]=value;
      bytes+=Buffer.byteLength(records?value.svg:value);
    }
    const ms=observe?0:Number(process.hrtime.bigint()-start)/1e6;
    batches.push({list,results,bytes});
    return ms;
  }
  function phase(name,list,repeats){
    const before=snapshot?.();
    const old=base.observer?.();
    const times=Array.from({length:repeats},()=>pass(list));
    const after=snapshot?.();
    const sample=samples[name]={};
    if(!observe)sample.times=times;
    if(after){
      const {hits,misses,bypasses=0,evictions,bytes,entries}=after;
      const calls=list.length*repeats;
      const counts={hits:hits-before.hits,misses:misses-before.misses,
        bypasses:bypasses-(before.bypasses??0),evictions:evictions-before.evictions,bytes,entries};
      assert.equal(counts.hits+counts.misses+counts.bypasses,calls);
      assert.ok(bytes>=0 && bytes<=budget && entries>=0);
      sample.cache=counts;
    }
    if(old){
      events[name]=Object.fromEntries(Object.entries(base.observer()).map(([k,v])=>[k,v-(old[k]??0)]));
    }
  }
  phase('empty',rows,1);
  // The first call above and two further passes warm both JIT and caches.
  pass(rows);
  pass(rows);
  phase('steady',rows,observe?1:7);
  const hot=rows.slice(0,hotCount);
  pass(hot);
  pass(hot);
  phase('local',hot,observe?1:7);
  // No reset method exists on Agentic Mermaid. A partially primed direct
  // pass after prior full passes would not be a half-filled control.
  if(engine!=='agentic' || mode!=='default'){
    clear?.();
    const prefix=rows.filter((_,i)=>i%2===0);
    pass(prefix);
    pass(prefix);
    phase('mixed',rows,1);
  }
  // Verification after the last call avoids placing hashing/GC work
  // between timed passes. Check each occurrence, not just the byte total.
  for(const {list,results,bytes} of batches){
    assert.equal(bytes,list.reduce((total,row)=>total+row.bytes,0));
    for(let i=0;i<results.length;i++){
      const expected=list[i],value=results[i];
      assert.equal(records?hash(JSON.stringify(value)):hash(value),
        records?expected.record:expected.svg,expected.id);
    }
  }
  const stats=base.snapshot?.();
  if(stats && mode!=='default'){
    assert.equal(stats.hits+stats.entries+stats.bytes,0);
    assert.equal(stats.enabled,false);
  }
  return {samples,events:base.observer?events:undefined};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  process.stdout.write(JSON.stringify(await run(JSON.parse(readFileSync(0,'utf8')))));
