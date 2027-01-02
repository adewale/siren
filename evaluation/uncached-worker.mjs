// Same length-prefixed inputs, clock, pass order and byte accounting as
// ports/resources/siren.blood.in. No re-instantiation between documents.
import assert from 'node:assert/strict';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const [file,log,mode]=process.argv.slice(2);
const api=await import(pathToFileURL(file));
api.configureCache({enabled:false});
api.clearCache();
const options=Object.freeze({now:Date.UTC(2026,0,15,12)});
const input=readFileSync(0),sources=[];
for(let at=0;at<input.length;){
  const n=input.readUInt32LE(at);
  at+=4;
  assert.ok(at+n<=input.length);
  sources.push(input.toString('utf8',at,at+n));
  at+=n;
}
assert.ok(sources.length);

function counters(draws){
  const {enabled,hits,misses,entries,bytes,bypasses}=api.cacheStats();
  assert.equal(enabled,false);
  assert.equal(hits,0);
  assert.equal(misses,0);
  assert.equal(bypasses,draws);
  assert.equal(entries,0);
  assert.equal(bytes,0);
  return {enabled,hits,misses,entries,bytes,bypasses};
}

if(mode==='--verify'){
  const frames=[];
  for(const source of sources){
    const data=Buffer.from(api.render(source,options).svg);
    const length=Buffer.allocUnsafe(4);
    length.writeUInt32LE(data.length);
    frames.push(length,data);
  }
  counters(sources.length);
  writeFileSync(1,Buffer.concat(frames));
}else{
  assert.equal(mode,undefined);
  assert.equal(sources.length,522);
  const times=[];
  let bytes;
  for(let i=0;i<10;i++){
    let total=0;
    const start=process.hrtime.bigint();
    for(const source of sources)total+=Buffer.byteLength(api.render(source,options).svg,'utf8');
    const ms=Number(process.hrtime.bigint()-start)/1e6;
    bytes??=total;
    assert.equal(total,bytes);
    if(i>=3)times.push(ms);
  }
  appendFileSync(log,JSON.stringify(counters(sources.length*10))+'\n');
  writeFileSync(1,JSON.stringify({times,bytes}));
}
