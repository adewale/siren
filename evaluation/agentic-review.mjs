// Report observations separately from byte parity. --browser --check also
// enforces the corrected structural and public host behavior.
import {checkAgentic} from '../tests/agentic-assertions.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as pele from 'pele'
import * as siren from '@adewale/siren'
import {documents} from '../tests/edits.mjs'
import {readFixtures} from '../tests/differential.mjs'
import {checkSvg,now} from '../tests/runner.mjs'
import {hash} from '../tests/contract.mjs'

const checked=process.argv.includes('--check')
const pointOf = (el,x,y) => [x,y].map(field=>{
  assert.ok(el.hasAttribute(field),field)
  const value=Number(el.getAttribute(field))
  assert.ok(Number.isFinite(value),field)
  return value
})
const pairs = value => [...value.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]])
const nodes = (parent,name) => Array.from(parent.getElementsByTagName(name))
const matches = (node,cls) => node.getAttribute('class')?.split(' ').includes(cls)

// Intersect the emitted bolt polygon with the orthogonal line of travel.
// Pick the first boundary on the outside-facing ray. No shape constants.
function measure(point, centre, polygon) {
  const axis = Math.abs(point[0]-centre[0])<0.01 ? 1 : 0, cross = 1-axis
  const side = Math.sign(point[axis]-centre[axis])
  assert.ok(side && Math.abs(point[cross]-centre[cross])<0.01, 'expected a cardinal approach')
  const hits=[]
  for (let i=0; i<polygon.length; i++) {
    const a=polygon[i], b=polygon[(i+1)%polygon.length]
    if (a[cross]===b[cross]) continue
    const t=(point[cross]-a[cross])/(b[cross]-a[cross])
    if (t>=0 && t<=1) hits.push(a[axis]+t*(b[axis]-a[axis]))
  }
  assert.ok(hits.length>=2)
  const outline=[...point]
  outline[axis]=side>0 ? Math.max(...hits) : Math.min(...hits)
  return {point,outline,delta:side*(point[axis]-outline[axis])}
}

function inspect(api,source) {
  const {svg,type}=api.render(source,{now})
  const groups=nodes(checkSvg(svg,type),'g')
  const bolts=groups.filter(g=>matches(g,'pele-shape-bolt'))
  const edges=new Map(groups.filter(g=>matches(g,'pele-edge')).map(g=>[g.getAttribute('data-id'),g]))
  const results=[]
  for (const bolt of bolts) {
    const id=bolt.getAttribute('data-id')
    const [centre]=pairs(bolt.getAttribute('transform'))
    const polygon=pairs(nodes(bolt,'polygon')[0].getAttribute('points')).map(([x,y])=>[x+centre[0],y+centre[1]])
    for (const edge of api.parse(source).edges) {
      if (edge.start!==id && edge.end!==id) continue
      assert.equal(edge.type,'arrow_point')
      const incoming=edge.end===id
      const path=nodes(edges.get(edge.id),'path').find(p=>Boolean(matches(p,'pele-marker'))===incoming)
      const [point]=pairs(path.getAttribute('d'))
      results.push({edge:edge.id,role:incoming?'tip':'start', ...measure(point,centre,polygon)})
    }
  }
  return {svg,results}
}

// Each fixture uses cardinal arrivals. The signed distance is to the
// polygon centreline, before accounting for the width of either stroke.
const inputs=[documents(), ...['drawing','trident','mermaid13'].map(readFixtures)].flat()
assert.equal(inputs.length,5790)
const bolts=inputs.filter(row=>/bolt|com-link/i.test(row.source))
const trials=['TB','BT','LR','RL'].map(id=>({id,source:'flowchart '+id+'\n A --> B@{ shape: bolt }\n B --> C'}))
const triangle='flowchart TB\n A --> B@{ shape: tri }\n C --o B'
const fanout='flowchart RL\nA-->B\nB-->C\nB-->D\nB-->E\nB-->|temporarily skipped|B'

