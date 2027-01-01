// The source-only shortcut must be a subset of the upstream language.
// Load the same internal helpers as embed.mjs without exporting test hooks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';
import * as reference from 'pele';
import * as candidate from '@adewale/siren';

const code = ['model-source', 'registry'].map(name =>
  readFileSync(new URL('../js/'+name+'.mjs',import.meta.url),'utf8')
).join('\n')+'\nexport {simplePublicSource,createRegistry};';
const {simplePublicSource,createRegistry} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const examples = (id,label,n) => [
  ['flowchart','flowchart LR\n'+id+'['+label+'] -->|'+label+'| B'+n+'{OK}\nB'+n+' --> C'+n+'(Done)'],
  ['sequence','sequenceDiagram\n'+id+'->>Server'+n+': '+label+'\nServer'+n+'-->>'+id+': OK'],
  ['pie','pie showData title Chart '+n+'\n"'+label+'": '+n+'.5\n"'+label+'": 2']
];
const counts = {flowchart:0,sequence:0,pie:0};
fc.assert(fc.property(
  fc.stringMatching(/^[a-zA-Z][a-zA-Z0-9_]{0,9}$/),
  fc.stringMatching(/^[a-zA-Z0-9][a-zA-Z0-9_ .,?!+-]{0,14}$/),
  fc.integer({min:0,max:100000}),
  (id,label,n) => {
    for(const [type,text] of examples(id,label,n)) {
      if(!simplePublicSource(type,text))continue;
      const model=reference.parse(text);
      assert.equal(model.type,type);
      // Rendering a fresh model always takes the full grammar path.
      if(counts[type]++<30) {
        const first=candidate.render(text,{now:1768478400000});
        assert.deepEqual(first,candidate.render(candidate.parse(text)));
        assert.deepEqual(first,candidate.render(text));
      }
    }
  }
),{numRuns:1000,seed:173});
for(const n of Object.values(counts))assert(n>750);

// Inputs outside the proof grammar must use ordinary provider diagnostics.
for(const [type,header,lines] of [
  ['flowchart','flowchart TD',['A-->B\nL_A_B_0-->C','A:::red','A-->END','subgraph X','A[direction RL]','A-->','a[unclosed']],
  ['sequence','sequenceDiagram',['a->>-b: Pop','a->>pAr: Ping','a->>Actor: Ping','loop','a->>b']],
  ['pie','pie',['"A": -1','"A": 1e5','"A": 02','"open: 3']]
]) {
  for(const line of lines) {
    const text=header+'\n'+line;
    assert(!simplePublicSource(type,text));
    let expected;
    try { reference.parse(text); } catch(e) { expected=e; }
    if(expected)assert.throws(()=>candidate.render(text),e=>{
      for(const key of ['code','message','line','column','snippet'])assert.equal(e[key],expected[key]);
      return true;
    });
  }
}
const limited='flowchart LR\nN1-->N2-->N3';
for(const options of [{limit:5},{maxEdges:1}])assert.throws(()=>candidate.render(limited,options),{code:'limit'});

// Count provider calls on fresh text. Re-registration must invalidate a
// previously successful check even if the new provider uses a built-in name.
let calls=0;
const provider={type:'flowchart',parse(){calls++; return {nodes:new Map(),edges:[]}}};
const api=createRegistry({render(){}},{
  all:[provider], preprocess:text=>({text,config:{}}), detectDiagram:()=>({type:'flowchart'}),
  encodeEntities:t=>t, locatingIn:(_,run)=>run()
});
api.render(limited);
api.render(limited+'4',{now:1});
assert.equal(calls,0);
for(const [i,options] of [{maxEdges:10},{limit:100},{responsive:false},{config:{}}].entries()){
  api.render(limited+'5'+i,options);
  assert.equal(calls,i+1);
}
api.render(limited,{fontSize:20});
assert.equal(calls,5);
api.parse(limited);
assert.equal(calls,6);
api.register({...provider,render:()=>({svg:'plugin',links:[]})});
assert.equal(api.render(limited).svg,'plugin');
assert.equal(calls,7);
console.log('Source-only grammar checked against Pele',counts);
