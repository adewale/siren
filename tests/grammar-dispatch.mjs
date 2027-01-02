// Keep an unindexed copy of the authoritative detector in another realm.
// Comparing just detectType() loses the distinction between several aliases.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {transformSync} from 'esbuild';
import * as fc from 'fast-check';
import * as api from '@ade_oshineye/siren';
import {checkout} from '../tools/checkout.mjs';

const input=readFileSync(join(checkout,'src/detect.ts'),'utf8');
const {code}=transformSync(input,{loader:'ts',format:'cjs'});
const reference=runInNewContext(code+'\nmodule.exports.detectDiagram',{module:{}});
const candidate=runInNewContext(readFileSync('dist/model-syntax.js','utf8')+'\nmodelSyntax.detectDiagram');
const headers=`
flowchart-elk mindmap architecture agentflow-beta C4Context C4Container C4Component
C4Dynamic C4Deployment kanban classDiagram erDiagram gantt info pie requirement
requirementDiagram sequenceDiagram swimlane-beta graph flowchart timeline gitGraph
stateDiagram journey quadrantChart sankey packet xychart block eventmodeling
treeView-beta radar-beta ishikawa treemap railroad-beta railroad-ebnf-beta
railroad-abnf-beta railroad-peg-beta venn-beta wardley-beta cynefin-beta usecase-beta
`.trim().split(/\s+/);

function check(text){
  assert.equal(JSON.stringify(candidate(text)),JSON.stringify(reference(text)),String(text));
}
const seen=new Set();
for(const header of headers){
  seen.add(reference(header).mermaidType);
  for(const variant of [header,header.toUpperCase(),header.toLowerCase()]){
    for(const prefix of ['',' ','\n','\u00a0','\ufeff'])check(prefix+variant);
  }
}
assert.equal(seen.size,37);
for(const value of [null,undefined,{},['pie'],'','PİE'])check(value);
await fc.assert(fc.property(fc.constantFrom(...headers),fc.nat(),fc.string(),fc.boolean(),
  (header,cut,suffix,upper)=>{
    const text=header.slice(0,cut%(header.length+1));
    check((upper?text.toUpperCase():text)+suffix);
    check(header+suffix);
  }),{seed:31250,numRuns:4000});

// Repeated provider lookup must still produce independent, editable models.
// A rejected edit must not poison an earlier or a later parse of the source.
await fc.assert(fc.property(fc.nat(),fc.boolean(),(n,edge)=>{
  const source='flowchart TD\nA[One] -->|two| B\nC --> A';
  const a=api.parse(source),b=api.parse(source);
  const label='After'+n;
  (edge?a.edges[0]:a.nodes.get('A')).text=label;
  assert.ok(api.render(a).svg.includes(label));
  a.nodes.get('A').id='forbidden';
  assert.throws(()=>api.render(a),{code:'semantic',message:/Unsupported flowchart model edit/});
  assert.equal(api.render(b).svg,api.render(api.parse(source)).svg);
}),{seed:4242,numRuns:40});
console.log('Detector dispatch matches all 37 upstream aliases and 4,000 header mutations. Model isolation passed.');
