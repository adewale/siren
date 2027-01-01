import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const n=JSON.parse(readFileSync('dist/ports/summary.json')).sizes.BezelAdapter?7:6;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
try{
  const page=await browser.newPage({viewport:{width:1540,height:1030}});
  await page.setContent(readFileSync(resolve('dist/ports/gallery.html'),'utf8'));
  assert.equal(await page.locator('option').count(),8);
  for(let i=0;i<8;i++){
    await page.selectOption('select',String(i));
    assert.equal(await page.locator('figure').count(),n);
    await page.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
    if([0,4,5,6,7].includes(i))await page.screenshot({path:'dist/ports/pair-'+i+'.png',fullPage:true});
    await page.locator('img').first().click();
    assert.equal(await page.locator('figure.full').count(),1);
  }
} finally {await browser.close()}
