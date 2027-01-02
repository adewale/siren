// Hold the ESM adapter, data and input order fixed. Isolate the first
// traversal after 30 calls from subsequent traversals. Default to the
// byte-matched documentation set. Trident mode requires its own full check.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';
import {documents} from '../tests/edits.mjs';
import {verifyCheckout} from '../tools/checkout.mjs';
import assert from 'node:assert/strict';

verifyCheckout();
const trident=process.argv.includes('--trident');
const sources=(trident?readFixtures('trident'):documents()).map(x=>x.source);
const scripts=['pele','@ade_oshineye/siren'].map(name=>readFileSync(new URL(import.meta.resolve(name)),'utf8'));
const warmed=JSON.parse(readFileSync(trident?'dist/browser-davebench.json':'dist/browser-profile.json'));
assert.equal(warmed.corpus,hash(JSON.stringify(sources)));
assert.equal(warmed.cases,trident?1306:522);
assert.equal(warmed.rejected,sources.length-warmed.cases);
assert.deepEqual(scripts.map(hash),warmed.modules);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
const trials=[];
try {
  assert.equal(warmed.chromium,browser.version());
  for(let trial=0;trial<6;trial++){
    const row={};
    for(const i of trial%2?[0,1]:[1,0]) {
      const page=await browser.newPage({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
      await page.route('**/*',r=>r.abort());
      const result=await page.evaluate(async({sources,code})=>{
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        const api=await import(url);
        URL.revokeObjectURL(url);
        const options={now:Date.UTC(2026,0,15,12)};
        const pass=batch=>{
          const start=performance.now();
          let characters=0;
          const errors=[];
          for(let j=0;j<batch.length;j++) {
            try{characters+=api.render(batch[j],options).svg.length}
            catch(e){if(!(e instanceof api.PeleError))throw e;errors.push(j)}
          }
          return {ms:performance.now()-start,characters,errors};
        };
        pass(sources.slice(0,30));
        return [pass(sources),pass(sources),pass(sources)];
      },{sources,code:scripts[i]});
      await page.close();
      for(const r of result) {
        assert.equal(r.errors.length,warmed.rejected);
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
  writeFileSync(trident?'dist/browser-trident-start.json':'dist/browser-start.json',JSON.stringify({chromium:browser.version(),modules:warmed.modules,
    corpus:warmed.corpus,sources:sources.length,completed:warmed.cases,warmups:30,trials,summary},null,2)+'\n');
  console.table(summary);
}finally{await browser.close()}
