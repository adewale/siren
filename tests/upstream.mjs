// Exercise the review map against real pinned paths, independently of the
// release being compared. Missing *or extra* port files need an owner.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {checkout,verifyCheckout} from '../tools/checkout.mjs';
import {impact} from '../tools/impact.mjs';

verifyCheckout();
const paths=readFileSync(join(checkout,'src/diagrams/registry.ts'),'utf8');
const families=[...paths.matchAll(/from '\.\/(\w+)\/index\.js'/g)].map(m=>m[1]);
assert.equal(new Set(families).size,33,'Review the pinned diagram registry');
const review=file=>{
  assert.ok(statSync(join(checkout,file)).isFile(),file);
  const [row]=impact('M\t'+file+'\n');
  assert.ok(!row.unmapped,file);
  return row.review;
};
for(const family of families) {
  const primary='src/diagrams/'+(family==='flowchart'?'flow':family)+'.blood';
  for(const file of ['src/diagrams/'+family+'/index.ts','tests/corpus/'+family+'-docs.json'])
    assert.ok(review(file).includes(primary),file+' should point to '+primary);
}
for(const [file,path] of [
  ['src/diagrams/mindmap/render.ts','src/diagrams/mindmap_layout.blood'],
  ['src/diagrams/mindmap/render.ts','src/diagrams/common/hierarchy.blood'],
  ['tests/render/class-security.test.ts','src/diagrams/schema.blood'],
  ['src/layout/layered.ts','src/layout/layered.blood'],
  ['src/layout/compound.ts','src/layout/compound_tree.blood'],
  ['src/text/measurer.ts','src/text/measurer.blood'],
  ['src/svg/builder.ts','src/svg/builder.blood'],
  // Real changes from the 1.12.0 to 1.13.0 release diff.
  ['src/svg/palette.ts','src/svg/builder.blood'],
  ['tests/layout/compound.test.ts','src/layout/compound_tree.blood'],
  ['src/diagrams/quadrant/render.ts','src/diagrams/quadrant.blood'],
  ['tests/render/palette.test.ts','src/svg/builder.blood'],
]) assert.ok(review(file).includes(path),file+' should point to '+path);
const change='R098\tsrc/diagrams/mindmap/render.ts\tsrc/diagrams/newfamily/render.ts\n';
assert.deepEqual(impact(change).map(row=>[row.file,!!row.unmapped]),[
  ['src/diagrams/mindmap/render.ts',false],['src/diagrams/newfamily/render.ts',true]
]);
const sourceFiles=readdirSync(join(checkout,'src'),{recursive:true}).filter(f=>f.endsWith('.ts'));
const owners=impact(sourceFiles.map(f=>'M\tsrc/'+f).join('\n'));
const mapped=new Set(owners.flatMap(r=>r.review));
const blood=readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.blood'));
assert.deepEqual(blood.filter(f=>!mapped.has('src/'+f)),[],'Orphaned Blood modules');
assert.deepEqual(owners.filter(r=>r.unmapped),[],'Unmapped Pele sources');
console.log('Tracked',families.length,'diagram families,',sourceFiles.length,'upstream sources and',blood.length,'Blood files');
