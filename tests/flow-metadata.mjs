// The provider still tokenizes every diagram. Only the YAML reader for an
// exact two-key flow map can be avoided. Observe it in a private JS realm.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as fc from 'fast-check';
import * as reference from 'pele';
import * as candidate from '@ade_oshineye/siren';

const countYaml=runInNewContext(readFileSync('dist/model-syntax.js','utf8')+String.raw`
(() => {
  const provider=modelSyntax.all.find(p=>p.type==='flowchart');
  // Pinned parseYaml starts by trimming the wrapped flow collection.
  const trim=String.prototype.trim;
  let calls;
  String.prototype.trim=function(){
    if(this.startsWith('{\n') && this.endsWith('\n}'))calls++;
    return trim.call(this);
  };
  return body=>{
    calls=0;
    provider.parse('flowchart LR\nA@{'+body+'}\n',{},undefined,0,{maxEdges:10});
    return calls;
  };
})()`);
assert.equal(countYaml(' shape: manual-file, label: "First, second" '),0);
for(const body of [
  'shape: rect, label: "A\\nB"', 'shape: rect, label: "x", label: "y"',
  'label: "x", shape: rect','shape: false, label: "x"','shape: null, label: "x"',
  'shape: rect,label:"x"'
])assert.equal(countYaml(body),1,body);

function observe(api,source) {
  try {
    const {nodes,edges,subgraphs}=api.parse(source);
    return {nodes:[...nodes],edges,subgraphs};
  } catch(error) {
    if(!(error instanceof api.PeleError))throw error;
    const {code,message,type,mermaidType,line,column,snippet}=error;
    return {code,message,type,mermaidType,line,column,snippet};
  }
}
function compare(source) {
  const expected=observe(reference,source);
  assert.deepEqual(observe(candidate,source),expected,source);
  return expected;
}
const blank=fc.constantFrom(' ','\t','  ',' \t ');
const label=fc.array(fc.constantFrom('x',' ',':',',','{','}','#','<br>','雪','🐝','\t','\u2028'),{maxLength:16})
  .map(xs=>xs.join(''));
const shape=fc.constantFrom('rect','rounded','manual-file','docs','paper-tape','stadium');
fc.assert(fc.property(shape,label,blank,blank,fc.nat(),(kind,text,a,b,n)=>{
  const body=a+'shape'+b+':'+a+kind+b+','+a+'label'+b+':'+b+'"'+text+'"'+a;
  const node='flowchart LR\nA[Initial]\nA@{'+body+'}';
  assert.ok(compare(node).nodes);
  // The same metadata can merge into an existing subgraph or target an
  // edge. Keep all previous entries and let the provider choose the target.
  compare('flowchart TD\nsubgraph G\nA-->B\nend\nG@{color: blue}\nG@{'+body+'}');
  compare('flowchart TD\nA e1@--> B\ne1@{'+body+'}');
  const at=n%body.length;
  compare('flowchart LR\nA@{'+body.slice(0,at)+body.slice(at+1)+'}');
}),{seed:84703,numRuns:200});

for(const body of [
  'shape: true, label: "x"', 'shape: bad-name, label: "x"', 'shape: NULL, label: "x"',
  'shape: rect, label: "\\q"', 'shape: rect, label: "x" trailing', 'shape: rect label: "x"',
  'shape: rect, label: "x", labelType: text', 'shape: rect, label: "x", shape: false',
  '\n  shape: rect\n  label: "x"\n', 'shape: rect, label: "unterminated'
])compare('flowchart TB\nA@{'+body+'}');
console.log('Flow metadata maps, target selection, fallback and diagnostics match Pele');
