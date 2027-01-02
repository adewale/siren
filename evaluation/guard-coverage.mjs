// Audit source eligibility separately from cache hits. Record repeats as
// corpus occurrences, not as proof of savings on warm or duplicate calls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {documents,replayEdit} from '../tests/edits.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';

const [previous,directory=JSON.parse(readFileSync('dist/compatibility.json')).directory]=process.argv.slice(2);
assert.ok(previous && directory,'Pass the older index.js and run npm test first');
const modules=[];
async function inspect(path){
  const body=readFileSync(path,'utf8');
  modules.push(hash(body));
  const code=body+'\nexport {simplePublicSource,modelSyntax};';
  return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
}
const old=await inspect(previous);
const current=await inspect('dist/index.js');
const docs=documents();
const groups={docs};
for(const name of ['drawing','mermaid13','trident','upstream'])groups[name]=readFixtures(name);
for(const name of ['mutations','extension']){
  const {rows}=JSON.parse(readFileSync(directory+'/'+name+'.json'));
  groups[name]=rows.map(row=>replayEdit(docs,row));
}
const options={now:1768478400000};
function outcome(api,source){
  try{return api.render(source,options)}
  catch(error){
    if(!(error instanceof api.PeleError))throw error;
    const {code,message,line,column,snippet,type,mermaidType}=error;
    return {code,message,line,column,snippet,type,mermaidType};
  }
}
const counts={},unique=new Set();
const total={inputs:0,eligible:0,additional:0,retired:0};
for(const [key,rows] of Object.entries(groups)){
  const c=counts[key]={inputs:rows.length,eligible:0,additional:0,retired:0};
  for(const {id,source} of rows){
    let type;
    try{type=current.detectType(source)}
    catch(e){if(e instanceof current.PeleError)continue;throw e}
    if(!['timeline','journey','sequence','packet'].includes(type))continue;
    const before=old.simplePublicSource(type,source);
    const after=current.simplePublicSource(type,current.modelSyntax.preprocess(source).text);
    if(!after && !before)continue;
    if(after){
      c.eligible++;
      old.parse(source);
      current.parse(source);
      if(!before){c.additional++;unique.add(source)}
    }else c.retired++;
    assert.deepEqual(outcome(current,source),outcome(old,source),id);
  }
  for(const field of Object.keys(total))total[field]+=c[field];
}
assert.equal(total.inputs,19915);
console.log(JSON.stringify({driver:hash(readFileSync(import.meta.filename)),modules,options,counts,total,
  uniqueAdditional:unique.size},null,2));
