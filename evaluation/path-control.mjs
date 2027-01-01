// Compare the public output with the original compound solver, including
// its floating-point rounding, on more paths than the pinned docs contain.
import * as fc from 'fast-check';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';

const old=readFileSync(process.argv[2]),current=readFileSync('dist/index.js');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const before=read('docs/data/performance/compact/replay.json');
assert.equal(hash(old),before.moduleHash);
assert.notEqual(hash(current),before.moduleHash);
const load=bytes=>import('data:text/javascript;base64,'+bytes.toString('base64'));
const [reference,candidate]=await Promise.all([load(old),load(current)]);
const shape=fc.constantFrom('[text]', '(text)', '{text}', '((text))', '([text])', '[[text]]', '[/text/]', '{{text}}');
const word=fc.constantFrom('hello','end here','Å字', 'wait...', 'W', 'i', '😀','long repeated label', '42');
const node=fc.tuple(shape,word).map(([outline,label])=>outline.replace('text',label));
const diagram=fc.record({
  orientation:fc.constantFrom('TB','BT','RL','LR'),
  labels:fc.array(node,{minLength:1,maxLength:18}),
  connector:fc.constantFrom(' --> ',' --- ',' ==> ',' -.-> ',' <--> '),
  gap:fc.integer({min:1,max:140}),font:fc.integer({min:10,max:30}),
  fit:fc.boolean(),custom:fc.boolean()
});
const outputs=[],seed=1090149,numRuns=2000;
fc.assert(fc.property(diagram,({orientation,labels,connector,gap,font,fit,custom})=>{
  const source='flowchart '+orientation+'\n'+labels.map((n,i)=>'N'+i+n).join(connector);
  const options={now:1768478400000,limit:50001,fontSize:font,config:{flowchart:{rankSpacing:gap}}};
  if(custom)options.measurer={width:(text,size)=>text.length*size/2.7};
  if(fit)options.maxWidth=480;
  const prior=reference.render(source,options);
  const after=candidate.render(source,options);
  assert.deepEqual(after,prior,source);
  outputs.push(hash(after.svg));
}),{seed,numRuns,endOnFailure:true});
console.log(JSON.stringify({driver:hash(readFileSync(import.meta.filename)),reference:hash(old),
  candidate:hash(current),seed,numRuns,digest:hash(JSON.stringify(outputs))},null,2));
