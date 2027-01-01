// Independent extraction check, run with Node 24 after a full comparison.
// Only inspect static calls. Do not run test files or save Siren outcomes.
import {readdirSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {hash} from '../tests/contract.mjs';
import {checkout,verifyCheckout,lock} from './checkout.mjs';

verifyCheckout();
const base=resolve(checkout);
const {default:ts}=await import(pathToFileURL(resolve(process.env.TS_PATH)));
assert.equal(ts.version,'5.9.3');
const {loadCorpus}=await import(pathToFileURL(join(base,'tests/support/corpus.ts')));
const read=filename=>JSON.parse(readFileSync(filename));
const prior=read('dist/compatibility.json');
assert.ok(['matched','incompatible'].includes(prior.status));
assert.equal(prior.reference,lock.commit);
const pinned=new Set();
for(const group of ['documentation','trident','drawing','mermaid13','mutations','options']){
  const {rows}=read(join(prior.directory,group+'.json'));
  assert.equal(rows.length,prior.suites[group].total);
  for(const row of rows) pinned.add(row.sourceHash);
}
const literals=new Set(),loaded=new Set(),patterns=new Map();
const directory=join(base,'tests/render');
const scan=readdirSync(directory).filter(f=>f.endsWith('.test.ts')).sort();
const files=scan.filter(f=>!/(security|inert)/.test(f));
for (const file of scan) {
  const code=readFileSync(join(directory,file),'utf8');
  const tree=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true);
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)){
      const [arg,rx]=node.arguments;
      const method=node.expression.text;
      if(files.includes(file) && method==='render' && arg && ts.isStringLiteralLike(arg)) {
        literals.add(arg.text);
      }
      if(method==='loadCorpus' && ts.isStringLiteralLike(arg) && rx?.kind===ts.SyntaxKind.RegularExpressionLiteral) {
        const literal=rx.getText(tree),slash=literal.lastIndexOf('/');
        patterns.set(arg.text+':'+literal,[arg.text,new RegExp(literal.slice(1,slash),literal.slice(slash+1))]);
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(tree);
}
// tests/support/railroad-oracle.ts supplies its selector through a named constant.
const rr=/railroad-(?:ebnf-|abnf-|peg-)?beta/;
assert.ok(readFileSync(join(base,'tests/support/railroad-oracle.ts'),'utf8').includes(String(rr)));
patterns.set('railroad:'+String(rr),['railroad',rr]);
const cwd=process.cwd();
process.chdir(base);
try {
  for(const [family,pattern] of patterns.values()){
    const sample=loadCorpus(family,pattern);
    for(const source of sample) loaded.add(source);
  }
} finally {process.chdir(cwd)}
console.log({fileCount:files.length,patterns:patterns.size,families:new Set([...patterns.values()].map(v=>v[0])).size});

const sources=[...new Set([...loaded,...literals])].filter(source=>!pinned.has(hash(source)));
const examples=sources.map(source=>({id:'combined-'+hash(source).slice(0,12),source}));
assert.equal(examples.length,2125);
const pin=read('tests/corpora/lock.json').upstream;
assert.equal(pin.commit,lock.commit);
const lines=examples.map(r=>JSON.stringify(r)).join('\n')+'\n';
assert.equal(hash(lines),pin.sha256,'Upstream extraction changed');
assert.equal(hash(readFileSync('tests/corpora/upstream.jsonl')),pin.sha256);
console.log('Upstream inputs reproduced',examples.length,hash(lines));
