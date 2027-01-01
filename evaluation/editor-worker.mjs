// Offline controller probe. Supply site/siren.js from the Blood By Example
// revision in docs/EDITOR.md. Use a pending worker so timing is deterministic.
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';

const js=readFileSync(process.argv[2],'utf8');
assert.equal(hash(js),'5e8af48113d8a772757a83352d9df7b15b49c8123ca0c5abed5b7ceb4236c653');
const names=new Set([...js.matchAll(/el\('([^']+)'\)/g)].map(m=>m[1]));
const body=[...names].map(name=>'<input id="siren-'+name+'">').join('');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
try {
  for(const scenario of ['control','empty','oversize']){
    const page=await browser.newPage();
    await page.route('**/*',r=>r.request().url().endsWith('siren.js')
      ? r.fulfill({body:js,contentType:'text/javascript'})
      : r.fulfill({body,contentType:'text/html'}));
    await page.goto('https://workbench.test/');
    await page.clock.install();
    await page.evaluate(async()=>{
      window.jobs=0;
      window.stops=0;
      window.Worker=class {
        postMessage(){window.jobs++}
        terminate(){window.stops++}
      };
      document.querySelector('#siren-samples').textContent=JSON.stringify({booking:'flowchart LR\n A-->B'});
      const {openSiren}=await import('./siren.js');
      openSiren({store:new Map()},(el,source,changed)=>{window.update=changed;return {}});
    });
    await page.clock.runFor(10);
    await page.evaluate(mode=>{
      if(mode!=='control')window.update(mode==='empty'?'':'a'.repeat(32769));
    },scenario);
    await page.clock.runFor(16000);
    const observation=await page.evaluate(()=>({
      jobs:window.jobs,stops:window.stops,saveDisabled:document.querySelector('#siren-export').disabled,
      error:document.querySelector('#siren-error').textContent
    }));
    assert.equal(observation.jobs,1);
    assert.equal(observation.saveDisabled,true);
    if(scenario==='control')assert.equal(observation.stops,1);
    console.log(scenario,observation);
    await page.close();
  }
} finally{await browser.close()}
