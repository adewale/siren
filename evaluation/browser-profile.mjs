// Complement Trident totals with a paired, same-page browser measurement.
// Keep Playwright transport, source preparation and correctness checks
// outside the timed region. Use full batches to reduce timer quantization.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {readFixtures} from '../tests/differential.mjs';
import {documents} from '../tests/edits.mjs';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
import {hash} from '../tests/contract.mjs';
verifyCheckout();
const trident=process.argv.includes('--trident');
const customLimit=process.argv.includes('--custom-limit');
assert.ok(!(trident&&customLimit),'Run each control separately');
// The full comparison accounts for the 36 dual rejections. This timing
// control isolates successful draws from exceptions and transport work.
const sources=(trident?readFixtures('trident'):documents()).map(({source})=>source);
const scripts=['pele','@ade_oshineye/siren'].map(name=>readFileSync(new URL(import.meta.resolve(name)),'utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
try{
  const page=await browser.newPage({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
  await page.route('**/*',r=>r.abort());
  const {rounds,cases}=await page.evaluate(async({scripts,sources,customLimit})=>{
    const load=async code=>{
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      try{return await import(url)}finally{URL.revokeObjectURL(url)}
    };
    const [pele,siren]=await Promise.all(scripts.map(load));
    const options={now:Date.UTC(2026,0,15,12),...(customLimit?{limit:50001}:{})};
    const engines={pele,siren};
    const accepted=[];
    function render(lib,src) {
      try { return lib.render(src,options) }
      catch(e){if(e instanceof lib.PeleError)return {error:e.code};throw e}
    }
    for(const src of sources) {
      const a=render(pele,src),b=render(siren,src);
      if(a.error||b.error){
        if(a.error!==b.error)throw Error('Unmatched rejection');
        continue;
      }
      accepted.push(src);
      if(a.svg!==b.svg||a.type!==b.type||a.mermaidType!==b.mermaidType||
        JSON.stringify(a.links)!==JSON.stringify(b.links)||a.width!==b.width||a.height!==b.height)
        throw Error('Unmatched browser output. Check tests/chromium.mjs');
    }
    const rounds=[];
    let consumed=0;
    for(let r=-3;r<12;r++){
      let seed=424242+r;
      const cases=accepted.slice();
      for(let i=cases.length-1;i>0;i--){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const j=seed%(i+1);
        [cases[i],cases[j]]=[cases[j],cases[i]];
      }
      const order=r%2?['pele','siren']:['siren','pele'];
      const row={order};
      for(const name of order){
        const {render}=engines[name];
        const start=performance.now();
        for(const src of cases)consumed+=render(src,options).svg.length;
        row[name]=performance.now()-start;
      }
      if(r>=0)rounds.push(row);
    }
    if(!consumed)throw Error('Missing results');
    return {rounds,cases:accepted.length};
  },{scripts,sources,customLimit});
  assert.equal(rounds.length,12);
  assert.equal(cases,trident?1306:522);
  const summary={};
  for(const name of ['pele','siren']){
    const t=rounds.map(r=>r[name]).sort((a,b)=>a-b);
    summary[name]={medianMs:(t[5]+t[6])/2,minMs:t[0],maxMs:t.at(-1)};
  }
  const report={cases,corpus:hash(JSON.stringify(sources)),options:customLimit?{limit:50001}:{},rejected:sources.length-cases,chromium:browser.version(),pele:lock.commit,modules:scripts.map(hash),rounds,summary};
  writeFileSync(trident?'dist/browser-davebench.json':customLimit?'dist/browser-limit.json':'dist/browser-profile.json',JSON.stringify(report,null,2)+'\n');
  console.table(summary);
}finally{await browser.close()}
