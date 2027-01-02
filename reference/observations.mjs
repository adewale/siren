// No renderer imports here. Test the comparator itself with changed and
// missing observations, independently of either implementation.
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import {isDeepStrictEqual} from 'node:util';
import {hash,now} from './inputs.mjs';

// This runs unchanged in Node and the two offline Chromium pages.
export function observe(api, batch) {
  const ErrorClass = api.SirenError ?? api.PeleError;
  function draw(source, options) {
    try { return api.render(source, options) }
    catch (e) {
      if (!(e instanceof ErrorClass) || !e.code) throw e;
      return {error:{code:e.code,message:e.message,line:e.line,column:e.column}};
    }
  }
  return batch.map(({id,source,options})=>{
    const result = draw(source,options);
    if (result.error && draw('info',{now:0}).type!=='info') throw Error('Failed recovery after '+id);
    return {id,result};
  });
}

export function request({id,source,options},native=false) {
  return {id, source:native ? source.toWellFormed() : source, options:{now,...options}};
}

export function identity(input) {
  // JSON preserves lone surrogates before hashing, unlike UTF-8 encoding.
  return {id:input.id, sourceHash:hash(JSON.stringify(input.source)), optionsHash:hash(JSON.stringify(input.options))};
}

// Compare a small set of externally observable facts. Record them separately
// from bytes. Label runs may legitimately split or reflow under other metrics.
function facts(svg,strict) {
  const doc = new DOMParser({onError(level,message) {
    // A seeded edit can split a surrogate pair. U+FFFD is valid XML.
    if (level==='warning' && message==='Unicode replacement character detected, source encoding issues?') return;
    throw Error(level+' '+message);
  }})
    .parseFromString(svg,'image/svg+xml');
  const root = doc.documentElement;
  assert.equal(root.namespaceURI,'http://www.w3.org/2000/svg');
  assert.equal(root.localName,'svg');
  const dimensions = ['width','height'].map(k=>Number(root.getAttribute(k)));
  assert.ok(dimensions.every(v=>Number.isFinite(v) && v>0));
  const links=[], labels=[], accessible=[];
  for (const el of doc.getElementsByTagName('*')) {
    if (el.localName==='text') labels.push(el.textContent);
    if (el.localName==='title' || el.localName==='desc') accessible.push([el.localName,el.textContent]);
    if (el.localName==='a') links.push(el.getAttribute('href') ?? el.getAttribute('xlink:href'));
    if (!strict) continue;
    assert.ok(!['script','iframe','foreignObject'].includes(el.localName));
    for (const attr of el.attributes) {
      assert.doesNotMatch(attr.name,/^on/i);
      if (attr.localName==='href') {
        assert.doesNotMatch(attr.value.replace(/[\x00-\x20]/g,''),/^(?:data|javascript|vbscript):/i);
      }
      if (/^(?:d|x|y|transform|width|height)$/.test(attr.name)) assert.doesNotMatch(attr.value,/NaN|Infinity|undefined/);
    }
  }
  return {dimensions, links, labelHash:hash(JSON.stringify(labels)), accessibilityHash:hash(JSON.stringify(accessible))};
}

// Preserve literal user labels, data-id values and links. This secondary
// count discounts the library prefix in generated presentation attributes.
function branded(svg) {
  const presentation=/ (class|id|aria-labelledby|aria-describedby|style|fill|stroke|clip-path|mask|marker-start|marker-end)="[^"]*"/g;
  return svg.replace(/<[a-zA-Z][^>]*>/g,tag=>tag.replace(presentation,
    (attr,key)=>key==='style' ? attr.replaceAll('--siren-','--pele-')
      : attr.replace(/([" #])siren(?=[- "])/g,'$1pele').replaceAll('--siren-','--pele-')));
}

export function summarize(result,strict=true) {
  if (result.error) {
    assert.equal(result.svg,undefined,'Partial SVG on failure');
    const {code,message,line,column}=result.error;
    assert.ok(code && message);
    if (strict) {
      assert.ok(['semantic','syntax','limit','unsupported-diagram'].includes(code), code);
      assert.ok(Number.isInteger(line) && Number.isInteger(column) && line>=1 && column>=1);
    }
    return {error:code,message,line,column};
  }
  const {type,mermaidType,width,height,svg}=result;
  assert.ok(type && mermaidType && svg);
  const digest={type,mermaidType,width,height,svg:hash(svg),normalized:hash(branded(svg))};
  try {
    const {dimensions,...fields}=facts(svg,strict);
    if (strict) assert.deepEqual([width,height],dimensions);
    return {...digest,...fields};
  } catch(e) {
    if (strict) throw e;
    return {...digest,referenceXmlError:e.message.slice(0,200)};
  }
}

export function differences(a,b) {
  if (!!a.error!==!!b.error) return ['acceptance'];
  const fields = a.error ? ['error','line','column','message']
    : ['type','mermaidType','width','height','links','labelHash','accessibilityHash','svg','normalized','referenceXmlError'];
  return fields.filter(k=>!isDeepStrictEqual(a[k],b[k]));
}

export function trace(input, expected, actual) {
  assert.equal(expected.id,input.id);
  assert.equal(actual.id,input.id);
  const pele=summarize(expected.result,false), siren=summarize(actual.result);
  return {...identity(input),pele,siren,differences:differences(pele,siren)};
}

export function verifyTrace(inputs,rows) {
  assert.equal(rows.length,inputs.length,'Incomplete trace');
  assert.ok(rows.length);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,'Duplicate observation');
  const byField={};
  let exactSvg=0,normalizedSvg=0,bothRejected=0,sirenAccepted=0,peleAccepted=0;
  for (const [i,row] of rows.entries()) {
    const {pele,siren,differences:diff,...id}=row;
    assert.deepEqual(id,identity(inputs[i]),'Wrong trace row at '+i);
    assert.deepEqual(diff,differences(pele,siren),'Stale comparison '+row.id);
    if (!siren.error) sirenAccepted++;
    if (!pele.error) peleAccepted++;
    if (pele.error && siren.error) bothRejected++;
    if (siren.svg && siren.svg===pele.svg) exactSvg++;
    if (siren.normalized && siren.normalized===pele.normalized) normalizedSvg++;
    for (const key of diff) byField[key]=(byField[key]??0)+1;
  }
  return {total:rows.length,peleAccepted,sirenAccepted,bothRejected,exactSvg,normalizedSvg,byField};
}
