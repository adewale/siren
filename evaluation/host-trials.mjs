// Instrument the actual synchronous host. Measurements use a separate
// uninstrumented page. No network, no observer, no persistent disk cache.
// Usage: node evaluation/host-trials.mjs before/index.js dist/index.js
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {documents} from '../tests/edits.mjs'

const names=process.argv.slice(2)
if(!names.length)names.push('dist/index.js')
const sources=documents().map(row=>row.source)
const modules=names.map(path=>readFileSync(path,'utf8'))
const bytes=s=>Buffer.byteLength(s)
const sha=s=>createHash('sha256').update(s).digest('hex')
const script=s=>({sha:sha(s),bytes:bytes(s),gzip:gzipSync(s,{level:9}).length})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true})
const fresh=()=>browser.newPage({timezoneId:'UTC',offline:true,serviceWorkers:'block'})
try{
  const report={browser:browser.version(),node:process.version,corpus:sha(JSON.stringify(sources)),n:sources.length,modules:modules.map(script),counts:[]}
  for(const code of modules){
    const page=await fresh()
    const counts=await page.evaluate(async({code,sources})=>{
      let widths,binary,parseCalls=0
      const allWidths=new Set(),first={compiles:[]}
      WebAssembly.Module=new Proxy(WebAssembly.Module,{construct(target,args){
        const start=performance.now()
        const instance=Reflect.construct(target,args)
        first.compiles.push({bytes:args[0].byteLength,ms:performance.now()-start})
        return instance
      }})
      const decoder=new TextDecoder()
      const counters={calls:0,alloc:0,free:0,width:0,localUnique:0,canvas:0,other:0,decoded:0,encoded:0,parser:0}
      const measure=CanvasRenderingContext2D.prototype.measureText
      CanvasRenderingContext2D.prototype.measureText=function(...args){counters.canvas++;return measure.apply(this,args)}
      const decode=TextDecoder.prototype.decode
      TextDecoder.prototype.decode=function(input,...args){if(input)counters.decoded+=input.byteLength;return decode.call(this,input,...args)}
      const encode=TextEncoder.prototype.encodeInto
      TextEncoder.prototype.encodeInto=function(...args){const result=encode.apply(this,args);counters.encoded+=result.written;return result}
      WebAssembly.Instance=new Proxy(WebAssembly.Instance,{construct(target,args){
        const env=args[1]?.env
        if(!env?.siren_text_width)return Reflect.construct(target,args)
        const {siren_text_width:width,siren_inline:inline}=env
        env.siren_text_width=(p,n,size,style)=>{
          counters.width++
          const text=decode.call(decoder,new Uint8Array(binary.memory.buffer,p,n))
          const key=size+','+style+','+text
          widths.add(key);allWidths.add(key)
          return width(p,n,size,style)
        }
        env.siren_inline=(...args)=>{counters.other++;return inline(...args)}
        binary=Reflect.construct(target,args).exports
        const exports={...binary}
        for(const [key,fn] of Object.entries(exports)){
          if(typeof fn!=='function')continue
          exports[key]=(...params)=>{
            if(key==='blood_alloc')counters.alloc++
            else if(key==='blood_free')counters.free++
            else if(key.startsWith('siren_'))counters.calls++
            return fn(...params)
          }
        }
        return {exports}
      }})
      const observer='\nfor(const p of modelSyntax.all){const f=p.parse;p.parse=function(...args){globalThis.countParse();return f.apply(this,args)}}'
      globalThis.countParse=()=>parseCalls++
      const url=URL.createObjectURL(new Blob([code+observer],{type:'text/javascript'}))
      const begin=performance.now()
      const api=await import(url)
      first.importMs=performance.now()-begin
      URL.revokeObjectURL(url)
      const draw=performance.now()
      for(const source of sources){
        widths=new Set()
        const current=api.render(source,{now:1768478400000})
        first.drawMs??=performance.now()-draw
        if(!current.svg)throw Error('Missing output')
        counters.localUnique+=widths.size
      }
      return {...counters,parser:parseCalls,globalUnique:allWidths.size,memory:binary.memory.buffer.byteLength,first}
    },{code,sources})
    await page.close()
    report.counts.push(counts)
  }
  if(process.env.PROFILE_ONLY!=='1'){
    const page=await fresh()
    const samples=await page.evaluate(async({modules,sources,rounds})=>{
      const libs=[]
      for(const code of modules){
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
        try{libs.push(await import(url))}finally{URL.revokeObjectURL(url)}
      }
      const options={now:1768478400000}
      for(let i=0;i<sources.length;i++){
        const a=libs[0].render(sources[i],options)
        for(let j=1;j<libs.length;j++){
          const b=libs[j].render(sources[i],options)
          if(a.svg!==b.svg || JSON.stringify(a)!==JSON.stringify(b))throw Error('Changed drawing '+i+' in candidate '+j)
        }
      }
      let consumed=0
      const times=[]
      for(let r=-3;r<rounds;r++){
        const order=Array.from(libs.keys())
        if(r%2)order.reverse()
        const sample=[]
        for(const j of order){
          const {render}=libs[j]
          const start=performance.now()
          for(const source of sources)consumed+=render(source,options).svg.length
          sample[j]=performance.now()-start
        }
        if(r>=0)times.push(sample)
      }
      return {consumed,times}
    },{modules,sources,rounds:Number(process.env.ROUNDS??9)})
    await page.close()
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
    report.warmed={...samples,median:modules.map((_,j)=>median(samples.times.map(t=>t[j])))}
  }
  console.log(JSON.stringify(report,null,2))
} finally {await browser.close()}
