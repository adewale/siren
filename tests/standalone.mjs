// Bypass the public model grammar. Check the Blood parser on its own for
// every input. The CLI protocol returns SVG on success and no SVG on a
// classified rejection. Only the package promises detailed JS diagnostics.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createSiren,SirenError} from '@adewale/siren/factory';
import {PeleError} from 'pele';
import {siren,reference,now} from './runner.mjs';
import {hash} from './contract.mjs';

export function standalone(groups,directory){
  const bytes=readFileSync('dist/siren-web.wasm');
  const api=createSiren(bytes),results={};
  const binary=hash(readFileSync('./siren'));
  const targets={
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
    const rows={native:[],factory:[]};
    for(const {id,source} of inputs){
      let expected=null;
      try {expected=reference(source).svg}
      catch(e){if(!(e instanceof PeleError))throw e}
      for(const [target,draw] of Object.entries(targets)){
        const diff=[];
        let actual;
        try {actual=draw(source)}
        catch(e) {throw Error(target+' failed on '+name+'/'+id,{cause:e})}
        if(actual!==expected)diff.push(actual===null || expected===null?'acceptance':'svg');
        rows[target].push({id,sourceHash:hash(source),expected:expected===null?null:hash(expected),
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
      const artifact=target==='native'?binary:hash(bytes);
      writeFileSync(directory+'/'+key+'.json',JSON.stringify({artifact,summary,rows:observations})+'\n');
      console.log(key,summary);
    }
  }
  assert.equal(hash(readFileSync('./siren')),binary);
  assert.equal(hash(readFileSync('dist/siren-web.wasm')),hash(bytes));
  return results;
}
