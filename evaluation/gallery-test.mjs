import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const retained=process.argv[2]==='--drawing';
const prefix=retained?'drawing-':'';
const cases=JSON.parse(readFileSync('dist/'+prefix+'visual.json')).rows;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
try {
  const page=await browser.newPage({viewport:{width:1280,height:840}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(readFileSync('dist/'+prefix+'comparison.html','utf8'));
  await page.locator('#error').waitFor({state:'hidden',timeout:10000});
  const changed=cases.some(r=>!r.exact);
  const toggle=page.locator('#different');
  assert.equal(await toggle.isEnabled(),changed);
  if(changed){
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  }
  await page.locator('#next').click();
  await page.locator('#prev').click();
  if(changed)await toggle.click();
  const samples=retained?['drawing:90e78c1ed707e7e4','drawing:e54c4b6195e240be','drawing:3042977d4e6d813b']:process.argv.slice(2);
  for(const label of samples.length?samples:['sequence-0','flowchart-3','c4-0','mindmap-0','block-0','class-0','state-0','usecase-0']){
    const r=cases.find(r=>r.id===label||r.id.startsWith(label+'-'));
    assert.ok(r,label);
    await page.selectOption('#family',r.type);
    await page.selectOption('#example',r.id);
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('.art img')].map(img=>img.decode())));
    assert.equal(await page.locator('#example').inputValue(),r.id);
    await page.screenshot({path:'dist/'+label.replace(':','-')+'.png'});
  }
  await page.locator('.art').first().click();
  assert.ok(await page.locator('dialog').isVisible());
  await page.locator('#close').click();
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('Gallery navigation, rasterization, dialog and mobile layout passed');
}finally{await browser.close()}
