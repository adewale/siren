// Diagnostic, independent of Trident's ranked campaign. Use precisely
// Trident's browser build of Ondine, not the fast Node compiler binary.
import {chromium} from 'playwright-core';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {readFixtures} from '../tests/differential.mjs';
const [directory,baseline]=process.argv.slice(2);
const peer=JSON.parse(readFileSync(directory)).find(row=>row.node.id==='wevm/ondine').browser;
assert.equal(peer.version,'0.0.3');
const assets={
  before:readFileSync(baseline),siren:readFileSync('dist/index.js'),
  stream:readFileSync('dist/browser.js'),factory:readFileSync('js/siren.mjs'),
  'siren-web.wasm':readFileSync('dist/siren-web.wasm'),
  ondine:readFileSync(join(peer.root,peer.entry)),
  'all.wasm':readFileSync(join(peer.root,'all.wasm'))
};
const modules=Object.fromEntries(Object.entries(assets).map(([key,bytes])=>[key,hash(bytes)]));
assert.equal(modules.before,'9bf7180b0c78feec029c5dc1212647d7820691c0114f15b6d399e8b6b55994d9');
assert.equal(modules.ondine,'0fd3420d1cc8f9e06174d4b0e29c624005a15ddc0903069a61980c8c1965738d');
assert.equal(modules['all.wasm'],'dfc55a0542b71e496c5f7effbd3e02f7126c0012f8fd84ecb07d5ca7736e3890');
const sources=readFixtures('trident').map(r=>r.source);
const scenarios=['siren','ondine','before','redraw','factory','parse','stream'];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
const samples=[];
try{
  for(let r=0;r<scenarios.length;r++){
    const row={};
    // Each entry occurs once at each ordinal position on fresh pages.
    for(let k=0;k<scenarios.length;k++){
      const scenario=scenarios[(r+k)%scenarios.length];
      const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
      await page.route('**/*',route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='https://siren.test')return route.abort();
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Measurement</title>'});
        const body=assets[pathname.slice(1)];
        if(!Buffer.isBuffer(body))return route.abort();
        return route.fulfill({body,contentType:pathname.endsWith('.wasm')?'application/wasm':'text/javascript'});
      });
      await page.goto('https://siren.test/');
      const stats=await page.evaluate(async({scenario,sources})=>{
        const start=performance.now();
        const lib=await import('/'+(['redraw','parse'].includes(scenario)?'siren':scenario));
        const api=scenario==='ondine'?await globalThis.unifiedLoadOndine():
          scenario==='factory'?await lib.loadSiren(fetch('/siren-web.wasm')):lib;
        const render=scenario==='parse'?s=>api.parse(s):scenario==='redraw'?s=>api.render(s,{}):s=>api.render(s);
        const init=performance.now()-start;
        const unique=Array.from(new Set(sources));
        function run(inputs){
          const failed=[];let passed=0,units=0;const begin=performance.now();
          for(const source of inputs){
            try{
              const value=render(source);
              if(scenario!=='parse')units+=value.svg.length;
              passed++;
            }catch(error){if(!(error instanceof Error))throw error;failed.push(passed+failed.length)}
          }
          return {ms:performance.now()-begin,passed,units,failed};
        }
        const warm=run(sources.slice(0,30));
        const first=run(sources);
        const repeated=run(sources);
        const settled=run(sources);
        const distinct=run(unique);
        return {init,warm,first,repeated,settled,distinct};
      },{scenario,sources});
      await page.close();
      for(const key of ['first','repeated','settled']){
        assert.equal(stats[key].passed,1306,scenario+' '+key);
        assert.equal(stats[key].units,stats.first.units);
      }
      row[scenario]=stats;
    }
    for(const phase of ['warm','first','repeated','settled','distinct']){
      const expected=row.before[phase].failed;
      for(const scenario of scenarios){
        assert.deepEqual(row[scenario][phase].failed,expected,scenario+' '+phase+' failures');
        delete row[scenario][phase].failed;
      }
      row.before[phase].failureHash=hash(JSON.stringify(expected));
    }
    for(const scenario of ['siren','redraw','stream']){
      for(const key of ['first','repeated','settled','distinct']){
        assert.equal(row[scenario][key].units,row.before[key].units,scenario+' '+key);
      }
    }
    samples.push(row);
    console.log('Completed round',r+1);
  }
  const medians=Object.fromEntries(scenarios.map(k=>[k,Object.fromEntries(['first','repeated','settled','distinct'].map(phase=>
    [phase,samples.map(s=>s[k][phase].ms).toSorted((a,b)=>a-b)[samples.length>>1]]))]));
  console.table(medians);
  writeFileSync('dist/ondine.json',JSON.stringify({chromium:browser.version(),modules,
    corpus:hash(JSON.stringify(sources)),inputs:sources.length,unique:new Set(sources).size,warmups:30,medians,samples},null,2)+'\n');
}finally{await browser.close()}
