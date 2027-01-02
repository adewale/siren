// An option hit on one example is not proof of family-wide support.
// Keep default and changed outcomes separate so fixes remain visible.
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import {documents} from '../tests/edits.mjs';
import {now,checkSvg} from '../tests/runner.mjs';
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
const report={reference:lock.commit,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  corpus:hash(JSON.stringify(docs.map(r=>[r.id,r.source]))),module:hash(readFileSync('dist/index.js')),documents:docs.length,probes:{}};
const failures=[];
for(const [name,options] of Object.entries({
  fontFamily:{fontFamily:'Serif'},fontSize:{fontSize:20},padding:{padding:32},
  responsive:{responsive:false},prefix:{idPrefix:'probe-'},
  direction:{maxWidth:90,autoDirection:true},theme:{config:{theme:'dark'}},
  pieLabels:{config:{pie:{textPosition:0.25}}},
  monospace:{monospace:['attributes','members','files','messages']}
})){
  let effective=0,exact=0,changedExact=0;
  const families={};
  docs.forEach(({source,id},index)=>{
    const expected=observe(pele,source,options),actual=observe(siren,source,options);
    const changed=!isDeepStrictEqual(baseline[index],expected);
    const fields=compare(expected,actual);
    const family=baseline[index].type;
    assert.ok(family && expected.svg,id+' must have reference output');
    if(actual.svg)checkSvg(actual.svg,actual.type);
    const row=families[family]??={total:0,effective:0,changedExact:0,exact:0};
    row.total++;
    if(changed){effective++;row.effective++}
    if(fields.length)failures.push({id,name,changed,fields,
      expected:hash(expected.svg),actual:actual.svg?hash(actual.svg):actual.error});
    else {exact++;row.exact++;if(changed){changedExact++;row.changedExact++}}
  });
  assert.equal(Object.keys(families).length,33);
  report.probes[name]={options,effective,changedExact,exact,families};
  console.log(name,effective?changedExact+'/'+effective+' on effective cases':'no reference change',exact+'/'+docs.length,'overall');
}
// Protect individual cases. Equal counts cannot hide a new regression
// offset by an improvement elsewhere. Keep the raw verdict separate.
report.differences=failures.length;
report.differenceHash=hash(JSON.stringify(failures));
report.status=failures.length?'different':'matched';
writeFileSync('dist/feature-matrix.json',JSON.stringify(report,null,2)+'\n');
writeFileSync('dist/option-differences.json',JSON.stringify(failures,null,2)+'\n');
if(process.argv.includes('--check-report')){
  const baseline=JSON.parse(readFileSync('docs/data/feature-matrix.json'));
  // Compare behavior across different builds. Revisions and executable
  // digests identify a run, but can change without changing its results.
  for(const key of ['reference','corpus','documents','probes','differences','differenceHash','status']){
    assert.deepEqual(report[key],baseline[key],key+' changed. Review dist/option-differences.json');
  }
  console.log('Option report reproduced. Strict feature verdict:',report.status,failures.length,'differences');
}
if(process.argv.includes('--strict') && failures.length)process.exitCode=1;
