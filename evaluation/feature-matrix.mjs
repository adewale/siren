// An option hit on one example is not proof of family-wide support.
// Keep default and changed outcomes separate so fixes remain visible.
import {writeFileSync,readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@adewale/siren';
import {documents} from '../tests/edits.mjs';
import {now} from '../tests/runner.mjs';
import {lock,verifyCheckout} from '../tools/checkout.mjs';
import {hash,compare} from '../tests/contract.mjs';

verifyCheckout();
const docs=documents();
assert.equal(docs.length,522);
function observe(api,source,options){
  try {return api.render(source,{now,...options})}
  catch(e){
    if(!(e instanceof api.PeleError))throw e;
    return {error:e.code};
  }
}
const baseline=docs.map(({source})=>observe(pele,source,{}));
const report={reference:lock.commit,module:hash(readFileSync('dist/index.js')),documents:docs.length,probes:{}};
const failures=[];
for(const [name,options] of Object.entries({
  fontFamily:{fontFamily:'Serif'},fontSize:{fontSize:20},padding:{padding:32},
  responsive:{responsive:false},prefix:{idPrefix:'probe-'},
  direction:{maxWidth:90,autoDirection:true},theme:{config:{theme:'dark'}},
  monospace:{monospace:['attributes','members','files','messages']}
})){
  let effective=0,exact=0,changedExact=0;
  docs.forEach(({source,id},index)=>{
    const expected=observe(pele,source,options),actual=observe(siren,source,options);
    const changed=!isDeepStrictEqual(baseline[index],expected);
    const fields=compare(expected,actual);
    if(changed)effective++;
    if(fields.length)failures.push({id,name,changed,fields});
    else {exact++; if(changed)changedExact++}
  });
  report.probes[name]={options,effective,changedExact,exact};
  console.log(name,changedExact+'/'+effective,'on effective cases and',exact+'/'+docs.length,'overall');
}
writeFileSync('dist/feature-matrix.json',JSON.stringify(report,null,2)+'\n');
writeFileSync('dist/option-differences.json',JSON.stringify(failures,null,2)+'\n');
