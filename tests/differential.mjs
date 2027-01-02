// Render identical input in two independent implementations. Only classified
// parser rejections are observations. Unexpected exceptions are test failures.
import * as pele from 'pele';
import {lock} from '../tools/checkout.mjs';
import * as siren from '@ade_oshineye/siren';
import {readFileSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import {outcomes,compare,hash,enforce} from './contract.mjs';
import {checkSvg} from './runner.mjs';
import {verifyBands} from './bands.mjs';

export function readFixtures(name) {
  const pin=JSON.parse(readFileSync('tests/corpora/lock.json'))[name];
  if(name==='upstream') assert.equal(pin.commit,lock.commit,'Review upstream examples for the new pin');
  const bytes=readFileSync('tests/corpora/'+name+'.jsonl');
  assert.equal(hash(bytes),pin.sha256,'Changed fixtures: '+name);
  const cases=bytes.toString().trimEnd().split('\n').map(line=>JSON.parse(line));
  assert.equal(cases.length,pin.total);
  assert.equal(new Set(cases.map(e=>e.id)).size,pin.total);
  assert.equal(new Set(cases.map(e=>e.source)).size,pin.unique);
  return cases;
}

function observe(fn,ErrorClass) {
  try { return fn() }
  catch (e) {
    if (!(e instanceof ErrorClass) || !e.code) throw e;
    return {error:e.code,type:e.type,mermaidType:e.mermaidType,
      line:e.line,column:e.column,snippet:e.snippet,message:e.message};
  }
}
export function probe({id,source,options={},parsed=false}) {
  assert.equal(typeof source,'string');
  assert.equal(typeof id,'string');
  const opt={now:Date.UTC(2026,0,15,12),...options};
  const draw=api=>api.render(parsed?api.parse(source,opt):source,opt);
  const a=observe(()=>draw(pele),pele.PeleError);
  let b,trap;
  try { b=observe(()=>draw(siren),siren.SirenError) }
  catch(e){
    if(!(e instanceof WebAssembly.RuntimeError)) throw e;
    // A trap is never a valid rejection, even when the reference rejects.
    // Retain the failure and verify the replacement instance before proceeding.
    trap=e.stack;
    b={error:'wasm-trap'};
    assert.equal(siren.render('info').type,'info','Failed to recover from a trap');
  }
  const differences=compare(a,b);
  const row={id,sourceHash:hash(source),...(Object.keys(options).length?{optionsHash:hash(JSON.stringify(opt))}:{}),
    ...(!source.isWellFormed()?{utf16:hash(Buffer.from(source,'utf16le'))}:{}),type:a.type??null,peleError:a.error,sirenError:b.error,
    exact:a.svg!==undefined && a.svg===b.svg,differences};
  if(trap){ row.trap=trap; differences.push("trap") }
  if(b.svg!==undefined){
    if(a.svg!==b.svg && b.type==='sankey')verifyBands(b.svg,a.svg);
    try { checkSvg(b.svg,b.type) }
    catch(e) { row.invalid=e.message.slice(0,250); differences.push("invalidSVG") }
  }
  if(a.error && b.error){
    for(const key of ['type','mermaidType','line','column','snippet','message']){
      if(!isDeepStrictEqual(a[key],b[key])) differences.push('error.'+key);
    }
  }
  const headers=[{},{}];
  for(const method of ['detectType','supports']){
    const x=observe(()=>pele[method](source),pele.PeleError);
    const y=observe(()=>siren[method](source),siren.SirenError);
    headers[0][method]=x??null;
    headers[1][method]=y??null;
    if(!isDeepStrictEqual(x,y)) differences.push(method);
  }
  if(a.svg && b.svg && !row.exact){
    let i=0;
    while(a.svg[i]===b.svg[i]) i++;
    row.firstDifference={offset:i,pele:a.svg.slice(i,i+70),siren:b.svg.slice(i,i+70)};
  }
  return {...row,...outcomes(a,b,headers)};
}

export function record(name,rows,reportOnly,directory="dist") {
  assert.ok(rows.length);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,'Duplicate identifiers');
  const count=f=>rows.filter(f).length;
  const byField={};
  for(const r of rows) for(const key of r.differences) byField[key]=(byField[key]||0)+1;
  const summary={
    total:rows.length,unique:new Set(rows.map(r=>r.sourceHash)).size,
    pele:count(r=>!r.peleError),siren:count(r=>!r.sirenError),
    exact:count(r=>r.exact),renderMatch:count(r=>!r.peleError && !r.differences.length),
    rejectedByBoth:count(r=>r.peleError && r.sirenError),
    sameErrorCode:count(r=>r.peleError && r.peleError===r.sirenError),
    incompatible:count(r=>r.differences.length),byField
  };
  console.log(name,summary);
  writeFileSync(directory+'/'+name+'.json',JSON.stringify({suite:name,summary,rows},null,2)+'\n');
  if (!reportOnly) enforce(name,rows,r=>r.differences.length===0);
  return summary;
}
