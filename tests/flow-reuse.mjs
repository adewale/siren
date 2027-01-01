// Compare the public API with a binding that always sends Mermaid source.
// Count only graph transfers. An edited render still sends an update, and
// every parsed-model render must reach Blood even when the graph is retained.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';

const code=readFileSync('dist/index.js','utf8')+'\nflowFields=()=>undefined;';
const control=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const Encoder=globalThis.TextEncoder;
const packets=[];
globalThis.TextEncoder=class extends Encoder {
  encodeInto(text,buffer){
    const result=super.encodeInto(text,buffer);
    if(text.startsWith('flow/2\0'))packets.push({units:text.length,bytes:result.written});
    return result;
  }
};

const fresh=name=>import('../dist/index.js?flow-reuse-'+name);
function draw(api,input,expected,transfers,options={padding:11}){
  const before=packets.length;
  const actual=api.render(input,options);
  assert.equal(packets.length-before,transfers,'unexpected graph transfers for '+expected.slice(0,60));
  // Compare type, dimensions, links, fit and accessibility along with SVG.
  assert.deepEqual(actual,control.render(expected,{...options,limit:49999}));
  return actual;
}

try {
  const api=await fresh('options');
  const source=(caption='Start',edge='go',direction='LR',title='Route')=>
    'flowchart '+direction+'\naccTitle: '+title+'\nA['+caption+'] -->|'+edge+'| B[Finish]';
  const original=source();
  // Nondefault padding bypasses preview reuse. A first source visit is
  // one-shot. A second prepares a graph and subsequent redraws reuse it.
  const initial=draw(api,original,original,1);
  draw(api,original,original,1);
  draw(api,original,original,0);
  const model=api.parse(original);
  const other=api.parse(source('Start','go','LR','Other'));
  draw(api,model,original,0);
  draw(api,other,source('Start','go','LR','Other'),0,{idPrefix:'metadata-'});
  fc.assert(fc.property(fc.constantFrom('Start','Review','東京','After'),
    fc.constantFrom('go','retry','ok'),fc.constantFrom('LR','BT','RL'),
    fc.integer({min:9,max:26}),fc.integer({min:1,max:28}),
    (caption,edge,direction,fontSize,padding)=>{
      model.nodes.get('A').text=caption;
      model.edges[0].text=edge;
      model.direction=direction;
      draw(api,model,source(caption,edge,direction),0,
        {fontSize,padding,maxWidth:175,autoDirection:false,responsive:false,idPrefix:'test-'});
      draw(api,other,source('Start','go','LR','Other'),0);
    }),{seed:42519,numRuns:36});
  model.nodes.get('A').text='Start';
  model.edges[0].text='go';
  model.direction='LR';
  assert.deepEqual(draw(api,model,original,0),initial);
  assert.throws(()=>api.render(model,{outputLimit:1}),{code:'limit'});
  assert.deepEqual(draw(api,model,original,0),initial);

  // A nested draw of the same graph cannot borrow the active handle.
  // It sends one packet to a fresh instance, leaving the outer one valid.
  let nested;
  const measured=api.render(model,{measurer:{width(text){
    nested??=draw(api,model,original,1);
    return text.length*14;
  }}});
  assert.deepEqual(nested,initial);
  assert.deepEqual(measured,control.render(original,{measurer:{width:text=>text.length*14}}));
  assert.deepEqual(draw(api,model,original,0),initial);

  // A first draw may itself be edited. Neither projection nor an update
  // may replace the original graph stored for another model of that source.
  const saved=source('Before','begin','TB');
  const edited=api.parse(saved);
  edited.direction='BT';
  edited.nodes.get('A').text='After';
  edited.edges[0].text='retry';
  draw(api,edited,source('After','retry','BT'),1);
  draw(api,api.parse(saved),saved,0);
  for(const Failure of [Error,WebAssembly.RuntimeError]){
    const failure=new Failure('interrupted measurement');
    const prior=packets.length;
    assert.throws(()=>api.render(model,{measurer:{width(){throw failure}}}),error=>error===failure);
    assert.equal(packets.length,prior);
    // The entire instance is discarded, including other graph handles.
    draw(api,model,original,1);
    draw(api,edited,source('After','retry','BT'),1);
    assert.deepEqual(draw(api,model,original,0),initial);
  }

  const count=await fresh('count');
  const entries=Array.from({length:129},(_,index)=>{
    const text='flowchart LR\nN'+String(index).padStart(3,'0')+' --> Z';
    return {text,model:count.parse(text)};
  });
  const visit=(i,n)=>draw(count,entries[i].model,entries[i].text,n);
  const before=packets.length;
  for(let i=0;i<128;i++)visit(i,1);
  assert.ok(packets.slice(before).reduce((total,p)=>total+p.units,0)<24576);
  visit(127,0);
  visit(128,1);
  visit(1,0);
  visit(0,1);
  visit(0,0);

  const length=await fresh('length');
  // In this length range a single labelled vertex has 19 framing units
  // including the final edit separator. Assert the exact packet sizes.
  function large(letter,units){
    const text='flowchart LR\nA["'+letter.repeat(units-19)+'"]';
    const model=length.parse(text);
    return transfers=>{
      draw(length,model,text,transfers);
      if(transfers)assert.equal(packets.at(-1).units,units);
    };
  }
  const left=large('a',12288),right=large('b',12288);
  left(1); right(1); left(0); right(0); // exactly full
  const more=large('c',12289);
  more(1); right(1); left(1); // more displaces both halves
  const full=large('d',24576),over=large('e',24577);
  full(1); full(0);
  over(1); over(1);
  full(0); // oversize one-shot input does not displace a held graph
  // The UTF-8 bound excludes the trailing separator. The exact fit
  // must still work even when the JS string is much shorter.
  const exactBytes=large('水',8205);
  exactBytes(1);
  assert.equal(packets.at(-1).bytes-1,24576);
  exactBytes(0);
  const wide=large('水',8519);
  wide(1); wide(1);
  assert.ok(packets.at(-1).bytes-1>24576);
  exactBytes(0);
  console.log('Flow graph reuse, edits, measurement recovery and both eviction bounds passed.');
} finally { globalThis.TextEncoder=Encoder }
