// One fresh run of every independent suite. No stored pass flags, partial
// credit or environment switches can turn differences into a release.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@adewale/siren';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
import {documents,edits} from './edits.mjs';
import {probe,readFixtures,record} from './differential.mjs';

verifyCheckout();
assert.equal(JSON.parse(readFileSync('node_modules/pele/package.json')).version,lock.tag);
const docs=documents();
assert.deepEqual(docs.map(r=>r.id),Object.keys(JSON.parse(readFileSync('tests/coverage.json'))));
const cases=[
  ['unknown','noSuchDiagram'],['bad-info','info bad'],['missing-label','sequenceDiagram\nA->B'],
  ['bad-pie','pie\n"X": -2'],['source-limit','info',{limit:3}],['output-limit','info',{outputLimit:20}],
  ['responsive','info',{responsive:false}],['font','info',{fontFamily:'Serif',fontSize:20}],
  ['edge-limit','flowchart LR\nA-->B-->C',{maxEdges:1}],
  ['direction','flowchart LR\nA-->B',{maxWidth:90,autoDirection:true}],
  ['theme','pie\n"X":1',{config:{theme:'dark'}}],
  ['padding','flowchart LR\nA-->B',{padding:32}],
  ['id-prefix','flowchart LR\nA-->B',{idPrefix:'probe-'}],
  ['disabled-links','classDiagram\nclass X\nlink X "https://example.org"',{links:false}],
  ['enabled-links','classDiagram\nclass X\nlink X "https://example.org"'],
  ['blocked-links','classDiagram\nclass X\nlink X "javascript:alert(1)"'],
  ['disabled-images','flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 }',{images:false}]
].map(([id,source,options])=>({id,source,options}));
const missing=Object.keys(pele).filter(k=>typeof siren[k]!==typeof pele[k]);
const suites={};
for(const [name,inputs] of Object.entries({documentation:docs,trident:readFixtures('trident'),mermaid13:readFixtures('mermaid13'),options:cases})){
  const rows=inputs.map(item=>{
    try { return probe(item) }
    catch(e) { throw Error(name+' '+item.id,{cause:e}) }
  });
  suites[name]=record(name,rows,true);
}
const runs=Number(process.env.MUTATIONS??6000);
assert.ok(runs>=6000,'Use tests/mutations.mjs for smaller exploratory runs');
const seed=424242;
suites.mutations=record('mutations',await edits(docs,runs,seed),true);
const result={reference:lock.commit,missing,seed,suites};
writeFileSync('dist/compatibility.json',JSON.stringify(result,null,2)+'\n');
const gaps=Object.entries(suites).filter(([,s])=>s.incompatible).map(([name,s])=>name+' '+s.incompatible+'/'+s.total);
if(missing.length) gaps.push('missing exports '+missing.join(', '));
if(gaps.length) {
  console.error('INCOMPATIBLE — '+gaps.join(' | '));
  if(process.argv[2]!=='--report' || Object.values(suites).some(s=>s.byField.invalidSVG)) process.exitCode=1;
}
