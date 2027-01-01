import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {reviewInputs} from './review-inputs.mjs';
const {cases,lock,jsSha256,name,gallery,missing}=reviewInputs();
const report=JSON.parse(readFileSync('dist/'+name+'.json'));
assert.equal(report.jsSha256,jsSha256);
const pairs=report.rows.map((row,i)=>{
  const {id,source,pele,siren}=cases[i];
  assert.equal(id,row.id);
  return {...row,source,original:pele.svg,port:row.exact?null:siren.svg};
});
const payload=gzipSync(JSON.stringify({pairs,missing,version:lock.tag,sha:report.revision,stats:report.summary}),{level:9});
const html=readFileSync('evaluation/gallery.html','utf8');
writeFileSync('dist/'+gallery+'.html',html.replace('__ARCHIVE__',payload.toString('base64')));
