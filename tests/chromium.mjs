// Run each public ESM entry point in its own Chromium page. Both packages
// choose their real browser measurement path with the same installed fonts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {chromium} from 'playwright-core';
import {outcomes,compare,hash} from './contract.mjs';
import {record} from './differential.mjs';
import {checkSvg} from './runner.mjs';
import {canvasChecks} from './canvas-checks.mjs';
import {verifyBands} from './bands.mjs';

async function load(context,name) {
  const page=await context.newPage();
  const source=readFileSync(new URL(import.meta.resolve(name)),'utf8');
  return page.evaluateHandle(async code=>{
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    try { return await import(url) }
    finally { URL.revokeObjectURL(url) }
  },source);
}

// This entire function runs in Chromium. Keep rendering and detection in
// the same page across batches so cache and instance reuse are exercised.
function observe(api,batch) {
  return batch.map(({id,source,options})=>{
    let trap;
    function call(fn) {
      try { return fn() }
      catch(e) {
        if(e instanceof WebAssembly.RuntimeError) {
          trap=e.stack || e.message;
          if(api.render('info').type!=='info') throw Error('Failed to recover after '+id);
          return {error:'wasm-trap'};
        }
        if(!(e instanceof api.PeleError) || !e.code) throw e;
        return {error:e.code,type:e.type,mermaidType:e.mermaidType,
          line:e.line,column:e.column,snippet:e.snippet,message:e.message};
      }
    }
    const result=call(()=>api.render(source,{now:Date.UTC(2026,0,15,12),...options}));
    return {id,result,detectType:call(()=>api.detectType(source)),supports:call(()=>api.supports(source)),trap};
  });
}

function diagnostic({id,source,options={}},reference,candidate) {
  assert.equal(reference.id,id);
  assert.equal(candidate.id,id);
  const a=reference.result,b=candidate.result;
  const differences=compare(a,b);
  const row={id,sourceHash:hash(source),
    ...(Object.keys(options).length?{optionsHash:hash(JSON.stringify({now:Date.UTC(2026,0,15,12),...options}))}:{}),
    ...(!source.isWellFormed()?{utf16:hash(Buffer.from(source,'utf16le'))}:{}),type:a.type??null,peleError:a.error,sirenError:b.error,
    exact:a.svg!==undefined && a.svg===b.svg,differences};
  if(reference.trap || candidate.trap) {
    row.trap=reference.trap || candidate.trap;
    differences.push('trap');
  }
  if(b.svg!==undefined) {
    if(a.svg!==b.svg && b.type==='sankey')verifyBands(b.svg,a.svg);
    try { checkSvg(b.svg,b.type) }
    catch(e) { row.invalid=e.message.slice(0,250); differences.push('invalidSVG') }
  }
  if(a.error && b.error) {
    for(const key of ['type','mermaidType','line','column','snippet','message']){
      if(!isDeepStrictEqual(a[key],b[key])) differences.push('error.'+key);
    }
  }
  for(const method of ['detectType','supports']){
    if(!isDeepStrictEqual(reference[method],candidate[method])) differences.push(method);
  }
  if(a.svg && b.svg && !row.exact){
    let i=0;
    while(a.svg[i]===b.svg[i]) i++;
    row.firstDifference={offset:i,pele:a.svg.slice(i,i+70),siren:b.svg.slice(i,i+70)};
  }
  const headers=[reference,candidate].map(r=>({detectType:r.detectType??null,supports:r.supports??null}));
  return {...row,...outcomes(a,b,headers)};
}

async function collect(browser,docs) {
  const context=await browser.newContext({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
  await context.route('**/*',route=>route.abort());
  const packages=await Promise.all(['pele','@ade_oshineye/siren'].map(name=>load(context,name)));
  const rows=[],verified=new Set();
  for(let i=0;i<docs.length;i+=16) {
    const batch=docs.slice(i,i+16);
    const [pele,siren]=await Promise.all(packages.map(api=>api.evaluate(observe,batch)));
    for(const [j,input] of batch.entries()){
      rows.push(diagnostic(input,pele[j],siren[j]));
      const check=canvasChecks.get(input.id);
      if(check){
        check(input.source,pele[j].result,siren[j].result);
        verified.add(input.id);
      }
    }
  }
  return {rows,verified};
}

export async function browserDocs(docs,directory,name='chromium',required=[]) {
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium',timeout:30000});
  let timer;
  try {
    // Playwright's default timeout does not apply to evaluate().
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Chromium documentation run exceeded 120 seconds')),120000);
    });
    const {rows,verified}=await Promise.race([collect(browser,docs),deadline]);
    assert.equal(rows.length,docs.length);
    for(const id of required)assert.ok(verified.has(id),'missing Canvas control for '+id);
    return record(name,rows,true,directory);
  } finally {
    clearTimeout(timer);
    await browser.close();
  }
}
