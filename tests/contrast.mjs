// Test the published CSS entry against actual rendered SVG in an offline page.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {render} from '@ade_oshineye/siren';

const css=readFileSync(new URL(import.meta.resolve('@ade_oshineye/siren/contrast.css')),'utf8');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
try {
  const page=await browser.newPage();
  await page.route('**/*',route=>route.abort());
  const sources=[
    'gitGraph\n commit\n'+Array.from({length:7},(_,i)=>' branch b'+i+'\n commit').join('\n'),
    'timeline\nsection Alpha\nNow : Beginning',
    'gantt\ndateFormat YYYY-MM-DD\nReady :2020-01-01, 7d\nFuture :crit, 2020-01-02, 8d\nFinished :done, 2020-01-02, 2d',
    'sequenceDiagram\nautonumber\nA->>B: Test'
  ];
  await page.setContent(sources.map(s=>render(s).svg).join(''));
  const labels=page.locator('rect + text[fill="var(--_bg)"]');
  const ink=()=>labels.evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).fill));
  const done=()=>page.locator('.pele-done text').evaluate(n=>getComputedStyle(n).fill);
  const previous=await done();
  const white='rgb(255, 255, 255)',black='rgb(0, 0, 0)';
  assert.deepEqual(await ink(),Array(13).fill(white));
  const style=await page.addStyleTag({content:css.split('@supports')[0]});
  const defaults=[white,...Array(7).fill(black),white,white,black,black,white];
  assert.deepEqual(await ink(),defaults,'fallback ink matches the stock palette');
  await style.evaluate((n,text)=>{n.textContent=text},css);
  const adaptive=await page.evaluate(()=>CSS.supports('color','contrast-color(white)'));
  if(adaptive) {
    for(const [fill,expected] of [['#fafafa',black],['#121212',white]]) {
      await page.evaluate(fill=>{
        for(const name of ['accent','line','critical',...Array.from({length:8},(_,i)=>'series-'+(i+1))]){
          document.body.style.setProperty('--pele-'+name,fill);
        }
      },fill);
      assert.deepEqual(await ink(),Array(13).fill(expected));
    }
  }
  await page.evaluate(()=>document.body.style.setProperty('--siren-on-accent','red'));
  assert.equal((await ink())[10],'rgb(255, 0, 0)');
  assert.equal(await done(),previous,'inactive labels outside the target set are unchanged');
  console.log('Contrast stylesheet passed for four diagram families. Adaptive contrast available',adaptive);
} finally {
  await browser.close();
}
