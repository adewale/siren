// The streamed entry keeps the complete public registry. Exercise both
// MIME paths and check output against the synchronous embedded package.
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {documents} from './edits.mjs';
const assets=new Map(['browser.js','index.js','siren-web.wasm'].map(f=>['/'+f,readFileSync('dist/'+f)]));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
try{
  for(const mime of ['application/wasm','application/octet-stream','Application/Wasm']){
    const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
    let fetched=0;
    await page.route('**/*',route=>{
      const {pathname,origin}=new URL(route.request().url());
      if(origin!=='https://siren.test')return route.abort();
      if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title>'});
      const body=assets.get(pathname);
      if(!body)return route.abort();
      const wasm=pathname.endsWith('.wasm');
      if(wasm)fetched++;
      return route.fulfill({contentType:wasm?mime:'text/javascript',body});
    });
    await page.goto('https://siren.test/');
    const report=await page.evaluate(async examples=>{
      let streamed=0,frames=0;
      const direct=Uint8Array.prototype.setFromBase64;
      if(direct)Uint8Array.prototype.setFromBase64=function(...args){
        frames++;
        return direct.apply(this,args);
      };
      const compile=WebAssembly.compileStreaming;
      WebAssembly.compileStreaming=(...args)=>{streamed++;return compile(...args)};
      const [embedded,external]=await Promise.all([import('/index.js'),import('/browser.js')]);
      const check=(a,b,id)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(id)};
      check(Object.keys(embedded),Object.keys(external),'export surface');
      const now=Date.UTC(2026,0,15,12);
      for(const {source,id} of examples){
        const expected=embedded.render(source,{now});
        check(external.render(source,{now}),expected,id);
        check(external.render(external.parse(source),{now}),expected,id);
      }
      for(const api of [external,embedded]){
        try{api.render('info junk');throw Error('Accepted invalid input')}
        catch(e){if(!(e instanceof api.PeleError) || e.code!=='syntax')throw e}
      }
      // The external grammar and drawing host share one policy. Changing
      // it must not reset an independent, already-warm embedded module.
      const source='flowchart LR\nA[Begin] --> B[End]';
      const saved=embedded.cacheStats();
      external.clearCache();
      check(external.cacheStats().entries,0,'streamed reset');
      const first=external.render(source);
      check(external.render(source),first,'preview');
      const stats=external.cacheStats();
      check(stats.hits,1,'streamed drawing hit');
      check(stats.validation.hits,1,'streamed validation hit');
      if(!stats.widths.entries)throw Error('Expected cached canvas measurements');
      external.configureCache({enabled:false});
      check(external.render(source),first,'cache-off');
      check(external.cacheStats().entries,0,'disabled streamed cache');
      check(external.cacheStats().widths.hits,0,'disabled canvas cache');
      check(embedded.cacheStats(),saved,'independent policies');
      if(direct && frames!==1)throw Error('Expected a single direct decode for the embedded renderer');
      return {streamed,count:examples.length};
    },documents());
    assert.equal(fetched,1);
    assert.deepEqual(report,{streamed:Number(mime==='application/wasm'),count:522});
    await page.close();
    console.log(mime,'522 source and parsed drawings match embedded output');
  }
}finally{await browser.close()}
