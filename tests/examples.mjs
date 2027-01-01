// Compare independent documentation examples supplied as [{id,source}].
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {render,SirenError} from '@adewale/siren';
import {checkSvg,reference} from './runner.mjs';

const file=process.argv[2];
if (!file) throw Error('Use npm run examples -- path/to/examples.json');
const examples=JSON.parse(readFileSync(file));
assert.ok(Array.isArray(examples) && examples.length);
const rows=[];
for (const {id,source} of examples) {
  assert.equal(typeof source,'string');
  assert.equal(typeof id,'string');
  const row={id};
  let a,b;
  try {a=reference(source)} catch(e) {if(!e.code) throw e; row.peleError=e.code}
  try {b=render(source)} catch(e) {if(!(e instanceof SirenError)) throw e; row.sirenError=e.code}
  if (b) checkSvg(b.svg,b.type);
  row.sameAcceptance=Boolean(a)===Boolean(b);
  if(a && b) {
    row.sameType=a.type===b.type && a.mermaidType===b.mermaidType;
    row.exact=a.svg===b.svg;
  }
  rows.push(row);
}
const summary={
  total:rows.length,pele:rows.filter(r=>!r.peleError).length,siren:rows.filter(r=>!r.sirenError).length,
  acceptanceDifferences:rows.filter(r=>!r.sameAcceptance).length,
  typeDifferences:rows.filter(r=>r.sameType===false).length,exact:rows.filter(r=>r.exact).length,
};
console.log(summary);
writeFileSync('dist/examples.json',JSON.stringify({summary,rows},null,2)+'\n');
assert.equal(summary.acceptanceDifferences,0,'See dist/examples.json for differences');
assert.equal(summary.typeDifferences,0,'See dist/examples.json for differences');
