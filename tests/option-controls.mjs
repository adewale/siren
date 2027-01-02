// Attribute every option difference independently of the matrix digest.
// Never substitute a control draw for the actual measured verdict.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import {verifyBands} from './bands.mjs';
import {documents} from './edits.mjs';
import {now} from './runner.mjs';
import {checkout,verifyCheckout} from '../tools/checkout.mjs';
import {compare,hash} from './contract.mjs';

verifyCheckout();
const {outputFiles}=await build({entryPoints:[join(checkout,'src/text/measurer.ts')],bundle:true,format:'esm',write:false});
const {metricsMeasurer:measurer}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const docs=new Map(documents().map(({id,source})=>[id,source]));
const report=JSON.parse(readFileSync('dist/feature-matrix.json'));
const records=JSON.parse(readFileSync('dist/option-differences.json'));
assert.equal(report.module,hash(readFileSync('dist/index.js')));
assert.equal(report.differenceHash,hash(JSON.stringify(records)));
assert.equal(report.differences,records.length);
const counts={};
for(const row of records) {
  const {name,id}=row, source=docs.get(id);
  const options={now,...report.probes[name].options};
  const original=pele.render(source,options);
  const actual=siren.render(source,options);
  assert.equal(hash(original.svg),row.expected,id);
  assert.equal(hash(actual.svg),row.actual,id);
  assert.deepEqual(compare(original,actual),row.fields,id);
  let cause;
  if(actual.type==='sankey'){
    const bands=verifyBands(actual.svg);
    assert.equal(bands.length,68);
    for(const [key,label] of bands)assert.ok(original.svg.includes(label.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')),key);
    assert.throws(()=>verifyBands(original.svg),/ribbon/);
    cause='Sankey endpoint capacity';
  } else if(/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(source)){
    assert.deepEqual(compare(original,siren.render(source,{...options,measurer})),[],id);
    cause='emoji advances';
  } else if(name==='theme' && actual.type==='gantt'){
    // Allow paint changes only. Preserve every coordinate, caption and layer.
    const clean=svg=>svg.replace(/ (?:stroke|fill|fill-opacity)="[^"]*"/g,'')
      .replace(';background-color:#181c24;--_bg:#181c24;--_fg:#f1f4fa;--_m:#f1f4fa;--_l:#f1f4fa;--_b:#69788f','');
    assert.ok(actual.svg.includes(';background-color:#181c24;'));
    assert.deepEqual(compare(original,siren.render(source,{now})),[],id);
    assert.deepEqual(compare({...original,svg:clean(original.svg)},{...actual,svg:clean(actual.svg)}),[],id);
    cause='Gantt paint';
  } else if(name==='direction' && actual.type==='gantt' && /\buseWidth:\s*\d+/.test(source)){
    assert.deepEqual(compare(pele.render(source,{now}),actual),[],id);
    cause='explicit Gantt width';
  } else {
    assert.equal(name,'direction',id);
    assert.ok(['cynefin','gantt'].includes(actual.type),id);
    // Reconstruct the minimum-size drawing in Pele, then change just its
    // viewport. Everything inside the viewBox must still match byte for byte.
    const drawing=actual.type==='cynefin'?pele.render(source,{now,config:{cynefin:{width:100}}}):original;
    const width=options.maxWidth;
    const height=Math.round(width*drawing.height/drawing.width);
    assert.ok(drawing.width>width && actual.fits);
    const svg=drawing.svg.replace(' width="'+drawing.width+'" height="'+drawing.height+'"',' width="'+width+'" height="'+height+'"');
    assert.deepEqual(compare({...drawing,width,height,svg},actual),[],id);
    cause=actual.type+' viewport';
  }
  counts[cause]=(counts[cause]??0)+1;
}
console.log('Independently attributed option differences',counts);
