// Count transfers to Blood without modifying production code. All normal
// API comparisons also run on the actual, uninstrumented release.
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {documents} from './edits.mjs';
import {readFixtures} from './differential.mjs';
const Encoder=globalThis.TextEncoder;
let calls=0;
globalThis.TextEncoder=class extends Encoder{
  encodeInto(text,buffer){calls++;return super.encodeInto(text,buffer)}
};
const fonts=globalThis.fonts=Object.assign(new EventTarget(),{size:0,status:'loaded',check(){return true}});
let unit=10;
globalThis.OffscreenCanvas=class {
  getContext(){return {measureText(text){return {width:text.length*unit}}}}
};
const api=await import('../dist/index.js?repeat');
const linked='flowchart TB\n A[Start] --> B[End]\n click B "https://example.org"';
const original=api.render(linked);
const count=calls;
assert.ok(count>0 && original.links.length>0);
original.links[0].href='changed';
original.svg='';
const second=api.render(linked);
assert.equal(calls,count);
assert.notEqual(second.svg,'');
assert.notEqual(second.links[0].href,'changed');
const fresh=(src,...args)=>{
  const before=calls;
  const result=api.render(src,...args);
  assert.ok(calls>before,'Expected a new render');
  return result;
};
assert.deepEqual(fresh(linked,{}),second);
fresh(linked);
fresh(api.parse(linked));
for(let i=0;i<2;i++)fresh('gantt\nA: 2d');
const large='graph TD\n'+Array.from({length:340},(_,i)=>'N'+i).join('-->');
assert.ok(fresh(large).svg.length>65536);
fresh(large);
const src='flowchart TB\nA[abcdef]';
api.render(src);
api.forgetTextWidths();
unit++;
const updated=fresh(src);
assert.deepEqual(api.render(src),updated);
fonts.status='loading';
fresh(src);fresh(src);
fonts.status='loaded';
fonts.size=1;
let face={};
fonts[Symbol.iterator]=function*(){yield face};
const known=fresh(src);
face={};unit+=10;
assert.ok(fresh(src).width>known.width,'Preloaded face replacement');
fonts.check=()=>{throw Error('Font not available')};
api.forgetTextWidths();
const unknown=fresh(src);
unit++;
assert.ok(fresh(src).width>unknown.width);
fonts.size=0;fonts.check=()=>true;
const counter={calls:0};
const measurer={width(t){counter.calls++;return t.length*8}};
fresh(src,{measurer});
const measured=counter.calls;
fresh(src,{measurer});
assert.equal(counter.calls,2*measured);
assert.ok(measured>0);
fc.assert(fc.property(fc.array(fc.integer({min:0,max:6}),{minLength:5,maxLength:15}),events=>{
  let next=src;
  for(const e of events){
    if(e===0){unit++;api.forgetTextWidths()}
    if(e===1){unit++;fonts.dispatchEvent(new Event('loadingdone'))}
    if(e===2)next=next===src?linked:src;
    if(e===3)assert.throws(()=>api.render('info bad'),{code:'syntax'});
    if(e===4)assert.throws(()=>api.render(next,{outputLimit:1}),{code:'limit'});
    if(e===5)api.render(next,{measurer});
    const a=api.render(next);
    assert.deepEqual(api.render(next),a);
    assert.deepEqual(api.render(next,{}),a);
  }
}),{seed:424242,numRuns:40});
globalThis.TextEncoder=Encoder;
delete globalThis.OffscreenCanvas;delete globalThis.fonts;
const {render,PeleError}=await import('../dist/index.js?fixed');
function outcome(fn){
  try{return fn()}catch(e){
    if(!(e instanceof PeleError))throw e;
    const {code,line,column,message,snippet,type,mermaidType}=e;
    return {code,line,column,message,snippet,type,mermaidType};
  }
}
const now=Date.now;
Date.now=()=>Date.UTC(2026,0,15,12);
try{
  let checked=0;
  for(const group of [documents(),...['trident','drawing','mermaid13','upstream'].map(readFixtures)]){
    for(const {id,source} of group){
      const first=outcome(()=>render(source));
      assert.deepEqual(outcome(()=>render(source)),first,id+' repeat');
      assert.deepEqual(outcome(()=>render(source,{})),first,id+' redraw');
      checked++;
    }
  }
  console.log('Repeated and freshly drawn inputs agree on',checked,'cases');
}finally{Date.now=now}
