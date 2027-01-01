// Exercise the actual generated grammar. Observe publication of the shared
// lexer's tables inside an isolated realm without adding a public test API.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {checkout,lock} from '../tools/checkout.mjs';

const tables=new Map();
const owners=new Set();
class Observer extends WeakMap {
  set(types,table){
    if(Array.isArray(types) && Array.isArray(table?.starting)){
      assert.ok(!tables.has(types),'Rebuilt a cached token table');
      tables.set(types,table);
    }
    return super.set(types,table);
  }
}
const bundle=readFileSync('dist/model-syntax.js','utf8');
assert.ok(bundle.startsWith('// Public model syntax from '+lock.commit+' '));
const syntax=runInNewContext(bundle+'\nmodelSyntax',{WeakMap:Observer});
const input=join(checkout,'tests/corpus');
const providers=new Map(syntax.all.map(p=>[p.type,p]));
for(const file of readdirSync(input).filter(f=>f.endsWith('-docs.json'))){
  for(const source of JSON.parse(readFileSync(join(input,file)))){
    const pre=syntax.preprocess(source);
    const provider=providers.get(syntax.detectDiagram(pre.text).type);
    const text=syntax.encodeEntities(provider.keepComments?pre.withComments:pre.text)+'\n';
    const previous=tables.size;
    provider.parse(text,pre.config,pre.title,pre.lineOffset,{maxEdges:5000});
    if(previous!==tables.size)owners.add(provider.type);
  }
}

assert.deepEqual([...owners].sort(),[
  'architecture','cynefin','eventmodeling','gitGraph','info','packet',
  'pie','radar','railroad','treeView','treemap','wardley',
],'Review shared lexer coverage when updating Pele');
assert.ok(tables.size>=15,'Documentation examples missed a shared lexer table');

// Exhaust every ASCII code in every exercised family. This deliberately
// uses the original filtering rule in Pele diagrams/common/tokens.ts.
let tokens=0;
for(const [types,{starting,every,longer}] of tables){
  const indices=Array.from(types,(_,k)=>k);
  tokens+=indices.length;
  assert.deepEqual(Array.from(every),indices,'Non-ASCII fallback order');
  assert.equal(starting.length,128);
  for(let c=0;c<128;c++){
    const ch=String.fromCharCode(c);
    const expected=indices.filter(k=>{
      const {pattern,first}=types[k];
      return typeof pattern==='string'?pattern[0]===ch:first===undefined||first.includes(ch);
    });
    assert.deepEqual(Array.from(starting[c]),expected,'Token priority at '+c);
  }
  for(const k of indices){
    const alternatives=types[k].longer;
    assert.deepEqual(longer[k]&&Array.from(longer[k]),alternatives&&Array.from(alternatives,t=>types.indexOf(t)));
  }
}
console.log(tables.size+' lexer tables, '+tokens+' token kinds');
