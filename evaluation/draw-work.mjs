// Count work outside the timing campaign. Only the host calls are wrapped.
// Each engine/option combination starts on a new page with a fixed clock.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {hash} from '../tests/contract.mjs'
import {readFixtures} from '../tests/differential.mjs'

const sources=readFixtures('trident').map(r=>r.source)
const orderProbe=process.argv[2]==='--order'
const before=orderProbe?null:readFileSync(process.argv[2],'utf8')
const current=readFileSync('dist/index.js','utf8')
if(!orderProbe)assert.equal(hash(before),'9bf7180b0c78feec029c5dc1212647d7820691c0114f15b6d399e8b6b55994d9')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
const data={chromium:browser.version(),before:orderProbe?undefined:hash(before),current:hash(current),corpus:hash(JSON.stringify(sources)),
  clock:Date.UTC(2026,0,15,12),cases:sources.length,distinct:new Set(sources).size,results:{}}
try{
  let expected
  const programs=orderProbe?{redraw:current,siren:current,separated:current}:{before,redraw:current,siren:current}
  const ids=sources.map((_,i)=>i)
  const separated=ids.filter(i=>i%2===0).concat(ids.filter(i=>i%2===1))
  assert.deepEqual(separated.toSorted((a,b)=>a-b),ids)
  for(const [scenario,code] of Object.entries(programs)){
    const order=scenario==='separated'?separated:ids
    const page=await browser.newPage({timezoneId:'UTC',offline:true})
    const {phases,rows}=await page.evaluate(async({scenario,sources,code,clock,order})=>{
      Date.now=()=>clock
      let counts
      const measure=CanvasRenderingContext2D.prototype.measureText
      CanvasRenderingContext2D.prototype.measureText=function(...args){
        counts.canvasCalls++
        return measure.apply(this,args)
      }
      const Instance=WebAssembly.Instance
      WebAssembly.Instance=new Proxy(Instance,{construct(Target,[module,imports]){
        const width=imports?.env?.siren_text_width
        if(!width)return new Target(module,imports)
        const env={...imports.env,siren_text_width(...args){
          counts.widthRequests++
          return width(...args)
        }}
        const exports={...new Target(module,{...imports,env}).exports}
        for(const [name,call] of Object.entries(exports)){
          if(name.startsWith('siren_render'))exports[name]=(...args)=>{
            counts.drawCalls++
            return call(...args)
          }
        }
        return {exports}
      }})
      const {render}=await import(URL.createObjectURL(new Blob([code],{type:'text/javascript'})))
      function run(inputs){
        counts={drawCalls:0,widthRequests:0,canvasCalls:0,success:0,successWithoutDraw:0}
        const results=inputs.map(source=>{
          const start=counts.drawCalls
          try{
            const result=scenario==='redraw'?render(source,{}):render(source)
            counts.success++
            if(start===counts.drawCalls)counts.successWithoutDraw++
            return result
          }catch(error){
            if(!error.code)throw error
            const {code,message,line,column,snippet}=error
            return {code,message,line,column,snippet}
          }
        })
        return {counts,results}
      }
      const batch=order.map(i=>sources[i])
      const warm=run(sources.slice(0,30)), first=run(batch), again=run(batch)
      if(JSON.stringify(first.results)!==JSON.stringify(again.results))throw Error('Repeat changed results')
      return {phases:{warm:warm.counts,first:first.counts,again:again.counts},rows:first.results}
    },{scenario,code,sources,clock:data.clock,order})
    await page.close()
    // Restore occurrence order, including errors and duplicate sources.
    const restored=new Array(sources.length)
    assert.equal(rows.length,order.length)
    order.forEach((id,i)=>{restored[id]=rows[i]})
    const digest=hash(JSON.stringify(restored))
    expected??=digest
    assert.equal(digest,expected,scenario)
    assert.equal(phases.first.success,1306)
    if(scenario==='redraw'||scenario==='before')assert.equal(phases.first.successWithoutDraw,0)
    assert.ok(phases.first.widthRequests>0&&phases.first.canvasCalls>0)
    data.results[scenario]={...phases,digest}
    if(orderProbe){
      data.results[scenario].adjacent=order.filter((idx,i)=>i>0&&sources[order[i-1]]===sources[idx]).length
      data.results[scenario].orderHash=hash(JSON.stringify(order))
      if(scenario==='separated')assert.equal(data.results[scenario].adjacent,0)
    }
    console.log(scenario,phases.first)
  }
  writeFileSync(orderProbe?'dist/draw-order.json':'dist/draw-work.json',JSON.stringify(data,null,2)+'\n')
}finally{await browser.close()}
