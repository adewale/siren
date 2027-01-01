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
  Invalid:'flowchart LR\nA -->',
  Follow:'flowchart LR\nA[FollowRaw]'
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true});
try {
  const page=await browser.newPage({offline:true});
  const exercise=mode=>page.evaluate(async ({code,sources,mode})=>{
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
    let interrupted=false,replacement;
    const options={
      zoom:false,
      sanitize(svg){
        const name=label(svg);
        sanitized.push(name);
        if(name==='Initial' && mode==='replace' && !interrupted){
          interrupted=true;
          // The first mount has not yet returned its own handle.
          replacement=mount(host,sources.Inner,options);
        }else if(name==='Outer' && !interrupted){
          interrupted=true;
          // A rejected replacement also cancels the outer draw. In this
          // branch a later resize no longer has a sanitizer to protect it.
          if(mode==='reject')handle.update(sources.Invalid,{zoom:false});
          else handle.update(sources.Inner);
        }
        const safe=document.createElement('span');
        safe.textContent='Safe '+name;
        return safe;
      },
      onRender(result){callbacks.push([result.type,label(result.svg),host.textContent])},
      onError(error){errors.push(error.message)}
    };
    const first=mount(host,sources.Initial,options);
    const handle=replacement??first;
    const initial=handle.result;
    const snapshot=()=>[handle.source,handle.result.type,label(handle.result.svg),host.firstElementChild.textContent,
      handle.error?.code??null,!!host.querySelector('.pele-error')];
    const installed=snapshot();
    first.update(sources.Outer); // Must be inert if a new mount took over.
    const nested=snapshot();
    // Exercise the cached natural drawing, independently of the initial
    // check that the interrupted sanitizer did not publish its fragment.
    host.style.width='900px';
    handle.refresh();
    const resized=snapshot();
    const retained=handle.result===initial;
    handle.update(sources.Follow,options);
    if(replacement)first.update(sources.Outer);
    const follow=snapshot();
    await Promise.resolve(); // Deliver all synchronous mutation records.
    observer.disconnect();
    handle.destroy();
    if(replacement)first.destroy();
    host.remove();
    return {sanitized,inserted,callbacks,errors,installed,nested,resized,retained,follow};
  },{code,sources,mode});
  const trace=await exercise('update');
  assert.deepEqual(trace.errors,[]);
  assert.deepEqual(trace.sanitized,['Initial','Outer','Inner','Follow']);
  assert.doesNotMatch(trace.inserted.join(''),/Raw|<svg/i);
  assert.deepEqual(trace.nested,[sources.Inner,'pie','Inner','Safe Inner',null,false]);
  assert.deepEqual(trace.resized,trace.nested);
  assert.deepEqual(trace.follow,[sources.Follow,'flowchart','Follow','Safe Follow',null,false]);
  assert.deepEqual(trace.callbacks,[
    ['flowchart','Initial','Safe Initial'],['pie','Inner','Safe Inner'],['flowchart','Follow','Safe Follow']
  ]);
  assert.deepEqual(trace.inserted,['Initial','Inner','Follow'].map(name=>'<span>Safe '+name+'</span>'));
  const replaced=await exercise('replace');
  assert.deepEqual(replaced.installed,trace.nested,'Initial mount overwrote its replacement');
  assert.deepEqual(replaced.nested,replaced.installed,'Old handle redrew after replacement');
  assert.deepEqual(replaced.resized,replaced.installed);
  assert.equal(replaced.retained,true);
  assert.deepEqual(replaced.follow,trace.follow);
  assert.deepEqual(replaced.sanitized,['Initial','Inner','Follow']);
  assert.deepEqual(replaced.inserted,trace.inserted.slice(1));
  assert.deepEqual(replaced.callbacks,trace.callbacks.slice(1));
  assert.deepEqual(replaced.errors,[]);

  const rejected=await exercise('reject');
  assert.deepEqual(rejected.nested,[sources.Invalid,'flowchart','Initial','Safe Initial','syntax',true]);
  assert.deepEqual(rejected.resized,rejected.nested,'Resize published the interrupted outer draw');
  assert.equal(rejected.retained,true);
  assert.doesNotMatch(rejected.inserted.join(''),/Raw|<svg|Safe Outer/i);
  assert.deepEqual(rejected.follow,trace.follow);
  assert.deepEqual(rejected.errors,[]);
  assert.deepEqual(rejected.sanitized,['Initial','Outer','Follow']);
  assert.deepEqual(rejected.callbacks,[trace.callbacks[0],trace.callbacks[2]]);
  console.log('Reentrant sanitization kept model, DOM and callbacks consistent through rejection, resize and recovery');
} finally {await browser.close()}
