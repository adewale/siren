// Compare the identical packaged binding with only graph transfer disabled.
// This isolates the second grammar from validation, options and host policy.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {documents} from './edits.mjs';
import {readFixtures} from './differential.mjs';

const code=readFileSync('dist/index.js','utf8')+'\nflowFields=()=>undefined;';
const control=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const Encoder=globalThis.TextEncoder;
let packets=0,graphBytes=0,sourceBytes=0;
globalThis.TextEncoder=class extends Encoder {
  encodeInto(s,out){
    const result=super.encodeInto(s,out);
    if(s.startsWith('flow/2\0')){
      packets++;
      graphBytes+=result.written;
    }else sourceBytes+=result.written;
    return result;
  }
};
const api=await import('../dist/index.js?flow-model');
const opts={now:Date.UTC(2026,0,15,12),limit:49999}; // No structural or preview shortcuts.
function outcome(renderer,source,parsed=false){
  try{return renderer.render(parsed?renderer.parse(source):source,opts)}
  catch(e){
    if(!(e instanceof renderer.PeleError))throw e;
    const {code,type,line,column,message,snippet,mermaidType}=e;
    return {code,type,line,column,message,snippet,mermaidType};
  }
}
try{
  for(const dir of ['BR','v','^','<','>']){
    const source='graph '+dir+'\nA((Before)) --> B';
    assert.deepEqual(outcome(api,source,true),outcome(control,source));
  }
  let total=0,projected=0;
  for(const suite of ['docs','drawing','trident','mermaid13','upstream']){
    let used=0,valid=0,graph=0,text=0;
    for(const {id,source} of suite==='docs'?documents():readFixtures(suite)){
      try{if(control.detectType(source)!=='flowchart')continue}
      catch(e){if(e instanceof control.PeleError)continue;throw e}
      const expected=outcome(control,source);
      const count=packets,previousGraph=graphBytes,previousText=sourceBytes;
      assert.deepEqual(outcome(api,source),expected,id+' source');
      if(!expected.svg)continue;
      valid++;
      graph+=graphBytes-previousGraph;
      text+=sourceBytes-previousText;
      if(packets>count)used++;
      assert.deepEqual(outcome(api,source,true),expected,id+' parsed');
    }
    total+=valid;
    projected+=used;
    console.log(suite,used,'direct graph transfers across',valid,'accepted flowcharts, bytes sent',{text,graph});
  }
  assert.ok(total>1300 && projected>=0.8*total);
  for(const body of ['A-->end','A:::click','A-->','A[unclosed','classDef x fill:blue,']){
    const source='flowchart LR\n'+body;
    const expected=outcome(control,source);
    assert.equal(expected.code,'syntax');
    assert.deepEqual(outcome(api,source),expected);
  }
  for(const body of ['A <-.- B','A o--> B','A x--> B','A --> B\nclick A "https://example.org"',
    'A e@--> B\ne@{ curve: ["\\x00"] }','A e@--> B\ne@{ curve: ["\\x01"] }',
    'subgraph S[\x60**ok**\x60]\nA\nend','A:::foo --> B\nclassDef foo stroke-dasharray:5\\,5']){
    const source='flowchart LR\n'+body;
    const expected=outcome(control,source);
    const count=packets;
    assert.ok(expected.svg,body);
    assert.deepEqual(outcome(api,source),expected);
    assert.deepEqual(outcome(api,source,true),expected);
    assert.equal(packets,count,body);
  }
  fc.assert(fc.property(fc.integer({min:0,max:3}),fc.constantFrom('LR','RL','BT','TB'),
    fc.constantFrom('X --> Y','A | B','🧜‍♀️','<br/>','*hi*',''),(i,dir,label)=>{
      const source='flowchart '+dir+'\nA & B --> C & D';
      const a=api.parse(source),b=control.parse(source);
      const initial=api.render(source);
      assert.deepEqual(api.render(a),initial);
      const count=packets;
      for(const m of [a,b]){
        m.edges[i].text=label;
        m.nodes.get('A').text='Updated';
        m.direction='BT';
      }
      assert.deepEqual(api.render(a),control.render(b));
      assert.equal(packets,count,'an edit must reuse the decoded graph');
      assert.deepEqual(api.render(source),initial);
      a.edges.reverse();
      assert.throws(()=>api.render(a),{code:'semantic',message:/Unsupported flowchart model edit/});
    }),{numRuns:64,seed:48534});
}finally{globalThis.TextEncoder=Encoder}
