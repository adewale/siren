import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import * as pele from 'pele'
import * as siren from '@ade_oshineye/siren'

const seed=904421
// Distinguish UTF-16 source lengths from code points, ABI bytes and
// generated option headers. The authored text is not all comments.
await fc.assert(fc.property(fc.integer({min:25000,max:25080}),n=>{
  const text='pie\n"𝄞'+(' '.repeat(2*n))+'x":1'
  const limit=text.length
  assert.throws(()=>siren.parse(text,{limit:limit-1}),{code:'limit'})
  const parsed=siren.parse(text,{limit})
  const expected=pele.render(text,{limit})
  assert.deepEqual(siren.render(parsed,{limit:0}),expected)
  assert.deepEqual(siren.render(text,{limit}),expected)
  assert.throws(()=>siren.render(text),{code:'limit'})
}),{seed,numRuns:4})

// Output limits apply to the final SVG (including escaped XML) on each
// draw, independently of how the model was originally parsed.
const model=siren.parse('pie\n"A":1')
model.sections=new Map([['&'.repeat(270000),1]])
assert.throws(()=>siren.render(model),{code:'limit'})
const raised=siren.render(model,{outputLimit:5000000})
assert.ok(raised.svg.length>4000000)
assert.equal(raised.svg.length,siren.render(model,{outputLimit:raised.svg.length}).svg.length)
assert.throws(()=>siren.render(model,{outputLimit:raised.svg.length-1}),{code:'limit'})
assert.throws(()=>siren.render(model),{code:'limit'})

const left=Array(71).fill('A').join(' & ')
const right=Array(71).fill('B').join(' & ')
const graph='flowchart LR\n'+left+' ~~~ '+right
assert.throws(()=>siren.render(graph),{code:'limit'})
const parsed=siren.parse(graph,{maxEdges:5041})
assert.equal(parsed.edges.length,5041)
assert.throws(()=>siren.parse(graph,{maxEdges:5040}),{code:'limit'})
const accepted=siren.render(parsed,{maxEdges:0})
assert.deepEqual(siren.render(graph,{maxEdges:5041}),accepted)
assert.throws(()=>siren.render(graph),{code:'limit'})
console.log('Raised source, output and expanded edge budgets are local to one call')
