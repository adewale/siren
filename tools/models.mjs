// Require a complete finite check and an actual counterexample for each
// negative control. A timeout or a malformed model cannot satisfy either.
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {hash} from '../tests/contract.mjs';
import assert from 'node:assert/strict';

const rows=[];
function run(path,config,mutant) {
  const result=spawnSync('node_modules/.bin/everystate',['-json','-config',config,path],
    {encoding:'utf8',maxBuffer:16*1024*1024});
  if(result.error)throw result.error;
  assert.equal(result.status,mutant?12:0,path+' '+result.stderr+' '+result.stdout.slice(0,400));
  const data=JSON.parse(result.stdout);
  assert.equal(data.status,mutant?'invariant':'ok',config);
  assert.ok(data.distinct>0);
  if(mutant)assert.ok(data.name && data.trace?.length);
  else assert.equal(data.queue,0);
  return data;
}
for (const file of readdirSync('verification').filter(f=>f.endsWith('.tla')).sort()){
  const name=file.slice(0,-4),base='verification/'+name;
  const files=[base+'.tla',base+'.cfg',base+'Broken.cfg'];
  const digests=()=>files.map(p=>hash(readFileSync(p)));
  const inputs=digests();
  const pass=run(files[0],files[1],false);
  const fail=run(files[0],files[2],true);
  assert.deepEqual(inputs,digests(),'Changed model '+name);
  console.log(name,pass.distinct,'states. Negative control violated',fail.name,'at depth',fail.depth);
  rows.push({name,inputs,pass,mutant:{name:fail.name,distinct:fail.distinct,depth:fail.depth,trace:fail.trace}});
}
assert.ok(rows.length>0);
const distinct=rows.reduce((n,r)=>n+r.pass.distinct,0);
console.log(rows.length,'bounded models and counterexamples,',distinct,'distinct states across models');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/models.json',JSON.stringify({distinct,rows},null,2)+'\n');
