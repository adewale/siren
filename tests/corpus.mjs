import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {checkRegression,enforce,exactDocument,hash} from './contract.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import {siren,checkSvg,now} from './runner.mjs';
import {checkout,lock,verifyCheckout} from '../tools/checkout.mjs';
const read = file => JSON.parse(readFileSync(file));
const rev = root => execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
verifyCheckout();
assert.equal(read('node_modules/pele/package.json').version,lock.tag);
const reportOnly=process.argv[2]==='--report';
const candidate = reportOnly ? undefined : process.argv[2];
const next = candidate && (await import(pathToFileURL(join(candidate,'dist/pele.js'))));

const records = [];
const inputs = new Map();
for(const root of candidate ? [checkout,candidate] : [checkout]) {
  const corpus = join(root,'tests/corpus');
  for (const file of readdirSync(corpus).filter(f=>f.endsWith('-docs.json')).sort()) {
    for (const [index,src] of read(join(corpus,file)).entries()) {
      const id = file.replace('-docs.json','')+'-'+index;
      inputs.set(id+'-'+hash(src).slice(0,12),src);
    }
  }
}
function run(api,src){
  try {return api.render(src,{now})}
  catch(error) { if(!(error instanceof api.PeleError) || !error.code) throw error; return {code:error.code} }
}
let failures=0;
for(const [id,src] of inputs) {
  const old=run(pele,src);
  const ref=next ? run(next,src) : old;
  const row={id, type:ref.type, old:old.svg?hash(old.svg):old.code, target:ref.svg?hash(ref.svg):ref.code};
  records.push(row);
  try {
    const [kind,mermaidType]=siren(src,'--detect').trimEnd().split('\t');
    row.detected=kind===ref.type && mermaidType===ref.mermaidType;
    const output=siren(src,'--now',String(now));
    if(output!==null){
      const doc=checkSvg(output,kind);
      row.actual=hash(output);
      row.dimensions=Number(doc.documentElement.getAttribute('width'))===ref.width &&
          Number(doc.documentElement.getAttribute('height'))===ref.height;
      row.exact=output===ref.svg;
    }
  } catch(e) {row.error=e.message.slice(0,250); failures++}
}
const summary={};
for(const r of records){
  const s=summary[r.type]??={cases:0,detected:0,svg:0,dimensions:0,exact:0,changed:0};
  s.cases++;
  s.detected+=Number(!!r.detected); s.svg+=Number(!!r.actual);
  s.dimensions+=Number(!!r.dimensions); s.exact+=Number(!!r.exact); s.changed+=Number(r.old!==r.target);
}
console.table(summary);
mkdirSync('dist',{recursive:true});
const report={ref:lock.commit,candidate:candidate?rev(candidate):lock.commit,summary,records};
if(candidate){
  report.directory=process.argv[3]??'dist';
  const {upgrade}=await import('../tools/release.mjs');
  report.upgrade=await upgrade({base:checkout,candidate,before:pele,after:next,inputs,now});
}
writeFileSync(candidate ? join(process.argv[3]??'dist','candidate.json') : 'dist/corpus.json',JSON.stringify(report,null,2)+'\n');
const total=records.length;
console.log({total,detected:records.filter(r=>r.detected).length,rendered:records.filter(r=>r.actual).length,exact:records.filter(r=>r.exact).length,failures});
assert.equal(failures,0,'Invalid output, inspect the per-case report');
if (!candidate) {
  if(!reportOnly) enforce('Pele documentation',records,exactDocument);
  checkRegression(records,read('tests/coverage.json'));
}
