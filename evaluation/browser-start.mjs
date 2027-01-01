// Hold the ESM adapter, data and input order fixed. Isolate the first
// traversal after DaveBench's short warmup from subsequent traversals.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';
import assert from 'node:assert/strict';

const sources=readFixtures('trident').map(x=>x.source);
const scripts=['pele','@adewale/siren'].map(name=>readFileSync(new URL(import.meta.resolve(name)),'utf8'));
const warmed=JSON.parse(readFileSync('dist/browser-davebench.json'));
assert.deepEqual(scripts.map(hash),warmed.modules);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
const trials=[];
try {
  for(let trial=0;trial<6;trial++){
    const row={};
    for(const i of trial%2?[0,1]:[1,0]) {
      const page=await browser.newPage({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
      await page.route('**/*',r=>r.abort());
      const result=await page.evaluate(async({sources,code})=>{
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        const api=await import(url);
        URL.revokeObjectURL(url);
        const pass=batch=>{
          const start=performance.now();
          let characters=0;
          const errors=[];
          for(let j=0;j<batch.length;j++) {
            try{characters+=api.render(batch[j]).svg.length}
            catch(e){if(!(e instanceof api.PeleError))throw e;errors.push(j)}
          }
          return {ms:performance.now()-start,characters,errors};
        };
        pass(sources.slice(0,30));
        return [pass(sources),pass(sources),pass(sources)];
      },{sources,code:scripts[i]});
      await page.close();
      for(const r of result) {
        assert.equal(r.errors.length,36);
        assert.equal(r.characters,result[0].characters);
      }
      row[i?'siren':'pele']=result;
    }
    for(let j=0;j<3;j++) {
      assert.deepEqual(row.pele[j].errors,row.siren[j].errors);
      assert.equal(row.pele[j].characters,row.siren[j].characters);
    }
    trials.push({pele:row.pele.map(x=>x.ms),siren:row.siren.map(x=>x.ms)});
  }
  const summary={};
  for(const key of ['pele','siren'])summary[key]=[0,1,2].map(i=>{
    const sorted=trials.map(r=>r[key][i]).sort((a,b)=>a-b);
    return (sorted[2]+sorted[3])/2;
  });
  writeFileSync('dist/browser-start.json',JSON.stringify({chromium:browser.version(),modules:warmed.modules,
    sources:sources.length,completed:1306,warmups:30,trials,summary},null,2)+'\n');
  console.table(summary);
}finally{await browser.close()}
