// A regression snapshot is never a definition of compatibility.
// Caller supplies the actual observations. All failures stay visible.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';

export const hash=value=>createHash('sha256').update(value).digest('hex');
export function compare(expected,actual) {
  if ('error' in expected || 'error' in actual) {
    if (!('error' in expected && 'error' in actual)) return ['acceptance'];
    return expected.error===actual.error ? [] : ['errorCode'];
  }
  const differences=[];
  for(const field of ['type','mermaidType','width','height','links','svg']){
    if(!(field in expected) || !(field in actual) || !isDeepStrictEqual(expected[field],actual[field])) differences.push(field);
  }
  return differences;
}

export function checkRegression(records,baseline) {
  assert.ok(records.length,'Missing pinned examples');
  assert.deepEqual(records.map(r=>r.id),Object.keys(baseline),'New, missing or reordered examples require a pin review');
  for (const row of records) {
    assert.ok(!row.error && row.detected && row.actual,'Failed to render '+row.id);
    const previous=baseline[row.id];
    assert.ok(previous==='exact'||/^[0-9a-f]{64}$/.test(previous),'Invalid historical hash for '+row.id);
    assert.ok((row.actual===row.target && row.exact && row.dimensions) ||
      (previous!=='exact' && row.actual===previous),'Output changed without reaching parity for '+row.id);
  }
}

export function exactDocument(r) {
  return !!(!r.error && r.detected && r.dimensions && r.exact && r.target && r.actual===r.target);
}

export function enforce(name,rows,passes) {
  assert.ok(rows.length,name+': no observations');
  const bad=rows.filter(row=>!passes(row));
  if(bad.length) {
    throw Error(name+' failed on '+bad.length+'/'+rows.length+' cases. First failures: '+
      bad.slice(0,5).map(r=>r.id).join(', '));
  }
}
