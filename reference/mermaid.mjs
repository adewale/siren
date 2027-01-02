// Independent check of the reserved sequence names that diverged when the
// JS model parser was bypassed. Do not treat Pele as a language definition.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {root} from './checkout.mjs';
import {hash} from './inputs.mjs';

const tarball=join(root,'.cache/mermaid-13.0.0.tgz');
const candidate=process.env.SIREN_MODULE??join(root,'dist/index.js');
const {render,SirenError}=await import(candidate);
const bytes=execFileSync('tar',['-xOf',tarball,'package/dist/mermaid.min.js'],{maxBuffer:16*1024**2});
const digest=hash(bytes);
assert.equal(digest,'bf855332d909c8a5ec994c173e012110dea009ff1fc5d562cd736a76d4971bc5');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true});
try {
  const page=await browser.newPage({offline:true,timezoneId:'UTC'});
  await page.route('**/*',r=>r.abort());
  await page.addScriptTag({content:bytes.toString()});
  const results=await page.evaluate(async ()=>{
    mermaid.initialize({startOnLoad:false, securityLevel:'strict'});
    const cases=[];
    for (const actor of ['Actor','ActorA','pAr','Partner','participant','par_over','loop','alt','opt','critical','break','rect','box','and','else','option','end','EnD','actor2']) {
      const source='sequenceDiagram\na->>'+actor+': Ping';
      try {
        const result=await mermaid.parse(source);
        cases.push({actor,source,accepted:!!result,type:result?.diagramType});
      } catch (e) { cases.push({actor,source,accepted:false,error:e.message}) }
    }
    return cases;
  });
  assert.deepEqual(results.filter(r=>r.accepted).map(r=>r.actor),['ActorA','Partner','actor2']);
  for (const item of results) {
    try {
      const drawing=render(item.source);
      assert.equal(drawing.type,'sequence');
      item.siren={accepted:true};
    } catch (e) {
      if (!(e instanceof SirenError) || e.code!=='syntax') throw e;
      item.siren={accepted:false,line:e.line,column:e.column};
    }
    assert.equal(item.siren.accepted,item.accepted,item.actor);
  }
  const report={version:'13.0.0',sha256:digest,siren:hash(readFileSync(candidate)),browser:browser.version(),results};
  mkdirSync(join(root,'dist/reference'),{recursive:true});
  writeFileSync(join(root,'dist/reference/mermaid.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report);
} finally { await browser.close() }
