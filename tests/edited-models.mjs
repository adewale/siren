// Use two separately parsed models. Comparing with a re-serialized source
// would hide wrong interpretations of literal text and exponent notation.
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import * as pele from 'pele'
import * as siren from '@ade_oshineye/siren'

const pie='pie showData\naccDescr: {state}\n"A": 1'
function edited(source, steps, options={}) {
  const a=siren.parse(source), b=pele.parse(source)
  for(const update of steps){
    update(a);update(b)
    const x=siren.render(a,options), y=pele.render(b,options)
    assert.deepEqual(x,y)
    assert.deepEqual(siren.render(a,options),x)
  }
}
for(const value of [0,1,1.25,1e-4,1e-5,1e-6,1e-7,1e15,1e16,1e20,1e21]){
  edited(pie,[m=>m.sections.set('A',value)])
}
for(const kind of ['info','pie']){
  const text=kind+'\naccDescr: {state}'+(kind==='pie'?'\n"A": 3':'')
  edited(text,[
    m=>{if(kind==='pie')m.sections.set('A',4);else m.title='Updated'},
    m=>{m.title='Literal #124; title';m.accTitle='State {old}';m.accDescr='{new}\nnext'},
    m=>{m.title='';m.accTitle='';m.accDescr=''},
  ],{idPrefix:'edited'})
}
const labels=['Item #124; Status','"Quote"','100%%','x & y','x &amp; y','{state}','Éléments','a\nb','a|b','']
const seed=124212
await fc.assert(fc.property(fc.constantFrom(...labels),fc.integer({min:-16,max:25}),fc.integer({min:1,max:9}),fc.boolean(),(key,power,n,data)=>{
  const text='---\ntitle: Initial\n---\n'+pie
  edited(text,[
    m=>{m.showData=data;m.sections.set('A',10**power);m.sections.set(key,n*10**power)},
    m=>{m.title=key;m.accDescr=key;m.sections.delete('A')},
    m=>{m.showData=true;m.sections.set('A',1);m.sections.set(key,0)},
  ],{padding:4,fontSize:17})
}),{seed,numRuns:60})
edited('pie\n"#124;":2\n"|":3',[m=>m.sections.set('New',1)])
console.log('Direct model transfer and repeated edits preserve numbers, literal captions and accessibility')

for(const source of ['pie\n"A\0B": 1','info\naccDescr: A\0B']){
  const expected=pele.render(source),model=siren.parse(source)
  assert.deepEqual(siren.render(source),expected)
  assert.deepEqual(siren.render(model),expected)
  model.title='Invalid\0caption'
  assert.throws(()=>siren.render(model),/NUL/)
}