function markerOverlap(svg){
  const doc=checkSvg(svg,'flowchart')
  const [a,b,c]=pairs(nodes(doc,'path').find(p=>matches(p,'pele-marker')).getAttribute('d'))
  const centre=pointOf(nodes(doc,'circle').find(p=>matches(p,'pele-marker')),'cx','cy')
  // The centre of the incoming circle inside the other arrow is a
  // sufficient witness. This does not rule out smaller overlaps.
  const side=([x,y],[u,v])=>(centre[0]-x)*(v-y)-(centre[1]-y)*(u-x)
  const signs=[side(a,b),side(b,c),side(c,a)].map(Math.sign)
  return {arrow:[a,b,c],centre,covered:signs[0]!==0 && new Set(signs).size===1}
}

function labelConflict(svg){
  const groups=nodes(checkSvg(svg,'flowchart'),'g')
  const group=(cls,id)=>groups.find(g=>matches(g,cls)&&g.getAttribute('data-id')===id)
  const rect=nodes(group('pele-edge-label','L_B_B_0'),'rect')[0]
  const [x,y]=pointOf(rect,'x','y'),[w,h]=pointOf(rect,'width','height')
  const radius=Number(rect.getAttribute('rx')||0)
  const path=nodes(group('pele-edge','L_B_E_0'),'path')[0].getAttribute('d')
  assert.match(path,/^M[-\d.,]+(?:L[-\d.,]+)*C/)
  const a=pairs(path.split('C')[0]).at(-1)
  const [b,c,d]=pairs(path.slice(path.indexOf('C')+1))
  // One point strictly inside the solid part of the rounded rectangle
  // proves an intersection. This is a witness for this particular curve.
  const t=0.6,u=1-t
  const [px,py]=[0,1].map(i=>u**3*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t**3*d[i])
  return {point:[px,py],box:[x,y,w,h],inside:px>x+radius&&px<x+w-radius&&py>y&&py<y+h}
}

const sankey='sankey-beta\nA,B,1000000\nA,C,1\nA,D,1'
function bands(svg){
  const doc=checkSvg(svg,'sankey')
  const origin=nodes(doc,'rect').find(r=>r.getAttribute('data-id')==='A')
  const [y,height]=pointOf(origin,'y','height')
  const intervals=nodes(doc,'path').filter(p=>matches(p,'pele-sankey-link')).map(path=>{
    const points=pairs(path.getAttribute('d'))
    assert.equal(points[0][0],points.at(-1)[0])
    return [points[0][1],points.at(-1)[1]]
  })
  assert.equal(intervals.length,3)
  return {origin:[y,y+height],intervals,total:intervals.reduce((sum,[lo,hi])=>sum+Math.abs(hi-lo),0)}
}

function geometry(){
  const gold=new Map(),endpoints=new Map()
  const results={referenceInputs:inputs.length,literalMatches:bolts.length,differentSvg:[]}
  for (const [name,api] of Object.entries({pele,siren})) {
    function compare(id,svg){
      if(name==='pele')gold.set(id,svg)
      else if(gold.get(id)!==svg)results.differentSvg.push(id)
    }
    function probe({id,source}){
      const {svg,results}=inspect(api,source)
      compare(id,svg)
      const terminalIds=results.map(({edge,role})=>[edge,role])
      if(name==='pele')endpoints.set(id,terminalIds)
      else if(checked)assert.deepEqual(terminalIds,endpoints.get(id),'missing bolt terminal in '+id)
      return {id,distances:results.map(p=>+p.delta.toFixed(4))}
    }
    const controls=trials.map(probe)
    assert.ok(controls.every(t=>t.distances.length===2))
    const affected=bolts.map(probe).filter(r=>r.distances.some(d=>Math.abs(d)>0.02))
    const markers=api.render(triangle,{now}).svg
    const label=api.render(fanout,{now}).svg
    const ribbons=api.render(sankey,{now}).svg
    compare('sankey',ribbons)
    compare('triangle',markers)
    compare('fanout',label)
    results[name]={controls,affected,terminals:affected.flatMap(r=>r.distances).filter(d=>Math.abs(d)>0.02).length,
      markers:markerOverlap(markers),label:labelConflict(label),bands:bands(ribbons)}
  }
  return results
}

