// Run after regenerating dist/mermaid-examples.json with tools/trident.mjs.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash = input => createHash('sha256').update(input).digest('hex');
import assert from 'node:assert/strict';
const root=process.argv[2];
assert.ok(root,'Pass a clean Mermaid 13 checkout');
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
const ref=git('rev-parse','HEAD');
assert.equal(ref,'4a8460282dc6802e8c818d04d4be116b79d7d48a');
assert.equal(git('status','--porcelain','--untracked-files=all','--','e2e/diagrams'),'');
const lock=JSON.parse(readFileSync('tests/corpora/lock.json'));
function freeze(name,commit,examples,total) {
  assert.equal(examples.length,total);
  assert.equal(new Set(examples.map(e=>e.id)).size,total);
  const lines=examples.map(e=>JSON.stringify(e)).join('\n')+'\n';
  lock[name]={commit,total,unique:new Set(examples.map(e=>e.source)).size,sha256:hash(lines)};
  writeFileSync('tests/corpora/'+name+'.jsonl',lines);
}
freeze('trident','370c4af57f43cb0bda05f4a9fe2d99c912ba16dd',JSON.parse(readFileSync('dist/mermaid-examples.json')),1342);
freeze('drawing','a75ffc7679f6c71bbdb69730ec926e495836d421',JSON.parse(readFileSync('dist/drawing-examples.json')),127);
const dir=join(root,'e2e/diagrams');
const examples=readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.mmd')).sort()
  .map(id=>({id,source:readFileSync(join(dir,id),'utf8')}));
freeze('mermaid13',ref,examples,3799);
writeFileSync('tests/corpora/lock.json',JSON.stringify(lock,null,2)+'\n');
