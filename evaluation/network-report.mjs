// Recompute the browser table from each sample and check every transfer,
// workload and failure set. Network times are measured on loopback only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';
const read=file=>JSON.parse(readFileSync('docs/data/'+file+'.json'));
const historical=process.argv.includes('--historical');
const seven=process.argv.includes('--seven');
const current=historical||seven||process.argv.includes('--current');
const series=historical?'current/':seven?'seven/':'four/';
const {observations,sizes,input,order,browser}=read('performance/'+(current?series:'')+'first-visit');
const preview=read('performance/draw-order');
const prior=read(current?'replay':'baseline').builds;
const release=read(current?'performance/'+series+'replay':'replay').builds;
const ports=read('performance/ports').sizes;
const median=samples=>samples.toSorted((a,b)=>a-b)[Math.floor(samples.length/2)];
const data=name=>observations.filter(row=>row.name===name);
const inputRows=readFileSync('tests/corpora/trident.jsonl','utf8').trimEnd().split('\n').map(r=>JSON.parse(r).source);
const official=inputRows.map((_,i)=>i);
const distinct=[...new Set(inputRows)].map(source=>inputRows.indexOf(source));
const split=official.filter(i=>i%2===0).concat(official.filter(i=>i%2));
const shuffled=official.slice();
let seed=424242;
for(let i=shuffled.length-1;i>0;i--){
  seed=(1664525*seed+1013904223)>>>0;
  const j=Math.floor(seed/4294967296*(i+1));
  [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
}
const orders={official,repeat:official,distinct,split,shuffled};
assert.equal(hash(JSON.stringify(orders)),order);
assert.equal(hash(JSON.stringify(inputRows)),input);
assert.equal(input,preview.corpus);
assert.equal(preview.current,(current?prior:release)['dist/index.js']);
assert.equal(preview.chromium,browser);
assert.equal(sizes.siren.sha256,release['dist/index.js']);
assert.equal(sizes.stream.sha256,release['dist/browser.js']);
assert.equal(sizes['siren-web.wasm'].sha256,release['dist/siren-web.wasm']);
assert.equal(sizes.previous.sha256,prior['dist/index.js']);
assert.equal(sizes.pele.sha256,ports.Pele.sha256);
for(const key of ['ondine','all.wasm'])assert.equal(sizes[key].sha256,read('performance/ondine').modules[key]);
assert.equal(observations.length,25);
assert.equal(distinct.length,662);
const failures=new Set(data('pele')[0].rows.official.failures);
assert.equal(failures.size,36);
const table=[
  '| Module | Brotli KiB | Import | First SVG | Second frame | Official | Repeat | Distinct | Separated | Shuffled |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'
];
for(const [key,label] of Object.entries({siren:'Siren',stream:'Siren streaming',previous:current?'Siren 0711abf':'Siren b00c499',pele:'Pele',ondine:'Ondine'})){
  const rows=data(key);
  for(const field of ['round','position'])assert.deepEqual(rows.map(r=>r[field]).sort(),[0,1,2,3,4]);
  const files=key==='stream'?[key,'siren-web.wasm']:key==='ondine'?[key,'all.wasm']:[key];
  for(const sample of rows){
    assert.deepEqual(sample.network.map(r=>r.file).sort(),files.sort());
    for(const entry of sample.network){
      assert.equal(entry.bytes,sizes[entry.file].brotli);
      assert.ok(entry.transfer>=entry.bytes && entry.bytes>0);
    }
    assert.ok(sample.importMs>0 && sample.firstDrawMs>=sample.importMs && sample.secondFrameMs>=sample.firstDrawMs);
    assert.equal(sample.editor[1].error,'syntax');
    assert.equal(sample.editor[2].same,false);
    assert.equal(sample.editor[3].same,true);
    for(const [name,seq] of Object.entries(orders)){
      const r=sample.rows[name];
      assert.ok(r.ms>0 && r.units>0 && r.metadata>0);
      assert.equal(r.drawn+r.failures.length,seq.length);
      assert.deepEqual(r.failures,seq.filter(i=>failures.has(i)));
      if(name!=='distinct'){
        for(const k of ['units','metadata','drawn'])assert.equal(r[k],rows[0].rows.official[k]);
      }
    }
  }
  const times=['importMs','firstDrawMs','secondFrameMs'].map(f=>median(rows.map(r=>r[f])));
  times.push(...Object.keys(orders).map(name=>median(rows.map(r=>r.rows[name].ms))));
  const kb=files.reduce((n,f)=>n+sizes[f].brotli,0)/1024;
  table.push('| '+[label,kb,...times].map(x=>typeof x==='number'?x.toFixed(1):x).join(' | ')+' |');
}
assert.deepEqual(data('siren').map(r=>r.rows.official.units),data('stream').map(r=>r.rows.official.units));
const path=historical?'docs/PERFORMANCE-16bd565.md':seven?'docs/PERFORMANCE-cdfb11e.md':current?'docs/PERFORMANCE.md':'docs/BENCHMARKS.md';
const old=readFileSync(path,'utf8'),marker=/<!-- browser-network -->[\s\S]*?<!-- \/browser-network -->/g;
assert.equal(old.match(marker)?.length,1);
const text=old.replace(marker,['<!-- browser-network -->',...table,'<!-- /browser-network -->'].join('\n'));
if(process.argv.includes('--write'))writeFileSync(path,text);
else assert.equal(old,text,'Browser report differs from observations');
console.log(table.join('\n'));
