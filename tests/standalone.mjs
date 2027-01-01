// Bypass the public model grammar. Check the Blood parser on its own for
// every input. The CLI protocol returns SVG on success and no SVG on a
// classified rejection. Only the package promises detailed JS diagnostics.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createSiren,SirenError} from '@adewale/siren/factory';
import {PeleError,render} from 'pele';
import {streamHost} from './wasi-host.mjs';
import {siren,now} from './runner.mjs';
import {hash} from './contract.mjs';

function expectedSVG(source,clock) {
  try {return render(source,{now:clock}).svg}
  catch(e) {
    if(!(e instanceof PeleError))throw e;
    return null;
  }
}

export function standalone(groups,directory){
  const bytes=readFileSync('dist/siren.wasm');
  const digest=hash(bytes);
  const report=streamHost(bytes,wasi=>compare(groups,directory,wasi,digest));
  assert.equal(hash(readFileSync('dist/siren.wasm')),digest);
  return report;
}

function compare(groups,directory,wasi,wasiDigest){
  const bytes=readFileSync('dist/siren-web.wasm');
  const api=createSiren(bytes),results={};
  const binary=hash(readFileSync('./siren'));
  const artifacts={native:binary,factory:hash(bytes),wasi:wasiDigest};
  const targets={
    wasi,
    native:source=>siren(source,'--now',String(now)),
    factory:source=>{
      try {return api.render(source,{now}).svg}
      catch(e){
        if(!(e instanceof SirenError))throw e;
        return null;
      }
    }
  };
  for(const [name,inputs] of Object.entries(groups)) {
    const rows={native:[],factory:[],wasi:[]};
    for(const {id,source} of inputs){
      // The stream has no clock argument. Use Pele at its fixed epoch,
      // including fresh oracle calls for documents with implicit dates.
      // JS can express a lone surrogate, while a UTF-8 stream cannot.
      // Compare the stream against the exact bytes delivered to its stdin.
      // Keep the original JS observation and its separate source hash.
      const wire=source.toWellFormed();
      const scheduled=expectedSVG(source,now),epoch=expectedSVG(wire,0);
      const native=wire===source?scheduled:expectedSVG(wire,now);
      for(const [target,draw] of Object.entries(targets)){
        const expected=target==='wasi'?epoch:target==='native'?native:scheduled;
        const diff=[];
        let actual;
        const input=target==='factory'?source:wire;
        try {actual=draw(input)}
        catch(e) {throw Error(target+' failed on '+name+'/'+id,{cause:e})}
        if(actual!==expected)diff.push(actual===null || expected===null?'acceptance':'svg');
        rows[target].push({id,sourceHash:hash(source),
          ...(wire===source?{}:{utf16:hash(Buffer.from(source,'utf16le')),transport:target==='factory'?'js':'utf8'}),
          expected:expected===null?null:hash(expected),
          actual:actual===null?null:hash(actual),differences:diff});
      }
    }
    for(const [target,observations] of Object.entries(rows)){
      const key=target+'-'+name;
      const count=f=>observations.filter(f).length;
      assert.ok(observations.length>0);
      assert.equal(new Set(observations.map(r=>r.id)).size,inputs.length);
      const exact=count(r=>r.expected!==null&&!r.differences.length);
      const rejectedByBoth=count(r=>r.expected===null&&r.actual===null);
      const summary={total:inputs.length,unique:new Set(observations.map(r=>r.sourceHash)).size,
        pele:count(r=>r.expected!==null),siren:count(r=>r.actual!==null),
        exact,renderMatch:exact,rejectedByBoth,incompatible:count(r=>r.differences.length),
        byField:{acceptance:count(r=>r.differences.includes('acceptance')),svg:count(r=>r.differences.includes('svg'))}};
      assert.equal(summary.total,summary.exact+summary.rejectedByBoth+summary.incompatible);
      results[key]=summary;
      const artifact=artifacts[target],clock=target==='wasi'?0:now;
      writeFileSync(directory+'/'+key+'.json',JSON.stringify({suite:key,artifact,clock,summary,rows:observations})+'\n');
      console.log(key,summary);
    }
  }
  assert.equal(hash(readFileSync('./siren')),binary);
  assert.equal(hash(readFileSync('dist/siren-web.wasm')),hash(bytes));
  return results;
}
