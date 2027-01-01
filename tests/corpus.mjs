import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {siren,checkSvg,reference} from './runner.mjs';
const lock = JSON.parse(readFileSync('upstream.lock'));
const read = file => JSON.parse(readFileSync(file));
const checkout = process.env.PELE || '.cache/pele';
const rev = root => execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(rev(checkout),lock.commit,'Wrong reference checkout');
assert.equal(read('node_modules/pele/package.json').version,lock.tag);
const candidate = process.argv[2];
const next = candidate && (await import(pathToFileURL(join(candidate,'dist/pele.js'))));
const hash = s => createHash('sha256').update(s).digest('hex');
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
function run(fn,src){
  try {return fn(src,{now: Date.UTC(2026,0,15,12)})}
  catch(error) { if(!error.code) throw error; return {code:error.code} }
}
let failures=0;
for(const [id,src] of inputs) {
  const old=run(reference,src);
  const ref=next ? run(next.render,src) : old;
  const row={id, type:ref.type, old:old.svg?hash(old.svg):old.code, target:ref.svg?hash(ref.svg):ref.code};
  records.push(row);
  try {
    const [kind,mermaidType]=siren(src,'--detect').trimEnd().split('\t');
    row.detected=kind===ref.type && mermaidType===ref.mermaidType;
    const output=siren(src);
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
writeFileSync(candidate ? 'dist/candidate.json' : 'dist/corpus.json',JSON.stringify(report,null,2)+'\n');
const total=records.length;
console.log({total,detected:records.filter(r=>r.detected).length,rendered:records.filter(r=>r.actual).length,exact:records.filter(r=>r.exact).length,failures});
const baseline='tests/coverage.json';
if(process.env.RECORD==='1' && !candidate && !failures){
  assert.ok(records.length && records.every(r=>r.detected && r.actual),'Refusing to record missing coverage');
  writeFileSync(baseline,JSON.stringify(Object.fromEntries(records.map(r=>[r.id,r.exact?'exact':'actual'])),null,2)+'\n');
}
if (!candidate) {
  const expected=read(baseline);
  assert.deepEqual(Object.keys(expected),records.map(r=>r.id),'Check new, missing or changed cases');
  for(const r of records) assert.ok(r.detected && r[expected[r.id]],'Regressed '+r.id+' expected '+expected[r.id]);
}
assert.equal(failures,0,'See dist/corpus.json for individual failures');
if(process.env.STRICT==='1') assert.ok(records.every(r=>r.exact && r.detected));
