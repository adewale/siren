// Run the actual one-file build in an empty browser context without a server.
import assert from 'node:assert/strict';
import {mkdtempDisposableSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const read=name=>readFileSync(name,'utf8');
const html=read('dist/siren.html');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
try {
  const page=await browser.newPage({offline:true});
  const requests=[],errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.evaluate(()=>{
    const create=URL.createObjectURL.bind(URL);
    window.snapshots=new Map();
    URL.createObjectURL=blob=>{
      const url=create(blob);
      window.snapshots.set(url,blob);
      return url;
    };
  });
  await page.setContent(html);
  const input=page.locator('#source'),select=page.locator('#example');
  const save=page.locator('#saveSvg'),status=page.locator('#status');
  const ready=()=>page.waitForSelector('#saveSvg:enabled');
  const download=async (id,target=page)=>{
    const [file]=await Promise.all([target.waitForEvent('download'),target.locator('#'+id).click()]);
    return read(await file.path());
  };
  for(const [i,name] of ['review','cache','power'].entries()){
    await select.selectOption({index:i});
    await ready();
    const source=read('docs/examples/'+name+'.mmd');
    assert.equal(await input.inputValue(),source);
    assert.equal(await download('saveSource'),source);
    const svg=await download('saveSvg');
    assert.match(svg,/<svg\b/);
    assert.equal(await page.evaluate(()=>window.snapshots.get(document.querySelector('img').src).text()),svg);
  }
  const draft='flowchart LR\nFirst-->Second';
  await input.fill(draft);
  await select.selectOption({index:1});
  await ready();
  assert.match(await status.textContent(),/sequence/);
  await select.selectOption({index:2});
  await ready();
  assert.equal(await input.inputValue(),draft);
  assert.match(await download('saveSvg'),/Second/);

  // An old decode, including a failed one, may finish after the next preview.
  for(const fail of [true,false]){
    await page.evaluate(()=>{
      const image=document.querySelector('img'),decode=image.decode.bind(image);
      image.decode=()=>{
        image.decode=decode;
        return new Promise((resolve,reject)=>{
          window.finishOld=fail=>fail?reject(new Error('obsolete')):resolve();
        });
      };
    });
    await select.selectOption({index:0});
    assert.equal(await save.isDisabled(),true);
    await select.selectOption({index:2});
    await ready();
    await page.evaluate(fail=>window.finishOld(fail),fail);
    assert.match(await download('saveSvg'),/Second/);
  }
  await input.fill('unknown diagram');
  await page.waitForSelector('output.bad');
  assert.ok(await save.isDisabled());
  const long=draft+'\n%% '+'x'.repeat(50000)+'\nSecond-->Last';
  await input.fill(long);
  await page.waitForSelector('output.bad');
  assert.ok(await save.isDisabled());
  assert.equal(await download('saveSource'),long);
  await input.fill('');
  await page.getByText('Source is empty').waitFor();
  await input.fill(draft);
  await ready();
  await page.setViewportSize({width:375,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const unavailable=await browser.newPage({offline:true});
  await unavailable.evaluate(()=>{window.WebAssembly=undefined});
  await unavailable.setContent(html);
  await unavailable.getByText('Renderer unavailable').waitFor({timeout:5000});
  assert.ok(await unavailable.locator('#saveSvg').isDisabled());
  // The generated page must keep a broken draft editable. Use --file to
  // test direct navigation where browser policy allows local file URLs.
  const temp=mkdtempDisposableSync(join(tmpdir(),'siren-editor-'));
  try {
    const file=join(temp.path,'my draft.html');
    const original='%% </script> @@module@@ $& 🧭\nflowchart LR\nA -->';
    execFileSync(process.execPath,['js/compile.mjs','--editor','-','-o',file],{input:original});
    if(process.argv.includes('--file'))await page.goto(pathToFileURL(file).href);
    else await page.setContent(read(file));
    await page.waitForSelector('output.bad');
    await unavailable.setContent(read(file));
    await unavailable.getByText('Renderer unavailable').waitFor({timeout:5000});
    assert.ok(await unavailable.locator('#saveSvg').isDisabled());
    assert.equal(await download('saveSource',unavailable),original);
    assert.equal(await input.inputValue(),original);
    assert.equal(await select.inputValue(),'Your draft');
    assert.ok(await save.isDisabled());
    assert.equal(await download('saveSource'),original);
    await input.fill(draft);
    await ready();
    await select.selectOption({index:0});
    await ready();
    await select.selectOption({label:'Your draft'});
    await ready();
    assert.equal(await input.inputValue(),draft);
    assert.match(await download('saveSvg'),/Second/);
  } finally {temp.remove()}
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
  console.log('Offline files, examples, downloads, drafts, stale decode, limits, recovery and narrow layout passed.');
} finally {await browser.close()}
