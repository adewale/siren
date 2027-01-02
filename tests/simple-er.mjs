// ER recognition only certifies the normalized input of an ordinary source
// draw. Keep the real pinned grammar in this realm as the independent oracle.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as fc from 'fast-check';
import * as api from '@ade_oshineye/siren';

const {syntax,simplePublicSource,createRegistry}=runInNewContext([
  ...['dist/model-syntax.js','js/model-source.mjs','js/registry.mjs'].map(file=>readFileSync(file,'utf8')),
  '({syntax:modelSyntax,simplePublicSource,createRegistry})'
].join('\n'));
const er=syntax.all.find(d=>d.type==='er');
const parse=er.parse;
let calls=0;
er.parse=function(...args){calls++; return parse.apply(this,args)};
const registry=createRegistry({render(){return {svg:'ok',links:[]}}},syntax);
const now=1768478400000;

function certify(source){
  const pre=syntax.preprocess(source);
  if(!simplePublicSource('er',pre.text,pre.config,syntax))return false;
  assert.equal(syntax.detectDiagram(pre.text)?.type,'er');
  const input=syntax.encodeEntities(pre.text);
  assert.equal(input,pre.text);
  assert.equal(parse.call(er,input+'\n',pre.config,pre.title,pre.lineOffset,{maxEdges:5000}).type,'er');
  return true;
}

function draw(source,limit){
  try { return api.render(source,limit?{now,limit}:{now}) }
  catch(e){
    assert.ok(e.code,e);
    return {code:e.code,message:e.message,line:e.line,column:e.column,snippet:e.snippet};
  }
}

function valid(source){
  assert.ok(certify(source),source);
  const before=calls;
  registry.render(source,{now});
  assert.equal(calls,before,'shortcut missed');
  registry.render(source,{now,limit:49999});
  assert.equal(calls,before+1,'structural proof leaked to a custom limit');
  const fast=draw(source);
  assert.ok(fast.svg,source);
  assert.deepEqual(fast,draw(source,49999));
}

const samples=[];
for(const a of ['||','|o','}o','}|'])for(const b of ['||','o|','o{','|{'])for(const edge of ['--','..']){
  const source='erDiagram\n direction LR\n A '+a+edge+b+' B-C : "owns this"\n A {\n int id PK, FK\n string? text\n }\n B-C {}\n';
  valid(source);
  samples.push(source);
}
valid('---\nconfig:\n  er:\n    useMaxWidth: false\n---\nerDiagram\n%% ignore\nA\nA {\n string[] names UK "display name"\n}\nA ||--o{ A : owns');
for(const line of [
  'o{}','O{\nint x\n}','ONE','Style-name','subgraph','end','erDiagram','U-name','classDef',
  'A ||--o{ Many : owns','A ||--o{ B : To','O||--|| B : labelled',
  'A ||--o{ B : "direction LR"','A ||--o{ direction\nTB : x',
  'A {\n PK id\n}','A {\n int fk\n}','A {\n int id PK,\n}','A {\n int id',
  'A {\n int id "open\n}', 'A {\n int x\n}\n}', 'A ||--|| B : "#35;"'
]){
  const source='erDiagram\n'+line;
  assert.equal(certify(source),false,source);
  assert.deepEqual(draw(source),draw(source,49999));
}

// Mutate statement boundaries, reserved words, cardinalities, attributes
// and comments. Every accepted mutation must also parse through Pele.
let proved=0;
fc.assert(fc.property(fc.constantFrom(...samples),fc.nat(),fc.integer({min:0,max:5}),
  fc.oneof(fc.constantFrom('','\n','{','}',':','|','o','-','"','one','end','style','accDescr','direction','PK','FK','?','%%'),
    fc.stringMatching(/^[ -~]{1,5}$/)),(sample,n,drop,replacement)=>{
    const i=10+n%(sample.length-9);
    const source=sample.slice(0,i)+replacement+sample.slice(i+drop);
    if(certify(source))proved++;
  }),{seed:39118,numRuns:1600});
assert.ok(proved>100);
console.log('ER source subset, 32 cardinality pairs and connector combinations, '+proved+' certified mutations');
