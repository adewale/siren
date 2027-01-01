// Diagnostic, independent of Trident's official runs. Cycle three bindings
// through every ordering. Time only render(), then compare complete SVGs.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFixtures} from '../tests/differential.mjs';
import {hash} from '../tests/contract.mjs';

const shared=readFileSync('dist/index.js','utf8');
const arms={previous:readFileSync(process.argv[2],'utf8'),shared,source:shared+'\nflowFields=()=>undefined;'};
const rows=readFixtures('trident').map(r=>r.source);
assert.equal(rows.length,1342);
const names=Object.keys(arms);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
const study={driver:hash(readFileSync(import.meta.filename)),browser:browser.version(),
  inputs:hash(JSON.stringify(rows)),warmups:30,now:1768478400000,
  builds:Object.fromEntries(names.map(k=>[k,hash(arms[k])])),rounds:[]};
try{
  for(let i=0;i<12;i++){
    const offset=(i>>1)%names.length;
    const order=names.slice(offset).concat(names.slice(0,offset));
    if(i%2)order.reverse();
    const round={order};
    for(const key of order){
      const page=await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
      await page.route('**/*',route=>route.fulfill(route.request().url().endsWith('api.js')?
        {body:arms[key],contentType:'text/javascript'}:{body:'<!doctype html>',contentType:'text/html'}));
      await page.goto('https://flow.test/');
      round[key]=await page.evaluate(async({rows,now,warmups})=>{
        Date.now=()=>now;
        const api=await import('/api.js');
        const render=source=>{
          try{return api.render(source).svg}
          catch(e){if(!(e instanceof api.PeleError))throw e;return [e.code,e.message,e.line,e.column]}
        };
        for(let j=0;j<warmups;j++)render(rows[j]);
        const result=[],cost=[];
        for(const source of rows){
          const start=performance.now();
          const value=render(source);
          const ms=performance.now()-start;
          result.push(value);
          cost.push(ms);
        }
        const flow=rows.map(s=>{try{return api.detectType(s)==='flowchart'}catch{return false}});
        const total=cost.reduce((a,b)=>a+b,0);
        const flowMs=cost.reduce((a,b,j)=>a+(flow[j]?b:0),0);
        const bytes=new TextEncoder().encode(JSON.stringify(result));
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
          b=>b.toString(16).padStart(2,'0')).join('');
        return {total,flowMs,otherMs:total-flowMs,digest,flows:flow.filter(Boolean).length,
          returned:result.filter(s=>typeof s==='string').length};
      },{rows,now:study.now,warmups:study.warmups});
      await page.close();
    }
    const expected=(study.rounds[0]??round).previous;
    for(const k of names)for(const field of ['returned','flows','digest'])
      assert.equal(round[k][field],expected[field],k+' '+field);
    study.rounds.push(round);
    writeFileSync('dist/flow-browser.json',JSON.stringify(study,null,2)+'\n');
  }
}finally{await browser.close()}
for(const k of names){
  const middle=field=>{const v=study.rounds.map(r=>r[k][field]).sort((a,b)=>a-b);return (v[5]+v[6])/2};
  console.log(k,middle('total'),middle('flowMs'),middle('otherMs'));
}
