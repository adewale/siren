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

// Check the matrix against the *requested* inputs before publishing a
// verdict. A missing host, omitted case or reused row must fail even if
// all observations that made it into the report have a green summary.
export function verifyMatrix(inputs,suites,readRows) {
  const required=new Set();
  let comparisons=0;
  for(const group of ['documentation','trident','drawing','mermaid13','upstream','extension','mutations','options']){
    const fixtures=inputs[group];
    assert.ok(fixtures?.length,'Missing '+group+' fixtures');
    assert.equal(new Set(fixtures.map(r=>r.id)).size,fixtures.length,'Repeated '+group+' ID');
    const hosts=[group,group==='documentation'?'chromium':'chromium-'+group];
    if(group!=='options') {
      for(const host of ['native','factory','wasi']) hosts.push(host+'-'+group);
      if(group!=='mutations') hosts.push('parsed-'+group);
    }
    const expected=fixtures.map(({id,source})=>[id,hash(source)]);
    for(const host of hosts){
      required.add(host);
      assert.equal(suites[host]?.total,fixtures.length,'Missing or incomplete '+host);
      const {suite,rows}=readRows(host);
      assert.equal(suite,host,'Wrong trace for '+host);
      assert.equal(rows.length,fixtures.length,'Incomplete trace '+host);
      for(const [i,row] of rows.entries()){
        assert.deepEqual([row.id,row.sourceHash],expected[i],host+' input '+i);
        const {source,options={}}=fixtures[i];
        const expectedOptions=Object.keys(options).length?hash(JSON.stringify({now:Date.UTC(2026,0,15,12),...options})):undefined;
        assert.equal(row.optionsHash,expectedOptions,host+' options '+i);
        if(!source.isWellFormed())assert.equal(row.utf16,hash(Buffer.from(source,'utf16le')),host+' code units '+i);
      }
      assert.equal(suites[host].incompatible,rows.filter(row=>row.differences.length).length,'Stale '+host);
      for(const row of rows)verifyOutcome(host,row);
      comparisons+=rows.length;
    }
  }
  assert.deepEqual(new Set(Object.keys(suites)),required);
  return comparisons;
}

// The upstream parity gate never consumes these fingerprints. This second
// check pins reviewed layout differences for development between releases.
export function layoutFingerprint(rows) {
  const changes=[];
  for(const {id,sourceHash,expected,actual,differences,invalid,trap,dimensions} of rows) {
    assert.ok(!invalid && !trap,id);
    if (!differences.length) continue;
    assert.ok(differences.includes('svg') && differences.every(field=>['svg','width','height'].includes(field)),
      id+' changed outside SVG layout or paint');
    for(const digest of [sourceHash,expected,actual]) assert.match(digest,/^[0-9a-f]{64}$/,id);
    assert.notEqual(expected,actual,id);
    changes.push([id,sourceHash,expected,actual,differences,dimensions]);
  }
  return {total:rows.length,changed:changes.length,...(changes.length && {digest:hash(JSON.stringify(changes))})};
}

// Keep every outcome, including matches. Accessibility elements, references,
// and paint are covered by the SVG digest. Preserve JS diagnostics verbatim.
export function outcomes(a,b,detect) {
  const result=({svg,...fields},key)=>({
    ...fields, ...detect[key], ...(svg===undefined?{}:{svg:hash(svg)})
  });
  const pele=result(a,0),siren=result(b,1);
  return {
    outcomes:{pele,siren},
    expected:pele.svg??null,actual:siren.svg??null,
    ...(a.svg && b.svg?{dimensions:{pele:[a.width,a.height],siren:[b.width,b.height]}}:{})
  };
}

export function traceFingerprint(trace) {
  const {suite,clock,rows}=trace;
  assert.ok(rows.length && suite);
  assert.equal(new Set(rows.map(row=>row.id)).size,rows.length,'Duplicate ID in '+suite);
  for(const row of rows)verifyOutcome(suite,row);
  return {...layoutFingerprint(rows),observations:hash(JSON.stringify([suite,clock,rows]))};
}

// Independently derive the verdict from retained fields. A collector that
// forgets to list a mismatch must fail before either report can publish.
function verifyOutcome(suite,row){
  const {id,outcomes,expected,actual,dimensions,differences}=row;
  const note=suite+'/'+id;
  for(const digest of [expected,actual])if(digest!==null)assert.match(digest,/^[0-9a-f]{64}$/,note);
  const computed=[];
  if((expected===null)!==(actual===null))computed.push('acceptance');
  else if(expected!==actual)computed.push('svg');
  if(!/^(wasi|native|factory)-/.test(suite)){
    assert.ok(outcomes?.pele && outcomes.siren,note+' lacks a complete observation');
    const {pele,siren}=outcomes;
    assert.equal(row.exact,expected!==null && expected===actual,note+' exactness');
    for(const [side,digest] of [['pele',expected],['siren',actual]]) {
      const o=outcomes[side];
      for(const field of ['supports','detectType'])assert.ok(field in o,note+' missing '+field);
      assert.equal(o.error,row[side+'Error'],note+' rejection');
      if(digest===null)assert.ok(o.error && !o.svg,note);
      else {
        assert.equal(o.svg,digest,note);
        for(const field of ['type','mermaidType','links','width','height'])assert.ok(field in o,note+' missing '+field);
        assert.ok(!o.error && o.width>0 && o.height>0,note);
        if(expected && actual)assert.deepEqual(dimensions[side],[o.width,o.height],note);
      }
    }
    for(const key of ['supports','detectType'])if(!isDeepStrictEqual(pele[key],siren[key]))computed.push(key);
    if(expected && actual){
      for(const field of ['type','mermaidType','links','width','height'])
        if(!isDeepStrictEqual(pele[field],siren[field]))computed.push(field);
    }else if(!expected && !actual){
      if(pele.error!==siren.error)computed.push('errorCode');
      for(const field of ['type','mermaidType','line','column','snippet','message'])
        if(!isDeepStrictEqual(pele[field],siren[field]))computed.push('error.'+field);
    }
  }
  if(row.invalid)computed.push('invalidSVG');
  if(row.trap)computed.push('trap');
  assert.deepEqual([...differences].sort(),computed.sort(),note+' inconsistent differences');
}
