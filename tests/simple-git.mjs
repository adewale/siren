// The sufficient grammar is internal. Test both its acceptance implication
// and the public render call against the same call forced through the model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import * as fc from 'fast-check';
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import {checkout} from '../tools/checkout.mjs';

const {syntax,simplePublicSource,createRegistry}=runInNewContext([
  ...['dist/model-syntax.js','js/model-source.mjs','js/registry.mjs'].map(file=>readFileSync(file,'utf8')),
  '({syntax:modelSyntax,simplePublicSource,createRegistry})'
].join('\n'));
const git=syntax.all.find(p=>p.type==='gitGraph'),parse=git.parse;
let reads=0;
git.parse=function(...args){reads++;return parse.apply(this,args)};
const registry=createRegistry({render(){return {svg:'ok',links:[]}}},syntax);
const docs=JSON.parse(readFileSync(join(checkout,'tests/corpus/git-docs.json')));
const now=Date.UTC(2026,0,15,12);

function admits(source) {
  const {text,config}=syntax.preprocess(source);
  if(!simplePublicSource('gitGraph',text,config,syntax))return false;
  assert.equal(pele.parse(source).type,'gitGraph',source);
  return true;
}
function outcome(source,options) {
  try {return siren.render(source,options)}
  catch(error) {
    if(!(error instanceof siren.PeleError))throw error;
    const {code,message,type,mermaidType,line,column,snippet}=error;
    return {code,message,type,mermaidType,line,column,snippet};
  }
}
function compare(source) {
  const full=outcome(source,{now,limit:49999});
  assert.deepEqual(outcome(source,{now}),full,source);
  return full;
}

let accepted=0;
for(const source of docs) {
  const proved=admits(source),before=reads;
  if(proved)accepted++;
  registry.render(source,{now});
  assert.equal(reads-before,proved?0:1,source);
  registry.render(source,{now,limit:49999});
  assert.equal(reads-before,proved?1:2,source);
  assert.ok(compare(source).svg);
}
assert.ok(accepted>=33);
const prefix='gitGraph\ncommit\n';
const custom='---\nconfig:\n  gitGraph:\n    mainBranchName: trunk\n---\n'+prefix;
// GitHeadsBroken.cfg drops just the inherited-owner guard.
const inherited=prefix+'branch x\ncheckout main\ncommit\ncheckout x\nmerge main';
assert.throws(()=>pele.parse(inherited),{code:'semantic',message:/Cannot merge branch 'main' into itself/});
assert.equal(admits(inherited),false);
assert.equal(compare(inherited).code,'semantic');
for(const source of [
  prefix+'branch x\ncheckout main\nmerge x', // same head
  prefix+'merge main',prefix+'merge unknown',prefix+'branch main',prefix+'switch missing',
  'gitGraph\nbranch x\ncommit\nmerge main','gitGraph\nbranch x\ncheckout main\ncommit\ncheckout x\nmerge main',
  prefix+'commit id:"a"\nbranch x\ncommit\ncheckout main\nmerge x id:"a"',
  prefix+'commit id:"0-9e3779b"',prefix+'commit id:"x" id:"x"',prefix+'commit id:"x"\ncommit id:"x"',
  prefix+'commit id:"x"\ncherry-pick id:"x"',prefix+'commit tag:"a#amp;"',prefix+'commit id:"a%%b"',
  prefix+'commit tag:"a\\nb"',prefix+'branch b order: 01',custom+'checkout main',custom+'branch trunk',
  'GitGraph\ncommit','gitgraph\ncommit','GITGRAPH\ncommit',
  ...'gitGraph commit branch switch checkout merge HIGHLIGHT NORMAL REVERSE TB BT LR title 1'.split(' ')
    .map(name=>prefix+'branch '+name)
]){
  assert.equal(admits(source),false,source);
  compare(source);
}
for(const source of [
  custom+'branch main\ncommit\nswitch trunk\nmerge main',
  prefix+'branch gitgraph\nbranch GitGraph\nbranch GITGRAPH',
  prefix+'commit id:"first" id:"last" type:NORMAL type:REVERSE tag:"a" tag:"b"',
  prefix+'branch x\ncommit\ncheckout main\nmerge x id:"a" id:"b"',
  prefix+'branch branch1 order: 3\ncommit\ncheckout main\nmerge branch1',
]){
  assert.ok(admits(source));
  compare(source);
}
const broken='---\nconfig: [oops\n---\n'+prefix;
assert.throws(()=>admits(broken),/Front matter/);
assert.equal(compare(broken).code,'syntax');

// Generate walks with branch cuts, shared heads, revisits, merges and
// local damage to keywords or argument boundaries. Any false negative
// takes the complete provider path, any false positive fails this test.
const name=fc.constantFrom('main','dev','topic','release','checkout1','branch2','titleX','trunk');
const step=fc.oneof(fc.constantFrom('commit','commit id:"a"','commit type:REVERSE','commit tag:"x"'),
  fc.tuple(fc.constantFrom('merge','branch','checkout','switch'),name).map(a=>a.join(' ')));
const fragment=fc.constantFrom('',' ',':','"','\\','\n','%%','#','-','branch ','id:', 'tag:', 'order:','1');
let valid=0;
await fc.assert(fc.property(fc.array(step,{maxLength:10}),fc.nat(),fc.nat(4),fragment,(steps,n,remove,insert)=>{
  const base=prefix+'branch feature\ncommit id:"c'+n+'"\nswitch main\nmerge feature\n'+steps.join('\n');
  if(admits(base) && valid++<30)compare(base);
  const at=n%(base.length+1);
  admits(base.slice(0,at)+insert+base.slice(at+remove));
}),{seed:463099,numRuns:1200});
assert.ok(valid>=100);
console.log('Git graph proof accepted',accepted,'upstream diagrams and',valid,'generated branch walks.');
