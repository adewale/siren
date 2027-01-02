// Exercise the public bundle in a real, offline browser. The state trace
// includes the visible drawing after an edit fails and the next recovery.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {render} from '@ade_oshineye/siren';
import {verifyZoom} from './dom-zoom.mjs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars'],headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
try {
  // Pele #162. A path count alone misses coincident arc endpoints.
  const preview=await browser.newPage();
  for(const donutHole of [0,0.5]){
    const {svg}=render('pie\n"Main":900\n"Small":0.001',{config:{pie:{drawSmallSlices:true,donutHole}}});
    await preview.setContent(svg);
    const widths=await preview.locator('.pele-slice').evaluateAll(paths=>paths.map(path=>path.getBBox().width));
    assert.equal(widths.length,2);
    assert.ok(widths[0]>239 && widths[1]>0 && widths[1]<0.01,JSON.stringify(widths));
  }
  await preview.close();
  const trace=async file=>{
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    try {
      return await page.evaluate(async code=>{
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        const lib=await import(url);
        URL.revokeObjectURL(url);
        const div=document.createElement('div');
        div.style.cssText='width: 480px; font-family: sans-serif';
        document.body.appendChild(div);
        // Keep the URL behavior independent of the Node XML check.
        const base='https://siren.invalid/docs/';
        for(const [href,relative] of [['https://example.org:broken.port',false],['https{://example.org',true]]) {
          const svg=lib.render('classDiagram\nclass A\nlink A "'+href+'"').svg;
          const anchor=new DOMParser().parseFromString(svg,'image/svg+xml').querySelector('a');
          const actual=anchor?.getAttribute('href');
          if(actual!==href || URL.canParse(actual,base)!==relative) throw Error('Unexpected anchor resolution');
          if(relative && new URL(actual,base).origin!==new URL(base).origin) throw Error('Relative anchor escaped its origin');
        }
        const events=[];
        const options={
          zoom:{always:true,controls:true,maxScale:2},
          onRender:result=>events.push(['render',result.type]),
          onError:e=>events.push(['error',e.code])
        };
        let app=lib.mount(div,'info',options);
        function sample(step) {
          const svg=div.querySelector('svg');
          events.push({step,source:app.source,shown:app.result?.type??null,error:app.error?.code??null,
            content:svg?.textContent??null,role:svg?.getAttribute('aria-roledescription')??null,
            scale:app.zoom?.scale??null,buttons:div.querySelectorAll('button').length});
        }
        sample('create');
        const example='flowchart LR\nFoo-->Bar';
        for(const pad of [8,45,8]){
          app.update(example,{...options,idPrefix:'test',fontFamily:'sans-serif',padding:pad});
          const direct=lib.render(example,{fontFamily:'sans-serif',idPrefix:'test',padding:pad});
          if(app.result?.width!==direct.width)throw Error('Mounted layout kept stale padding');
          events.push(['width',pad,direct.width]);
        }
        app.update('info',options);
        app.zoom.zoomTo(3);
        sample('clamp');
        app.zoom.reset();
        app.update('unknown',options);
        sample('invalid');
        app.update('info\ntitle Back',options);
        sample('recovered');
        lib.forgetTextWidths();
        app.refresh();
        app=lib.mount(div,'info',{zoom:false,onRender:options.onRender});
        app.update('info\ntitle New',{zoom:false,onRender:options.onRender});
        sample('replace');
        app.destroy();
        app.destroy();
        sample('destroy');
        const zoom=lib.enableZoom(div,{always:true,maxScale:3});
        zoom.zoomBy(2);
        events.push(['zoom',zoom.scale]);
        zoom.reset();
        zoom.destroy();
        events.push(['remainingControls',div.querySelectorAll('button').length]);
        // Compare the disposed-handle behavior separately. The pinned
        // host allowed a superseded mount to replace the new drawing.
        const old=lib.mount(div,'info',{zoom:true});
        const current=lib.mount(div,'info\ntitle Current',{zoom:false});
        old.update('info\ntitle Stale',{zoom:true});
        const disposed={overwritten:div.textContent.includes('Stale'),buttons:div.querySelectorAll('button').length};
        current.destroy();
        // A caller can reuse one options object. Tighten a parse limit,
        // recover at the inclusive boundary and repeat for the next limit.
        const settings={zoom:false,limit:example.length,maxEdges:1};
        const limited=lib.mount(div,example,settings);
        const limits=[];
        for(const key of ['limit','maxEdges']){
          const allowed=settings[key];
          settings[key]=allowed-1;
          const previous=limited.result;
          limited.update(example,settings);
          limits.push([limited.error?.code??null,limited.result===previous]);
          settings[key]=allowed;
          limited.update(example);
          if(limited.error || limited.result?.type!=='flowchart')throw Error('Failed to restore '+key);
        }
        limited.destroy();
        // An update can parse while the element has no width. Reject that
        // draft before reveal and check both the DOM and the callback.
        const published=[];
        const deferred={zoom:false,maxEdges:1,onRender:r=>published.push(r.svg.includes('Foo'))};
        const hidden=lib.mount(div,'flowchart LR\nA[Keep]',deferred);
        const original=hidden.result;
        div.style.display='none';
        hidden.update(example,deferred);
        if(hidden.error || hidden.result!==original)throw Error('Expected deferred layout');
        deferred.maxEdges=0;
        hidden.update(example,deferred);
        div.style.display='';
        hidden.refresh();
        const reveal={error:hidden.error?.code??null,original:hidden.result===original,
          kept:div.querySelector('svg')?.textContent.includes('Keep'),published:published.slice()};
        deferred.maxEdges=1;
        hidden.update(example);
        if(hidden.error || !published.at(-1))throw Error('Failed to recover deferred drawing');
        hidden.destroy();
        // A rejected reveal still fits the last good drawing to the new width.
        const wide='flowchart LR\nA[Alpha node text]-->B[Beta node text]-->C[Gamma node text]-->D[Delta node text]-->E[Epsilon node]';
        const refits=[];
        for(const [good,bad] of [[wide,'flowchart LR\nA -->'],[wide,'sankey-beta\na,b,1\nb,a,1']]){
          const errors=[],before=div.style.width;
          div.style.width='1000px';
          const late=lib.mount(div,good,{zoom:false,fontFamily:'sans-serif',onError:e=>errors.push(e.code)});
          const natural=late.result?.width;
          div.style.display='none';
          late.update(bad,{zoom:false,fontFamily:'sans-serif',onError:e=>errors.push(e.code)});
          div.style.width='300px';
          div.style.display='';
          late.refresh();
          const shown=late.result?.width,failed=late.error?.code??null;
          const marked=!!div.querySelector('.pele-error');
          late.update(good);
          refits.push({folded:shown<natural,refit:shown===late.result?.width,failed,marked,errors:errors.length});
          late.destroy();
          div.style.width=before;
        }
        // Settings edited in place wait for the next update.
        const plan='gantt\ndateFormat YYYY-MM-DD\nA:2024-01-01,3d\nB:2024-01-02,3d';
        const held={zoom:false,now:0,config:{gantt:{barHeight:20}}},before=div.style.width;
        div.style.width='1000px';
        const waiting=lib.mount(div,plan,held);
        const first=waiting.result?.height;
        held.config.gantt.barHeight=60;
        div.style.width='900px';
        waiting.refresh();
        const inPlace=waiting.result?.height===first;
        waiting.update(plan,held);
        const applied=waiting.result?.height>first;
        div.style.width=before;
        waiting.destroy();
        const mutable={zoom:false,fontFamily:'sans-serif',config:{flowchart:{rankSpacing:25}}};
        const spaced=lib.mount(div,example,mutable);
        const widths=[];
        for(const gap of [25,105,25]){
          mutable.config.flowchart.rankSpacing=gap;
          spaced.update(example,mutable);
          widths.push([spaced.result?.width,lib.render(example,mutable).width]);
        }
        spaced.destroy();
        const chart='sequenceDiagram\nAlice->>Bob: This is a long label for testing wrap';
        const sizing={idPrefix:'test',zoom:false,fontFamily:'sans-serif',fontFamilyMono:'monospace'};
        const natural=lib.render(chart,sizing);
        const actual=lib.render(chart,{...sizing,maxWidth:310});
        const budget=Math.max(natural.svg.length,actual.svg.length);
        const probe=lib.render(chart,{...sizing,maxWidth:1});
        const bounded=lib.mount(div,chart,{...sizing,maxWidth:310,outputLimit:budget});
        const fit={excess:probe.svg.length>budget,matched:bounded.result?.svg===actual.svg,
          error:bounded.error?.code??null};
        bounded.destroy();
        return {events,disposed,limits,reveal,widths,fit,refits,inPlace,applied};
      },readFileSync(file,'utf8'));
    } finally { await page.close() }
  };
  const {events:pele,disposed:prior,limits:before}=await trace('node_modules/pele/dist/pele.js');
  const {events:siren,disposed:current,limits:after,reveal,widths,fit,refits,inPlace,applied}=await trace('dist/index.js');
  assert.deepEqual(before.map(([code])=>code),[null,null],'Revisit mounted limits when upgrading Pele');
  assert.deepEqual(after,[['limit',true],['limit',true]],'Apply edited limits and preserve the last drawing');
  assert.deepEqual(reveal,{error:'limit',original:true,kept:true,published:[false]},
    'Revealing a mount must not publish a rejected draft');
  assert.deepEqual(refits,['syntax','semantic'].map(failed=>({folded:true,refit:true,failed,marked:true,errors:1})),
    'Refit the last drawing when a hidden update turns out to be invalid');
  assert.ok(inPlace && applied,'Settings edited in place wait for update()');
  assert.deepEqual(fit,{excess:true,matched:true,error:null},'Ignore a probe exceeding the requested budget');
  assert.ok(widths[1][1]>widths[0][1]);
  for(const [mounted,direct] of widths)assert.equal(mounted,direct,'Apply nested configuration edits');
  writeFileSync('dist/dom-disposed.json',JSON.stringify({pele:prior,siren:current},null,2)+'\n');
  assert.deepEqual(prior,{overwritten:true,buttons:3},'Revisit the stale-mount patch when upgrading Pele');
  assert.deepEqual(current,{overwritten:false,buttons:0});
  writeFileSync('dist/dom.json',JSON.stringify({pele,siren},null,2)+'\n');
  assert.deepEqual(siren,pele);
  console.log('Chromium DOM lifecycle and zoom matched',siren.length,'events');
  await verifyZoom(browser);
} finally { await browser.close() }
