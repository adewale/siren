// Independently attribute headless-only differences. Restore
// *only* the reference font advances in a second rendering. Require the
// complete SVG to return to Pele's bytes. Never change a measured trace.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as siren from '@ade_oshineye/siren';
import * as pele from 'pele';
import {createSiren} from '@ade_oshineye/siren/factory';
import {documents,replayEdit} from './edits.mjs';
import {checkout,verifyCheckout} from '../tools/checkout.mjs';
import {now} from './runner.mjs';
import {readFixtures} from './differential.mjs';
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
  let checked=0;
  for(const group of ['documentation','trident','drawing','mermaid13','mutations','extension']){
    const edits=group==='mutations'||group==='extension';
    const inputs=group==='documentation'?docs:edits?trace(group).map(row=>replayEdit(docs,row)):readFixtures(group);
    const browser=trace(group==='documentation'?'chromium':'chromium-'+group);
    // Every changed Canvas ribbon has already passed verifyBands on the
    // actual browser SVG. A new row or changed outcome still fails the pin.
    if(edits)for(const row of browser.filter(r=>r.differences.length)){
      assert.equal(row.type,'sankey',group+'/'+row.id);
      if(row.id==='sankey-0-c6739c6a8302-10661'){
        // This edit changes the showValues key on the dense energy chart.
        // Pin the larger viewport separately from the ribbon checks.
        assert.deepEqual(row.differences,['height','svg'],row.id);
        assert.deepEqual([row.outcomes.pele.height,row.outcomes.siren.height],[433,455]);
      }else assert.deepEqual(row.differences,['svg'],row.id);
    }
    const hosts=['','native-','wasi-','factory-'];
    if(group!=='mutations')hosts.push('parsed-');
    for(const prefix of hosts){
      const rows=trace(prefix+group);
      for(const [index,row] of rows.entries()){
        // The independently measured Canvas output identifies changes that
        // persist with a real font. Their issue-specific guards apply instead.
        if(!row.differences.length||browser[index].differences.length)continue;
        assert.equal(browser[index].id,row.id);
        assert.ok(row.differences.includes('svg') && row.differences.every(key=>['width','height','svg'].includes(key)),row.id);
        const stream=prefix==='wasi-'||prefix==='native-';
        const text=inputs[index].source;
        const source=stream?text.toWellFormed():text;
        assert.match(source,/\p{Extended_Pictographic}|\p{Regional_Indicator}/u,row.id);
        const options={now:prefix==='wasi-'?0:now};
        // Native and WASI cannot take a JS measurer. Before injecting it
        // into the raw Blood WASM build, prove it reproduces both hashes
        // on the exact stream input and the original host clock.
        const api=prefix===''||prefix==='parsed-'?siren:raw;
        const input=prefix==='parsed-'?api.parse(source):source;
        const expected=pele.render(source,options);
        assert.equal(hash(expected.svg),row.expected,row.id);
        assert.equal(hash(api.render(input,options).svg),row.actual,row.id);
        assert.equal(hash(api.render(input,{...options,measurer}).svg),row.expected,prefix+group+' '+row.id);
        fixed.add(row.id);
        checked++;
      }
    }
  }
  assert.ok(fixed.size>0,'Missing headless-only checks. Review the updated pin.');
  console.log('Reference font advances reproduce every headless-only difference',{records:fixed.size,observations:checked});
}
