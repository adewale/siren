// Independently attribute differences in the second 6,000 edits. Restore
// *only* the reference font advances in a second rendering. Require the
// complete SVG to return to Pele's bytes. Never change a measured trace.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as siren from '@adewale/siren';
import * as pele from 'pele';
import {createSiren} from '@adewale/siren/factory';
import {documents,replayEdit} from './edits.mjs';
import {checkout,verifyCheckout} from '../tools/checkout.mjs';
import {now} from './runner.mjs';
import {hash} from './contract.mjs';

export async function checkAdvances(directory) {
  verifyCheckout();
  const {outputFiles}=await build({
    entryPoints:[join(checkout,'src/text/measurer.ts')],bundle:true,format:'esm',write:false
  });
  const {metricsMeasurer:measurer}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const raw=createSiren(readFileSync('dist/siren-web.wasm'));
  const docs=documents(),fixed=new Set();
  const trace=name=>JSON.parse(readFileSync(directory+'/'+name+'.json')).rows;
  const inputs=trace('extension').map(row=>replayEdit(docs,row));
  for(const host of ['extension','parsed-extension','factory-extension','native-extension','wasi-extension','chromium-extension']){
    const rows=trace(host);
    for(const [index,row] of rows.entries()){
      if(!row.differences.length)continue;
      assert.notEqual(host,'chromium-extension','Canvas does not use headless advances');
      assert.ok(row.differences.includes('svg') && row.differences.every(key=>['width','height','svg'].includes(key)),row.id);
      const stream=host==='wasi-extension'||host==='native-extension';
      const text=inputs[index].source;
      const source=stream?text.toWellFormed():text;
      assert.match(source,/\p{Extended_Pictographic}|\p{Regional_Indicator}/u,row.id);
      const options={now:host==='wasi-extension'?0:now};
      const api=host==='extension'||host==='parsed-extension'?siren:raw;
      const input=host==='parsed-extension'?api.parse(source):source;
      const expected=pele.render(source,options);
      assert.equal(hash(expected.svg),row.expected,row.id);
      assert.equal(hash(api.render(input,options).svg),row.actual,row.id);
      assert.equal(hash(api.render(input,{...options,measurer}).svg),row.expected,host+' '+row.id);
      fixed.add(row.id);
    }
  }
  console.log('Reference font advances independently reproduce every changed extension drawing',fixed.size);
}
