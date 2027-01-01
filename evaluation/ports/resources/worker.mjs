// Linux/Node counterpart to the in-process native probes. One renderer
// per process, no parent timing, input transport or output I/O inside a pass.
import {readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {releasedRenderer} from '../releases.mjs'

const [engine, path, mode] = process.argv.slice(2)
const now = Date.UTC(2026,0,15,12)
function bezel() {
  const env = {atob, TextEncoder, TextDecoder, Date:class extends Date {
    static now() {return now}
    constructor(...args) {if(args.length) super(...args); else super(now)}
  }}
  runInNewContext(readFileSync(path,'utf8'),env)
  return source=>env.bezelRender(source)
}
async function load() {
  if(engine==='Bezel') return bezel()
  if(engine==='MoonBit'||engine==='Nimaki'){
    const render=releasedRenderer(engine,path,now)
    return source=>render(source).svg
  }
  const {render}=await import(pathToFileURL(resolve(path)))
  return source=>render(source,{now}).svg
}
const draw=await load()
const data=readFileSync(0), sources=[]
for(let at=0;at<data.length;){
  const len=data.readUInt32LE(at)
  at+=4
  assert.ok(len<=data.length-at)
  sources.push(data.toString('utf8',at,at+len))
  at+=len
}
assert.ok(sources.length>0)
if(mode==='--verify'){
  const frames=[]
  for(const source of sources){
    const svg=Buffer.from(draw(source))
    const header=Buffer.alloc(4)
    header.writeUInt32LE(svg.length)
    frames.push(header,svg)
  }
  writeFileSync(1,Buffer.concat(frames))
}else{
  assert.equal(mode,undefined)
  let bytes
  const times=[]
  for(let i=0;i<10;i++){
    let total=0
    const begin=process.hrtime.bigint()
    for(const source of sources) total+=Buffer.byteLength(draw(source),'utf8')
    const elapsed=Number(process.hrtime.bigint()-begin)/1e6
    bytes??=total
    assert.equal(total,bytes)
    if(i>=3)times.push(elapsed)
  }
  console.log(JSON.stringify({times,bytes}))
}
