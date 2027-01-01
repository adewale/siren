// Optional second entry point compares callbacks and full results with an
// earlier built release, e.g. node tests/flow-callbacks.mjs ../old/dist/index.js.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const entries=['dist/index.js',...process.argv.slice(2)];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
try {
  let expected;
  for(const file of entries){
    const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
    const module=readFileSync(file);
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url==='https://siren.test/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
      if(url==='https://siren.test/index.js')return route.fulfill({contentType:'text/javascript',body:module});
      return route.abort();
    });
    await page.goto('https://siren.test/');
    const rows=await page.evaluate(async()=>{
      const api=await import('/index.js');
      const flat='flowchart TB\nA[Read files] --> B[Send mail]';
      const dynamic='flowchart LR\nA["Speed $$v$$"] -->|go| B["fa:fa-star Finish"]';
      const sources=[flat,
        'flowchart TD\nA[Agent writes the page] --> B[Browser draws the widgets and the page]\nA --> C[Agent fixes the markup and tries again]',
        'flowchart RL\nsubgraph S[Long heading for the group]\nA[<b>Bold</b> text] -->|yes| B{Ready}\nend\nB --> C\nB -->|wait| B',
        'flowchart LR\nA[One] --> B[Two] --> C[Three] --> D[Four]',dynamic];
      const marker=new Error('test interruption');
      function observe(source,maxWidth,stop='',parsed=false){
        const trace=[];
        function call(kind,...args){
          trace.push([kind,...args]);
          if(kind===stop)throw marker;
        }
        const options={maxWidth,now:1768478400000,
          measurer:{width(text,size,style){
            call('width',text,size,style);
            if(trace.length===1 && api.render('info').type!=='info')throw Error('Lost nested draw');
            return text.length*size*.52;
          }},
          math(text,size){call('math',text,size);return {width:24,height:18,svg:'<g/>'}},
          icons(name){call('icons',name);return '<circle r="2"/>'},
        };
        try {
          const drawing=api.render(parsed?api.parse(source):source,options);
          if(stop)throw Error('Callback did not interrupt the drawing: '+stop);
          return {trace,drawing};
        } catch(error){
          if(error!==marker || !stop)throw error;
          return {trace};
        }
      }
      const rows=[];
      function same(a,b,reason){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(reason)}
      // With no room for wrapping and no turn, the compact trial must
      // perform the same text calls as the natural attempt, in order.
      const first=observe(flat,0);
      if(!first.trace.length)throw Error('No text measurement');
      same(observe(flat,1).trace,first.trace.concat(first.trace),'Missing compact measurements');
      for(const source of sources)for(const width of [1,96,304,342,960]){
        const row=observe(source,width);
        same(observe(source,width,'',true),row,'Model changed callbacks or output');
        rows.push(row);
      }
      for(const kind of ['width','math','icons']){
        const source=kind==='width'?flat:dynamic;
        const before=observe(source,90);
        const failed=observe(source,90,kind);
        same(failed.trace,before.trace.slice(0,failed.trace.length),'Incorrect failure prefix');
        same(observe(source,90),before,'Interrupted render leaked into the next draw');
        rows.push(failed);
      }
      return rows;
    });
    expected??=rows;
    assert.deepEqual(rows,expected,file);
    console.log(file,rows.length,'flowchart callback and recovery controls passed');
    await page.close();
  }
} finally {await browser.close()}
