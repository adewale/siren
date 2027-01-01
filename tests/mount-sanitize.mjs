// sanitize runs user code between rendering and committing the new DOM.
// An update it starts takes precedence over the interrupted outer draw.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';

const code=readFileSync('dist/index.js','utf8');
const sources={
  Initial:'flowchart LR\nA[InitialRaw]',
  Outer:'sequenceDiagram\nAlice->>Bob: OuterRaw',
  Inner:'pie\n"InnerRaw": 1',
  Follow:'flowchart LR\nA[FollowRaw]'
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true});
try {
  const page=await browser.newPage({offline:true});
  const trace=await page.evaluate(async ({code,sources})=>{
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    const {mount}=await import(url);
    URL.revokeObjectURL(url);
    const host=document.body.appendChild(document.createElement('div'));
    host.style.width='800px';
    const sanitized=[],inserted=[],callbacks=[],errors=[];
    // Include nodes removed again before the next paint. Checking only
    // the final DOM would miss a transient insertion of raw output.
    const observer=new MutationObserver(records=>{
      for(const record of records)for(const node of record.addedNodes)
        inserted.push(node.outerHTML??node.textContent);
    });
    observer.observe(host,{childList:true,subtree:true});
    const label=svg=>svg.match(/(Initial|Outer|Inner|Follow)Raw/)?.[1];
    const handle=mount(host,sources.Initial,{
      zoom:false,maxWidth:800,
      sanitize(svg){
        const name=label(svg);
        sanitized.push(name);
        if(name==='Outer')handle.update(sources.Inner);
        const safe=document.createElement('span');
        safe.textContent='Safe '+name;
        return safe;
      },
      onRender(result){callbacks.push([result.type,label(result.svg),host.textContent])},
      onError(error){errors.push(error.message)}
    });
    const snapshot=()=>[handle.source,handle.result?.type,label(handle.result.svg),host.textContent,handle.error?.message??null];
    handle.update(sources.Outer);
    const nested=snapshot();
    handle.update(sources.Follow);
    const follow=snapshot();
    await Promise.resolve(); // Deliver all synchronous mutation records.
    observer.disconnect();
    handle.destroy();
    return {sanitized,inserted,callbacks,errors,nested,follow};
  },{code,sources});
  assert.deepEqual(trace.errors,[]);
  assert.deepEqual(trace.sanitized,['Initial','Outer','Inner','Follow']);
  assert.doesNotMatch(trace.inserted.join(''),/Raw|<svg/i);
  assert.deepEqual(trace.nested,[sources.Inner,'pie','Inner','Safe Inner',null]);
  assert.deepEqual(trace.follow,[sources.Follow,'flowchart','Follow','Safe Follow',null]);
  assert.deepEqual(trace.callbacks,[
    ['flowchart','Initial','Safe Initial'],['pie','Inner','Safe Inner'],['flowchart','Follow','Safe Follow']
  ]);
  assert.deepEqual(trace.inserted,['Initial','Inner','Follow'].map(name=>'<span>Safe '+name+'</span>'));
  console.log('Reentrant sanitization kept the latest model, DOM and callbacks');
} finally {await browser.close()}
