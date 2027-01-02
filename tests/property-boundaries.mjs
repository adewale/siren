import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import * as p from 'pele';
import * as s from '@ade_oshineye/siren';
import {checkSvg,now} from './runner.mjs';
import {documents} from './edits.mjs';
import {readFixtures} from './differential.mjs';

const options={seed:138125,numRuns:120};
const atom=fc.constantFrom('e\u0301','प्र','宽','م','A','🤝🏿','🇨🇦','🏳️‍🌈','#124;','🌠','è');
const title=fc.array(atom,{minLength:1,maxLength:6}).map(items=>items.join(''));
fc.assert(fc.property(title,fc.integer({min:1,max:8}),fc.boolean(),(text,n,enabled)=>{
  const a=s.parse('pie showData\n"Original": 2'),b=p.parse('pie showData\n"Original": 2');
  a.sections.set(text,n);b.sections.set(text,n);
  a.showData=b.showData=enabled;
  const actual=s.render(a,{now});
  const expected=p.render(b,{now});
  const texts=r=>[...checkSvg(r.svg,r.type).getElementsByTagName('text')].map(e=>e.textContent);
  assert.deepEqual(texts(actual),texts(expected));
  assert.deepEqual(s.render(a,{now}),actual);
}),options);
fc.assert(fc.property(fc.constantFrom(undefined,{}, {flowchart:{useMaxWidth:true}}, {flowchart:{useMaxWidth:false}}),
  fc.constantFrom(undefined,true,false),fc.boolean(),fc.integer({min:8,max:24}), (config,responsive,front,size)=>{
    const source=(front?'---\nconfig:\n  flowchart:\n    useMaxWidth: false\n---\n':'')+'flowchart TB\nA-->B';
    const opt={now,fontSize:size,...(config!==undefined&&{config}),...(responsive!==undefined&&{responsive})};
    assert.deepEqual(s.render(source,opt),p.render(source,opt));
}),options);

// Previous configuration reconstruction lost content in nine documents.
// Include rejections so passing {} cannot make an invalid source valid.
const outcome=(text,extra)=>{
  try{return s.render(text,{now,...extra})}
  catch(e){
    assert.ok(e instanceof s.PeleError);
    return [e.code,e.type,e.mermaidType,e.line,e.column,e.snippet,e.message];
  }
};
const all=[documents(),...['trident','drawing','mermaid13','upstream'].map(readFixtures)].flat();
for(const {id,source} of all)assert.deepEqual(outcome(source,{config:{}}),outcome(source,{}),id);
console.log('Preserved Unicode labels, option precedence and',all.length,'neutral configurations');
