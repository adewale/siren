// A caller can run out of stack inside the first parse of a family. Stop
// every lazy module once, before or after its body, then parse again. The
// helper esbuild generates would rethrow the first failure for ever.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {inspect} from 'node:util';
import {Script,createContext} from 'node:vm';
import * as siren from '@ade_oshineye/siren';
import {checkout} from '../tools/checkout.mjs';

const bundle=readFileSync('dist/model-syntax.js','utf8');
const call=/let ([\w$]+)=([\w$]+);\2=0;try\{([\w$]+)=\1\(\)\}/g;
assert.equal(bundle.match(call)?.length,1,'Missing retryable initializer');
const script=new Script(bundle.replace(call,'let $1=$2;$2=0;try{$3=interrupt($1)}')+'\nmodelSyntax');

// Each realm starts with no grammar initialized. Modules that run while
// the bundle loads are outside the counted parse.
function realm(stop,late) {
  let calls=0,loaded=false;
  const syntax=script.runInContext(createContext({interrupt(init){
    if(!loaded)return init();
    const turn=calls++;
    if(turn===stop && !late)throw new RangeError('Stopped');
    const value=init();
    if(turn===stop)throw new RangeError('Stopped');
    return value;
  }}));
  loaded=true;
  return {syntax,count:()=>calls};
}
function parse(syntax,type,source) {
  const provider=syntax.all.find(p=>p.type===type);
  const pre=syntax.preprocess(source);
  const text=syntax.encodeEntities(provider.keepComments?pre.withComments:pre.text)+'\n';
  return inspect(provider.parse(text,pre.config,pre.title,pre.lineOffset,{maxEdges:5000}),{depth:Infinity,maxArrayLength:null});
}
let stops=0;
const corpus=join(checkout,'tests/corpus'),examples=new Map();
const {syntax:detector}=realm();
for(const file of readdirSync(corpus).filter(f=>f.endsWith('-docs.json'))) {
  const [source]=JSON.parse(readFileSync(join(corpus,file)));
  examples.set(detector.detectDiagram(detector.preprocess(source).text).type,source);
}
const types=Array.from(detector.all,p=>p.type);
for(const type of types) {
  const source=examples.get(type);
  assert.ok(source,'No example of '+type);
  const clean=realm();
  const expected=parse(clean.syntax,type,source);
  const total=clean.count();
  assert.ok(total>0,type+' has no lazy grammar');
  for(let stop=0;stop<total;stop++)for(const late of [false,true]) {
    const {syntax}=realm(stop,late);
    assert.throws(()=>parse(syntax,type,source),{message:'Stopped'});
    assert.equal(parse(syntax,type,source),expected,type+' after stopping at '+stop);
    stops++;
  }
}

// Exhaust the real stack through the public API at successive depths. All
// shallow parses must succeed whatever happened to the deep ones.
const families={journey:'journey\nTask: 3: Ann',gantt:'gantt\ndateFormat YYYY-MM-DD\nA :a, 2026-01-01, 3d',
  class:'classDiagram\nA <|-- B',er:'erDiagram\nA ||--o{ B : has'};
const copy=readFileSync('dist/index.js');
let interrupted=0;
for(const [type,source] of Object.entries(families)) {
  // Each copy of the module has its own model classes.
  const expected=structuredClone(siren.parse(source));
  const url='data:text/javascript;base64,'+copy.toString('base64')+'#'+type;
  const fresh=await import(url);
  // Unwind one frame at a time, so the first attempt with enough stack to
  // start initialization is also the first one that can be interrupted.
  let done=false;
  // V8 also reports exhaustion while compiling a regexp as a SyntaxError.
  const exhausted=error=>error instanceof RangeError || /Stack overflow$/i.test(error.message);
  function deep() {
    try { deep() } catch(error) { if(!exhausted(error))throw error }
    if(done)return;
    try { fresh.parse(source); done=true }
    catch(error) {
      if(!exhausted(error) && error.code!=='limit')throw error;
      interrupted++;
    }
  }
  deep();
  assert.ok(done,type+' never recovered while unwinding');
  assert.deepEqual(structuredClone(fresh.parse(source)),expected,type);
}
assert.ok(interrupted>0);
console.log('Recovered',types.length,'grammars from',stops,'interrupted initializers and',interrupted,'stack overflows');
