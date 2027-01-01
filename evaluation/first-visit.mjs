// Serve compressed assets over actual loopback HTTP. No DNS or external
// requests. This measures the local transport, not a simulated WAN.
import {createServer} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {brotliCompressSync,gzipSync} from 'node:zlib';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';

const [prepared,before]=process.argv.slice(2);
const peer=JSON.parse(readFileSync(prepared)).find(x=>x.node.id==='wevm/ondine').browser;
const pinned=JSON.parse(readFileSync('docs/data/performance/ondine.json')).modules;
const assets={},sizes={};
for(const [key,path] of Object.entries({siren:'dist/index.js',stream:'dist/browser.js','siren-web.wasm':'dist/siren-web.wasm',
  previous:before,pele:fileURLToPath(import.meta.resolve('pele')),ondine:join(peer.root,peer.entry),'all.wasm':join(peer.root,'all.wasm')})){
  const bytes=readFileSync(path);
  if(['ondine','all.wasm'].includes(key))assert.equal(hash(bytes),pinned[key]);
  const br=brotliCompressSync(bytes);
  assets[key]=br;
  sizes[key]={sha256:hash(bytes),raw:bytes.length,gzip:gzipSync(bytes,{level:9}).length,brotli:br.length};
}
const server=createServer((req,res)=>{
  const key=req.url.slice(1);
  res.setHeader('Cache-Control','no-store');
  if(!key){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><main></main>')}
  if(!Object.hasOwn(assets,key)){res.statusCode=404;return res.end()}
  res.writeHead(200,{'Content-Encoding':'br','Content-Length':assets[key].length,
    'Content-Type':key.endsWith('.wasm')?'application/wasm':'text/javascript'});
  res.end(assets[key]);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium'});
const smoke=process.argv.includes('--smoke');
const source=readFixtures('trident').slice(0,smoke?12:undefined).map(row=>row.source);
const sequence=source.map((_,i)=>i);
let seed=424242;
const shuffled=sequence.slice();
for(let i=shuffled.length-1;i>0;i--){
  seed=(1664525*seed+1013904223)>>>0;
  const j=Math.floor(seed/4294967296*(i+1));
  [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
}
const distinct=Array.from(new Set(source),text=>source.indexOf(text));
const split=sequence.filter(i=>!(i%2)).concat(sequence.filter(i=>i%2));
const orders={official:sequence,repeat:sequence,distinct,split,shuffled};
if(!smoke){
  assert.equal(distinct.length,662);
  for(const order of [split,shuffled])assert.deepEqual(order.toSorted((a,b)=>a-b),sequence);
  assert.ok(split.every((id,i)=>i===0||source[id]!==source[split[i-1]]));
}
const profiles=['siren','stream','pele','ondine','previous'];
const observations=[];
// Derive expected decisions from the pinned oracle before launching any
// candidate. Compare each ordering by input index, never by count alone.
const rejectedByReference=new Set();
for(const [index,text] of source.entries()){
  try{pele.render(text,{now:Date.UTC(2026,0,15,12)})}
  catch(e){
    assert.ok(e instanceof pele.PeleError && ['syntax','unsupported-diagram'].includes(e.code));
    rejectedByReference.add(index);
  }
}
if(!smoke)assert.equal(rejectedByReference.size,36);
try {
  for(let r=0;r<(smoke?1:profiles.length);r++){
    for(let k=0;k<profiles.length;k++){
      const name=profiles[(r+k)%profiles.length];
      const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
      page.setDefaultTimeout(20000);
      await page.goto(url);
      let timer;
      const deadline=new Promise((_,fail)=>{
        timer=setTimeout(()=>fail(Error('Timed out on '+name+' round '+r)),90000);
      });
      const sample=await Promise.race([deadline,page.evaluate(async({source,orders,name})=>{
        Date.now=()=>Date.UTC(2026,0,15,12);
        const t=performance.now();
        const mod=await import('/'+name);
        const api=name==='ondine'?await globalThis.unifiedLoadOndine():mod;
        const loaded=performance.now();
        const start='flowchart LR\nA[Review]-->B[Ready]';
        const result=api.render(start);
        const drawn=performance.now();
        const target=document.querySelector('main');
        target.innerHTML=result.svg;
        const bounds=target.firstElementChild.getBoundingClientRect();
        if(!(bounds.width>0 && bounds.height>0 && target.querySelector('text')))throw Error('No initial geometry');
        await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
        const visible=performance.now();
        const network=performance.getEntriesByType('resource').filter(entry=>entry.name.endsWith(name)||entry.name.endsWith('.wasm'))
          .map(entry=>({file:new URL(entry.name).pathname.slice(1),bytes:entry.encodedBodySize,transfer:entry.transferSize}));
        const rows={};
        for(const [workload,order] of Object.entries(orders)){
          let units=0,drawn=0,metadata=0;
          const failures=[];
          const t=performance.now();
          for(const index of order){
            let value;
            try{value=api.render(source[index])}catch(err){
              if(!(err instanceof Error) || !['syntax','unsupported-diagram'].includes(err.code))throw err;
              failures.push(index);continue
            }
            if(!value.svg?.startsWith('<svg') || !value.svg.endsWith('</svg>'))throw Error('Partial SVG '+index);
            drawn++;units+=value.svg.length;
            metadata+=(value.type?.length??0)+(value.links?.length??0)+(value.width??0)+(value.height??0);
          }
          rows[workload]={ms:performance.now()-t,drawn,units,metadata,failures};
        }
        const edits=[start,'flowchart LR\nA-->',start+'\nB-->C',start];
        const editor=[];let first;
        for(const input of edits){
          const t=performance.now();
          try{
            const value=api.render(input);
            target.innerHTML=value.svg;
            first??=value.svg;
            editor.push({ms:performance.now()-t,width:target.firstElementChild.getBoundingClientRect().width,same:value.svg===first});
          }catch(e){
            if(!(e instanceof Error) || e.code!=='syntax')throw e;
            editor.push({ms:performance.now()-t,error:e.code});
          }
        }
        return {importMs:loaded-t,firstDrawMs:drawn-t,secondFrameMs:visible-t,network,rows,editor};
      },{name,source,orders})]).finally(()=>clearTimeout(timer));
      assert.equal(sample.editor[1].error,'syntax',name+' accepted invalid editor input');
      assert.equal(sample.editor[2].same,false,name+' dropped edit');
      assert.equal(sample.editor[3].same,true,name+' failed recovery');
      assert.equal(sample.editor[0].width,sample.editor.at(-1).width);
      assert.ok(sample.editor[0].width && sample.editor[2].width);
      for(const [workload,row] of Object.entries(sample.rows)){
        assert.equal(row.drawn+row.failures.length,orders[workload].length);
        const rejected=row.failures.toSorted((a,b)=>a-b);
        const expected=orders[workload].filter(i=>rejectedByReference.has(i)).sort((a,b)=>a-b);
        assert.deepEqual(rejected,expected,name+' '+workload);
      }
      for(const name of ['repeat','split','shuffled']){
        const row=sample.rows[name],ref=sample.rows.official;
        for(const field of ['units','drawn','metadata'])assert.equal(row[field],ref[field],name+' '+field);
      }
      // New page, no service worker and no HTTP cache. Require every
      // payload, including each external binary, to cross the wire.
      const files=name==='stream'?[name,'siren-web.wasm']:name==='ondine'?[name,'all.wasm']:[name];
      assert.deepEqual(sample.network.map(v=>v.file).sort(),files.sort());
      assert.ok(sample.network.every(v=>v.transfer>=v.bytes && v.bytes>0));
      for(const asset of sample.network)assert.equal(asset.bytes,sizes[asset.file].brotli);
      observations.push({round:r,position:k,name,...sample});
      console.log(r,name,sample.firstDrawMs,sample.rows.official.ms);
      await page.close();
    }
  }
  if(!smoke)writeFileSync('dist/first-visit.json',JSON.stringify({browser:browser.version(),input:hash(JSON.stringify(source)),sizes,
    order:hash(JSON.stringify(orders)),observations},null,2)+'\n');
} finally {await browser.close();server.close()}