function edited(api,source,change,read){
  const model=api.parse(source)
  api.render(model,{now}) // Confirm that the original model renders.
  change(model)
  try{
    const {svg,type,width}=api.render(model,{now})
    return {width,text:read(checkSvg(svg,type))}
  }catch(error){
    if(!(error instanceof api.PeleError))throw error
    return {error:error.code}
  }
}
function modelsAndPaint(api){
  const rows={}
  for(const n of [0,1,1.23,1e-4,1e-5,1e-6,1e-7,1e15,1e16,1e20,1e21]){
    rows['value '+n]=edited(api,'pie showData\n"A":1',m=>m.sections.set('A',n),
      doc=>nodes(doc,'text').map(t=>t.textContent).find(t=>t.startsWith('A ['))??null)
  }
  for(const kind of ['info','pie']){
    rows[kind+' description']=edited(api,kind+'\naccDescr: {state}'+(kind==='pie'?'\n"A": 3':''),
      m=>{if(kind==='pie')m.sections.set('A',4);else m.title='Updated'},
      doc=>nodes(doc,'desc')[0]?.textContent??null)
  }
  for(const color of ['#000','#0007','#0008','#000f','#000000','#0000007f','#00000080','#000000ff']){
    const {svg,type}=api.render('flowchart LR\n A[Caption]\n style A fill:'+color,{now})
    const label=nodes(checkSvg(svg,type),'text').find(t=>t.textContent==='Caption')
    rows[color]=label.getAttribute('fill')||'inherited'
  }
  return rows
}

const expected=modelsAndPaint(pele),actual=modelsAndPaint(siren)
const differences=Object.keys(expected).filter(k=>JSON.stringify(expected[k])!==JSON.stringify(actual[k]))
const review={
  reference:JSON.parse(readFileSync('upstream.lock','utf8')).commit,
  moduleHash:hash(readFileSync('dist/index.js')),
  corpus:hash(JSON.stringify(inputs.map(row=>[row.id,row.source]))),
  clock:now,
  geometry:geometry(),modelsAndPaint:{expected,actual,differences}
}
if(process.argv.includes('--browser'))review.font=await fontProbe()
if(checked)checkAgentic(review)
console.log(JSON.stringify(review,null,2))

async function fontProbe(){
  const {chromium}=await import('playwright-core')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true})
  try{
    const context=await browser.newContext({offline:true})
    const page=await context.newPage()
    const code=readFileSync('dist/index.js','utf8')
    const font=readFileSync(process.env.PROBE_FONT||'/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf','base64')
    const samples=await page.evaluate(async({code,font})=>{
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
      const api=await import(url)
      URL.revokeObjectURL(url)
      const face=new FontFace('ProbeMono',Uint8Array.from(atob(font),c=>c.charCodeAt(0)))
      await face.load()
      document.fonts.add(face)
      await document.fonts.ready
      const label='iiiiiiiiiiiiii'
      const source='flowchart LR\n A['+label+'] --> B'
      const options={fontFamily:'ProbeMono'}
      function sample(){
        const c=document.createElement('canvas').getContext('2d')
        c.font='16px ProbeMono, sans-serif'
        return {canvas:c.measureText(label).width,diagram:api.render(source,options).width,
          faces:document.fonts.size,status:document.fonts.status}
      }
      const before=sample()
      face.family='DifferentMono'
      await document.fonts.ready
      for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)
      const after=sample()
      api.forgetTextWidths()
      return {before,after,cleared:sample()}
    },{code,font})
    assert.notEqual(samples.before.canvas,samples.after.canvas,'Probe requires two distinct text widths')
    return {chromium:browser.version(),fontHash:hash(Buffer.from(font,'base64')),...samples,stale:samples.after.diagram!==samples.cleared.diagram}
  }finally{await browser.close()}
}
