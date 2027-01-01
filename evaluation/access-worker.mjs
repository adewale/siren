// Copied into the isolated consumer by access.mjs. Never import Siren from
// the checkout here. A probe or benchmark always owns a fresh process.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const [task,runtime,entry]=process.argv.slice(2);
const bun=process.versions.bun;
assert.equal(runtime,bun?'bun':'node');
const {sources,now,review}=JSON.parse(readFileSync('inputs.json'));
const api=await import(entry);
const digest=value=>createHash('sha256').update(value).digest('hex');
const version=bun??process.versions.node;

if(task==='check'){
  const rows=sources.map(source=>{
    try {
      const result=api.render(source,{now});
      assert.ok(typeof result.svg==='string'&&result.svg.includes('<svg'));
      return {ok:true,digest:digest(JSON.stringify(result))};
    } catch(e) {
      if(!(e instanceof api.PeleError))throw e;
      const {code,message,type,mermaidType,line,column,snippet}=e;
      const error={code,message,type,mermaidType,line,column,snippet};
      return {ok:false,digest:digest(JSON.stringify(error)),error};
    }
  });
  console.log(JSON.stringify({version,rows,review:digest(api.render(review,{now}).svg)}));
}else{
  assert.equal(task,'batch');
  const {warmup,samples}=JSON.parse(readFileSync('batch.json'));
  const times=[];
  let expected;
  for(let round=-warmup;round<samples;round++){
    const start=performance.now();
    const rendered=sources.map(source=>api.render(source,{now}));
    const elapsed=performance.now()-start;
    // Consume every output and check that warm-up did not change the answer.
    const sum=digest(JSON.stringify(rendered.map(r=>digest(JSON.stringify(r)))));
    expected??=sum;
    assert.equal(sum,expected);
    if(round>=0)times.push(elapsed);
  }
  console.log(JSON.stringify({version,times,digest:expected}));
}
