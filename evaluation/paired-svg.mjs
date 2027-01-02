// Compare exact delivered modules, without page setup or verification in
// the timed section. One new Chromium context per sample. Each arm runs in
// every position and its reverse. This is a diagnostic, not DaveBench.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';

const [out,...paths]=process.argv.slice(2);
assert.ok(out && [2,3,4].includes(paths.length),'Pass result.json baseline.js candidate.js [other.js ...]');
const modules=paths.map(file=>readFileSync(file));
const inputs=readFixtures('trident').map(row=>row.source);
assert.equal(inputs.length,1342);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
const rounds=[];
const study={driver:hash(readFileSync(import.meta.filename)),browser:browser.version(),modules:modules.map(hash),
  inputs:hash(JSON.stringify(inputs)),warmups:30,now:1768478400000,rounds};
async function run(index){
  const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
  try{
    await page.route('**/*',route=>route.fulfill(route.request().url().endsWith('/api.js')
      ?{contentType:'text/javascript',body:modules[index]}:{contentType:'text/html',body:'<!doctype html>'}));
    await page.goto('https://siren.test/');
    return await page.evaluate(async({inputs,warmups,now})=>{
      Date.now=()=>now;
      const api=await import('/api.js');
      const invoke=source=>{
        try{return api.render(source).svg}
        catch(e){
          if(!(e instanceof api.PeleError))throw e;
          return [e.code,e.message,e.type,e.mermaidType,e.line,e.column,e.snippet];
        }
      };
      for(let i=0;i<warmups;i++)invoke(inputs[i]);
      const results=new Array(inputs.length);
      const start=performance.now();
      for(let j=0;j<inputs.length;j++)results[j]=invoke(inputs[j]);
      const elapsed=performance.now()-start;
      const encoded=new TextEncoder().encode(JSON.stringify(results));
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoded)),
        value=>value.toString(16).padStart(2,'0')).join('');
      return {elapsed,digest,completed:results.filter(r=>typeof r==='string').length};
    },{inputs,warmups:study.warmups,now:study.now});
  }finally{await page.close()}
}
const median=values=>{
  const sorted=values.toSorted((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
};
try{
  const size=modules.length;
  const n=size===4?16:12;
  for(let i=0;i<n;i++){
    const order=modules.map((_,j)=>(j+(i>>1))%size);
    if(i%2)order.reverse();
    const times=[];
    for(const j of order){
      const {elapsed,digest,completed}=await run(j);
      study.digest??=digest;
      assert.equal(digest,study.digest,'Different drawing or error from '+paths[j]);
      assert.equal(completed,1306);
      times[j]=elapsed;
    }
    rounds.push({order,times});
    console.log(i+1,times.map(t=>t.toFixed(1)).join(' '));
  }
  study.summary=modules.map((_,i)=>{
    const ratios=rounds.map(({times})=>times[i]/times[0]);
    return {medianMs:median(rounds.map(r=>r.times[i])),pairedRatio:median(ratios),wins:ratios.filter(x=>x<1).length};
  });
  writeFileSync(out,JSON.stringify(study,null,2)+'\n');
  console.table(study.summary);
}finally{await browser.close()}
