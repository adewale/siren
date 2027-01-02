// A counterfactual with the same options, binary, diagnostics and host.
// Only turn off the three new recognizers. Never time these modules.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {documents,replayEdit} from '../tests/edits.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';
import {now} from '../tests/runner.mjs';

const build=readFileSync('dist/index.js','utf8');
const report=JSON.parse(readFileSync('dist/compatibility.json'));
assert.equal(hash(build),report.moduleHash);
assert.deepEqual(report.missing,[]);
const docs=documents(),panels={docs};
for(const key of ['drawing','mermaid13','trident','upstream'])panels[key]=readFixtures(key);
for(const key of ['mutations','extension']){
  const {rows}=JSON.parse(readFileSync(report.directory+'/'+key+'.json'));
  panels[key]=rows.map(row=>replayEdit(docs,row));
}
async function instrument(active){
  const code=build+`
    export let admitted;
    const original=simplePublicSource;
    simplePublicSource=(type,text,...args)=>{
      admitted=undefined;
      const test=type==='er'||type==='gitGraph'||(type==='flowchart' && text.includes('@{'));
      if(test && !${active})return false;
      const accept=original(type,text,...args);
      if(accept && test)admitted=type;
      return accept;
    };
    export function reset(){admitted=undefined}
    configureCache({enabled:false});
  `;
  return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
}
const candidate=await instrument(true),full=await instrument(false);
const options=Object.freeze({now});
function observe(api,source){
  api.reset();
  try{return api.render(source,options)}
  catch(error){
    if(!(error instanceof api.PeleError))throw error;
    const {code,message,line,column,snippet,type,mermaidType}=error;
    return {code,message,line,column,snippet,type,mermaidType};
  }
}
const counts={},unique=new Set();
let total=0,admitted=0;
for(const [key,rows] of Object.entries(panels)){
  const c=counts[key]={inputs:rows.length,flowchart:0,gitGraph:0,er:0};
  total+=rows.length;
  for(const {id,source} of rows){
    const actual=observe(candidate,source);
    if(!candidate.admitted)continue;
    c[candidate.admitted]++;
    admitted++;
    unique.add(source);
    assert.equal(full.parse(source).type,candidate.admitted,id);
    assert.deepEqual(actual,observe(full,source),id);
  }
}
assert.equal(total,19915);
assert.ok(counts.docs.flowchart>0 && counts.docs.gitGraph>0 && counts.docs.er>0);
for(const api of [candidate,full]){
  const {bytes,entries,hits,enabled}=api.cacheStats();
  assert.equal(enabled,false);
  assert.equal(bytes+entries+hits,0);
}
console.log(JSON.stringify({driver:hash(readFileSync(import.meta.filename)),module:report.moduleHash,
  reference:report.reference,now,counts,total,admitted,distinct:unique.size},null,2));
