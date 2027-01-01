// Inspect two complete local runs. Never rewrite the checked-in pins here.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {traceFingerprint,hash} from '../tests/contract.mjs';
const read=path=>JSON.parse(readFileSync(path));
const run=dir=>file=>read(join(dir,file+'.json'));
const before=run(process.argv[2]);
const current=read('dist/compatibility.json');
const after=run(current.directory);
const previous=before('summary');
assert.deepEqual(after('summary'),current);
for(const key of ['seed','reference','missing','comparisons'])assert.deepEqual(current[key],previous[key],key);
assert.deepEqual(current.missing,[]);
assert.deepEqual(Object.keys(current.suites),Object.keys(previous.suites));
const deltas=[],fixed=[],pins={reference:current.reference,seed:current.seed,suites:{}};
let total=0;
for(const suite in current.suites){
  const a=before(suite),b=after(suite);
  for(const trace of [a,b])assert.equal(trace.suite,suite);
  assert.deepEqual(a.clock,b.clock);
  assert.equal(a.rows.length,b.rows.length);
  assert.deepEqual(b.summary,current.suites[suite]);
  pins.suites[suite]=traceFingerprint(b);
  for(const [i,row] of b.rows.entries()){
    const old=a.rows[i];
    const note=suite+'/'+row.id;
    for(const key of ['id','sourceHash','edit','optionsHash','utf16','transport','type','trap','invalid','peleError','sirenError'])
      assert.deepEqual(old[key],row[key],note+' '+key);
    if(old.outcomes) {
      assert.deepEqual(old.outcomes.pele,row.outcomes.pele,note+' oracle changed');
      for(const field of new Set([...Object.keys(old.outcomes.siren),...Object.keys(row.outcomes.siren)])){
        if(!['svg','width','height'].includes(field))assert.deepEqual(old.outcomes.siren[field],row.outcomes.siren[field],note+' '+field);
      }
      if(old.actual===row.actual)assert.deepEqual(old,row,note+' changed without an SVG delta');
    }
    if('expected' in old)assert.equal(old.expected,row.expected,note+' reference hash');
    // Legacy traces did not preserve matching public results. Compare all
    // retained fields at migration and never infer a missing hash.
    if(!('expected' in old)){
      for(const key in old)assert.deepEqual(row[key],old[key],note+' legacy '+key);
    }else if(old.actual!==row.actual){
      deltas.push({suite,id:row.id,source:row.sourceHash,old:old.actual,actual:row.actual,expected:row.expected});
    }else for(const key in old)assert.deepEqual(row[key],old[key],note+' '+key);
    if(['documentation','trident','drawing','mermaid13'].includes(suite))fixed.push(row);
    total++;
  }
}
assert.equal(total,current.comparisons);
function count(rows){
  const drawn=rows.filter(r=>r.expected!==null);
  return {total:rows.length,drawn:drawn.length,exact:drawn.filter(r=>r.expected===r.actual).length,
    accepted:rows.filter(r=>r.actual!==null).length,rejectionAgreement:rows.filter(r=>!r.expected&&!r.actual).length,
    mismatchedDecisions:rows.filter(r=>(r.actual===null)!==(r.expected===null)).length};
}
const distinct=new Map();
for(const row of fixed){
  const k=row.utf16??row.sourceHash;
  if(distinct.has(k))assert.deepEqual(distinct.get(k).outcomes,row.outcomes,row.id);
  distinct.set(k,row);
}
const summary={weighted:count(fixed),distinct:count([...distinct.values()])};
const delta={previous:previous.moduleHash,current:current.moduleHash,total,summary,deltas};
const write=(path,data)=>writeFileSync('dist/'+path+'.json',JSON.stringify(data,null,2)+'\n');
write('review-delta',delta);
write('review-candidate',pins);
console.log({total,summary,changes:deltas.length,changedSources:new Set(deltas.map(d=>d.source)).size,
  deltaHash:hash(JSON.stringify(deltas))});
