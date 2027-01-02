// Compare the option boundary with pinned Pele. The simulated Canvas below
// exposes actual font selection and invalidation independently of SVG bytes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as fc from 'fast-check'
import * as pele from 'pele'
import * as siren from '@ade_oshineye/siren'
import {createSiren} from '@ade_oshineye/siren/factory'

const seed=424242
const source='flowchart LR\n A[Caption] --> B'
function compare(text,options){
  const expected=pele.render(text,options)
  assert.deepEqual(siren.render(text,options),expected)
  assert.deepEqual(siren.render(siren.parse(text,options),options),pele.render(pele.parse(text,options),options))
}
for(const fontFamily of ["'Open Sans',Arial,sans-serif",'"Open Sans", Arial','"A & B", "One, Two", sans-serif']){
  compare(source,{fontFamily,fontFamilyMono:fontFamily})
}
const event=n=>'eventmodeling\ntf 01 evt Event [[Details]]\ndata Details {\n  %% inside '+n+'\n  item: '+n+'\n}'
for(const config of [{},{theme:'base'}])compare(event(5),{config})
fc.assert(fc.property(fc.nat(999),fc.boolean(),(n,quoted)=>{
  const q=quoted?'"':"'"
  compare(source,{fontFamily:q+'Family '+n+q+', serif'})
  const text=event(n)
  assert.deepEqual(siren.render(text,{config:{}}),siren.render(text))
  compare(text,{config:{theme:'base'}})
}),{seed,numRuns:40})

const face={family:'Open Sans',weight:'400'}
globalThis.fonts={size:1,status:'loaded',check(){return true},*[Symbol.iterator](){yield face}}
let unit=10
const measured=[]
globalThis.OffscreenCanvas=class {
  getContext(){return {measureText(text){measured.push(this.font);return {width:text.length*unit}}}}
}
const wasm=readFileSync('dist/siren-web.wasm')
const instance=createSiren(wasm)
const options={fontFamily:'"Open Sans", Arial'}
const original=instance.render(source,options)
assert.ok(measured.some(font=>font.endsWith(options.fontFamily)))
face.family='Different'
unit=16
const changed=instance.render(source,options)
assert.notEqual(original.width,changed.width)
assert.deepEqual(changed,createSiren(wasm).render(source,options))
fc.assert(fc.property(fc.integer({min:1,max:6}),i=>{
  face.weight=String(+face.weight+1)
  unit=12+i
  assert.deepEqual(instance.render(source,options),createSiren(wasm).render(source,options))
}),{seed,numRuns:40})
console.log('Quoted families, mutable font descriptors and literal comments survive host options')
