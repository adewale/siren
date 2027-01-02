// node evaluation/width-replay.mjs <earlier dist/index.js> [current dist/index.js]
// Capture real default renders, then time just their Canvas width imports.
// Both sides see the same byte slices and draw boundaries. Chromium's font
// backend is already warm. This does not estimate end-to-end render time.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {chromium} from 'playwright-core';
import {hash} from '../tests/contract.mjs';

const [prior,current='dist/index.js']=process.argv.slice(2);
assert.ok(prior,'Supply the previous embedded module');
const code=[prior,current].map(path=>read(path,'utf8'));
const modules=code.map(hash);
assert.notEqual(...modules);
const corpus=read('tests/corpora/trident.jsonl','utf8');
const pin=JSON.parse(read('tests/corpora/lock.json')).trident;
assert.equal(hash(corpus),pin.sha256);
const deck=corpus.trimEnd().split('\n').map(line=>JSON.parse(line).source);
assert.equal(deck.length,pin.total);
const config={now:1768478400000,warmup:30,settle:2,pairs:12,repeats:3};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'});
try {
  const page=await browser.newPage({timezoneId:'UTC',offline:true,serviceWorkers:'block'});
  const {output,...record}=await page.evaluate(async({code,deck,config})=>{
    Date.now=()=>config.now;
    const load=async text=>{
      const url=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
      try {return await import(url)} finally {URL.revokeObjectURL(url)}
    };
    const inputs=deck.slice(0,config.warmup).concat(deck);
    const render=async text=>{
      const api=await load(text);
      let ok=0;
      const rows=inputs.map((source,i)=>{
        draw=i;
        try {
          const out=api.render(source);
          if(i>=config.warmup)ok++;
          return out;
        } catch(e) {
          if(!(e instanceof api.PeleError))throw e;
          return [e.code,e.message,e.line,e.column,e.snippet,e.type];
        }
      });
      return {ok,output:JSON.stringify(rows.slice(config.warmup))};
    };
    const Native=WebAssembly.Instance, trace=[];
    let draw;
    WebAssembly.Instance=class extends Native {
      constructor(module,imports){
        const env=imports.env,orig=env.siren_text_width;
        if(orig)env.siren_text_width=(p,n,size,style)=>{
          const value=orig(p,n,size,style);
          const bytes=new Uint8Array(this.exports.memory.buffer,p,n).slice();
          trace.push({bytes,size,style,value,draw});
          return value;
        };
        super(module,imports);
      }
    };
    const reference=await render(code[0]);
    WebAssembly.Instance=Native;
    const candidate=await render(code[1]);
    if(!trace.length || candidate.output!==reference.output)throw Error('Missing trace or changed public output');
    // Import fresh copies to keep capture activity out of both width hosts.
    const hosts=[];
    for(const text of code)hosts.push((await load(text+'\nexport {canvasHost};')).canvasHost);
    const length=trace.reduce((a,v)=>a+v.bytes.length,0);
    const memory=new WebAssembly.Memory({initial:Math.max(1,Math.ceil(length/65536))});
    const data=new Uint8Array(memory.buffer);
    let shortAscii=0,pos=0,draws=0;
    for(const [i,row] of trace.entries()){
      row.start=pos;
      row.length=row.bytes.length;
      row.first=trace[i-1]?.draw!==row.draw;
      if(row.first)draws++;
      if(row.length<=40 && row.bytes.every(b=>b<128))shortAscii++;
      data.set(row.bytes,pos);
      pos+=row.length;
    }
    const observed=new Float64Array(trace.length);
    const execute=host=>{
      const start=performance.now();
      for(let i=0;i<trace.length;i++){
        const row=trace[i];
        if(row.first){
          if(i)host.measureWith(undefined);
          host.select();
          host.measureWith(undefined);
        }
        observed[i]=host.width(row.start,row.length,row.size,row.style);
      }
      host.measureWith(undefined);
      const ms=performance.now()-start;
      for(let i=0;i<trace.length;i++)if(!Object.is(observed[i],trace[i].value))
        throw Error('Different width at '+i);
      return ms;
    };
    const batches=[];
    for(let i=-config.settle;i<config.pairs;i++){
      const pair={empty:[],repeat:[]};
      for(const j of i%2?[1,0]:[0,1]){
        const host=hosts[j](new TextDecoder('utf-8',{fatal:true}),()=>memory);
        pair.empty[j]=execute(host);
        let sum=0;
        for(let k=0;k<config.repeats;k++)sum+=execute(host);
        pair.repeat[j]=sum/config.repeats;
      }
      if(i>=0)batches.push(pair);
    }
    return {...reference,drawsWithWidths:draws,imports:trace.length,shortAscii,batches};
  },{code,deck,config});
  const mid=xs=>{
    const ordered=xs.toSorted((a,b)=>a-b);
    return (ordered[(xs.length-1)>>1]+ordered[xs.length>>1])/2;
  };
  const summary={};
  for(const mode of ['empty','repeat']){
    const pairs=record.batches.map(row=>row[mode]);
    const ratios=pairs.map(([a,b])=>b/a);
    summary[mode]={medianMs:[0,1].map(i=>mid(pairs.map(row=>row[i]))),
      pairedRatio:mid(ratios),wins:ratios.filter(r=>r<1).length};
  }
  console.log(JSON.stringify({driver:hash(read(import.meta.filename)),modules,browser:browser.version(),
    zone:'UTC',pin,config,result:hash(output),summary,...record},null,2));
} finally {await browser.close()}
