// One fresh run of every independent suite. No stored pass flags, partial
// credit or environment switches can turn differences into a release.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {hash,verifyMatrix} from './contract.mjs';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import * as siren from '@adewale/siren';
import {verifyCheckout,lock} from '../tools/checkout.mjs';
import {standalone} from './standalone.mjs';
import {browserDocs} from './chromium.mjs';
import {documents,edits,replayEdit} from './edits.mjs';
import {probe,readFixtures,record} from './differential.mjs';

mkdirSync('dist/runs',{recursive:true});
const directory=mkdtempSync('dist/runs/compatibility-');
const current='dist/compatibility.json';
function publish(data) {
  const text=JSON.stringify({...data,directory},null,2)+'\n';
  writeFileSync(directory+'/summary.json',text);
  const tmp=directory+'/publish.tmp';
  writeFileSync(tmp,text);
  renameSync(tmp,current);
}
publish({status:'running'});
console.log('Differential observations:',directory);
verifyCheckout();
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
import {artifacts} from './artifacts.mjs';
const builds=artifacts();
const moduleHash=builds['dist/index.js'];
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
  ['inert-port','classDiagram\nclass A\nlink A "https://example.org:wrong.port"'],
  ['relative-brace','classDiagram\nclass A\nlink A "https{://example.org"'],
  ['implicit-start','gantt\nA: 2d\nB: 3d',{now:Date.UTC(2024,1,28,8)}],
  ['epoch','gantt\nA: 2d\nB: 3d',{now:0}],
  ['disabled-images','flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 }',{images:false}]
].map(([id,source,options])=>({id,source,options}));
const missing=Object.keys(pele).filter(k=>typeof siren[k]!==typeof pele[k]);
const suites={};
for(const [name,inputs] of Object.entries({documentation:docs,trident:readFixtures('trident'),drawing:readFixtures('drawing'),mermaid13:readFixtures('mermaid13'),upstream:readFixtures('upstream'),options:cases})){
  const rows=inputs.map(item=>{
    try { return probe(item) }
    catch(e) { throw Error(name+' '+item.id,{cause:e}) }
  });
  suites[name]=record(name,rows,true,directory);
}
// The Node entry point alone never exercises Canvas text measurement.
suites.chromium=await browserDocs(docs,directory);
for (const name of ['trident','drawing','mermaid13','upstream']) {
  const key='chromium-'+name;
  suites[key]=await browserDocs(readFixtures(name),directory,key);
}
const runs=Number(process.env.MUTATIONS??12000);
assert.ok(runs>=6000,'Use tests/mutations.mjs for smaller exploratory runs');
const seed=424242;
// Preserve the original 6,000 and replay the independent review's next
// 6,000 as their own group. A changed generator must not replace the holdout.
const generated=await edits(docs,Math.max(12000,runs),seed);
const mutations=generated.slice(0,6000);
assert.equal(hash(JSON.stringify(mutations.map(r=>{
  const {id,source}=replayEdit(docs,r);
  return [id,source];
}))), '078482dc6625088f551a9610676983e064c0a28c6540d1c4bc1014c73743db2e');
const extension=generated.slice(6000);
const more=extension.map(r=>replayEdit(docs,r));
// JSON escapes lone surrogates before hashing. UTF-8 conversion of the
// original would alias a damaged JS string with an actual U+FFFD glyph.
assert.equal(hash(JSON.stringify(more.slice(0,6000).map(r=>[r.id,r.source]))),
  '6b43e82a82bd0f1f8169991bce13624c06756954328a5c2069290c034f313b37');
suites.extension=record('extension',extension,true,directory);
suites['parsed-extension']=record('parsed-extension',more.map(item=>probe({...item,parsed:true})),true,directory);
suites['chromium-extension']=await browserDocs(more,directory,'chromium-extension');
suites.mutations=record('mutations',mutations,true,directory);
suites['chromium-mutations']=await browserDocs(mutations.map(r=>replayEdit(docs,r)),directory,'chromium-mutations');
suites['chromium-options']=await browserDocs(cases,directory,'chromium-options');
// A matching public model alone does not prove that rendering it works.
// Compare parse-then-render against Pele on each pin, including failures.
for(const name of ['documentation','trident','drawing','mermaid13','upstream']) {
  const fixtures=name==='documentation'?docs:readFixtures(name);
  const rows=fixtures.map(item=>probe({...item,parsed:true}));
  suites['parsed-'+name]=record('parsed-'+name,rows,true,directory);
}
const groups={documentation:docs,trident:readFixtures('trident'),
  drawing:readFixtures('drawing'),mermaid13:readFixtures('mermaid13'),upstream:readFixtures('upstream'),
  extension:more,mutations:mutations.map(r=>replayEdit(docs,r))};
Object.assign(suites,standalone(groups,directory));
const comparisons=verifyMatrix({...groups,options:cases},suites,
  name=>JSON.parse(readFileSync(directory+'/'+name+'.json')));
assert.deepEqual(artifacts(),builds,'Build changed during verification');
const result={reference:lock.commit,revision,moduleHash,builds,missing,seed,comparisons,suites};

const gaps=Object.entries(suites).filter(([,s])=>s.incompatible).map(([name,s])=>name+' '+s.incompatible+'/'+s.total);
if(missing.length) gaps.push('missing exports '+missing.join(', '));
publish({status:gaps.length?'incompatible':'matched',...result});
if(gaps.length) {
  console.error('INCOMPATIBLE — '+gaps.join(' | '));
  if(process.argv[2]!=='--report' || Object.values(suites).some(s=>s.byField.invalidSVG || s.byField.trap)) process.exitCode=1;
}
