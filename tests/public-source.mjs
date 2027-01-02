// The source-only shortcut must be a subset of the upstream language.
// Load the same internal helpers as embed.mjs without exporting test hooks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';
import * as reference from 'pele';
import * as candidate from '@ade_oshineye/siren';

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
  ['sequence','sequenceDiagram',['a->>-b: Pop','a->>pAr: Ping','a->>Actor: Ping','loop','a->>b',
    '   ','autonumber  \nA->B: Hello','participant Dan@{"type":"entity"} \nDan->B: Body',
    'participant actor','A-XB: hello','A--xend: bye','Note over par,B: hello']],
  ['journey','journey',['TITLE: 2','Section: 3','Task','Task: 2; end','Task: 3\njourney: 3']],
  ['timeline','timeline',[': Event','section Next\n: Event','TITLE: Event','Section: Event',
    'section X\nTimeline: 1','2025:missing space','2025: One :']],
  ['packet','packet-beta',['+0: "Zero"','0-1: "A"\n2-1: "B"','1: "Hole"',
    '+2: "A"\n1: "Overlap"','+8192: "A"\n+1: "Overflow"','00: "Bad"']],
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

// Observe provider entry on the actual generated grammar. Successful static
// checks may outlive one draw. A failed output or a validation error cannot
// publish a result, and the caller still gets a fresh model from parse().
const observed=readFileSync('dist/index.js','utf8')+`
export {plainFlowSource,modelSyntax};
export let reads=0;
for(const provider of modelSyntax.all){
  const parse=provider.parse;
  provider.parse=function(...args){reads++;return parse.apply(this,args)};
}`;
const subject=await import('data:text/javascript;base64,'+Buffer.from(observed).toString('base64'));
// Exercise the identity shortcut directly against the pinned functions.
// The public provider is still called for arbitrary statements and errors.
for(const text of ['flowchart-elk LR\nA','flowchart\r\nA','graph LR\nA["<b>"]',
    'graph\n%% comment','flowchart\nA[#35;]','---\ntitle: a\n---\ngraph LR']){
  assert.equal(subject.plainFlowSource(text),false);
}
fc.assert(fc.property(fc.constantFrom('graph','flowchart'),fc.constantFrom(' ','\n','\t','\u2028'),
    fc.string({unit:'grapheme',maxLength:128}),(keyword,separator,body)=>{
      const source=keyword+separator+body.replace(/[\r<%#]/g,' ');
      assert.ok(subject.plainFlowSource(source));
      const syntax=subject.modelSyntax;
      const pre=syntax.preprocess(source);
      assert.deepEqual(pre,{text:source,withComments:source,config:{},title:undefined,lineOffset:0});
      assert.equal(syntax.encodeEntities(pre.text),source);
      assert.deepEqual(syntax.detectDiagram(source),{type:'flowchart',mermaidType:'flowchart-v2'});
    }),{numRuns:384,seed:93275});
const fixed={now:1768478400000};
// Exercise fresh source and full grammar on the identical input, including
// front matter and comments already removed by the public preprocessor.
function structural(type,text){
  assert.ok(simplePublicSource(type,subject.modelSyntax.preprocess(text).text),text);
  assert.equal(reference.parse(text).type,type);
  const reads=subject.reads;
  const rendered=subject.render(text,fixed);
  assert.equal(subject.reads,reads,text);
  assert.deepEqual(rendered,subject.render(subject.parse(text),fixed));
  assert.equal(subject.reads,reads+1);
}
structural('sequence','sequenceDiagram\nautonumber');
structural('timeline','timeline\n2000: New\nsection Next\n: More');
structural('packet','---\nconfig:\n  packet:\n    bitsPerRow: 6\n---\npacket\n0-7: "Head"\n+2: "Tail"');
await fc.assert(fc.property(
  fc.integer({min:1,max:128}),fc.integer({min:1,max:5}),
  fc.constantFrom('->','-->','->>','-->>','-)','--)','-x','--x'),
  fc.constantFrom('entity','boundary','database','control','queue','collections'),
  fc.stringMatching(/^[a-zA-Z0-9][a-zA-Z0-9_.,?!+-]{1,12}$/),
  (n,score,arrow,kind,label)=>{
    structural('packet','packet-beta\ntitle '+label+'\n0-'+(n-1)+': "A"\n+'+score+': "B"\n'+(n+score)+': "Tail"');
    structural('timeline','timeline TD\nsection '+label+'\n'+n+' : Start : Next\n: Finish');
    structural('journey','journey\n%% comment\ntitle Trip\nsection First\nTask '+label+': '+score+': Alice, Bob');
    structural('sequence','sequenceDiagram\n  autonumber\n  actor A\n  participant B@{ "type": "'+kind+'" } as Server\n'+
      '  A'+arrow+'B: '+label+'\n  Note over A,B: Done\n  Note right of A: Ack');
  }),{seed:7169,numRuns:80});
// Supplying render options after a structural hit must still trigger
// provider validation. A structural result cannot stand in for a model.
for(const text of ['packet\n0: "Opt"','timeline\nToday: Options','journey\nWait: 1','sequenceDiagram\nactor Tester']){
  const type=subject.detectType(text);
  structural(type,text);
  const reads=subject.reads;
  subject.render(text,{...fixed,fontSize:17});
  assert.equal(subject.reads,reads+1);
}
// A throwing getter must abort the first attempt before anything is cached.
// These four paths previously read the clock in validation and in the copy.
for(const source of ['packet\n0: "Clock"','timeline\nNow: Clock','journey\nClock: 2','sequenceDiagram\nactor Clock']){
  let reads=0;
  const options={get now(){if(++reads===2)throw Error('clock');return fixed.now}};
  assert.throws(()=>candidate.render(source,options),/clock/);
  const result=candidate.render(source,options);
  assert.equal(reads,4);
  assert.deepEqual(candidate.render(source,options),result);
  assert.equal(reads,5);
  let cachedReads=0;
  candidate.render(source,{fontSize:16,get now(){cachedReads++;return fixed.now}});
  assert.equal(cachedReads,1);
}
{
  let reads=0;
  candidate.render('sequenceDiagram\nClock->>Time: Hello',{get now(){reads++;return fixed.now}});
  assert.equal(reads,1);
}
const checks=[
  ['block-beta\ncolumns 2\nA B',true],
  ['C4Context\nPerson(a,"A")\nPerson(b,"B")\nRel(a,b,"x")',true],
  ['xychart-beta\nline [1,2]',true],
  ['pie\n "One":1',true],
  ['info',true],
  ['sankey-beta\nA,B,5',false],
  ['gantt\ndateFormat YYYY-MM-DD\nTask: 2024-01-01, 1d',false]
];
const completed=new Set();
await fc.assert(fc.property(fc.nat(20),n=>{
  for(const [body,reuse] of checks){
    const input='%% generation '+n+'\n'+body;
    const reads=subject.reads;
    const expectedReads=reuse && completed.has(input)?0:2;
    assert.throws(()=>subject.render(input,{...fixed,outputLimit:1}),{code:'limit'});
    const expected=candidate.render(input,fixed);
    assert.deepEqual(subject.render(input,fixed),expected);
    assert.equal(subject.reads-reads,expectedReads);
    assert.deepEqual(subject.render(input,fixed),expected);
    assert.equal(subject.reads-reads,reuse?expectedReads:3);
    subject.parse(input);
    assert.equal(subject.reads-reads,reuse?expectedReads+1:4);
    completed.add(input);
  }
}),{seed:59017,numRuns:15});
for(const text of ['block-beta\ncolumns 0\nA','C4Context\nPerson(a,"A")\nRel(a,missing,"B")','xychart-beta\ntitle Empty']){
  const reads=subject.reads;
  for(let i=0;i<2;i++)assert.throws(()=>subject.render(text),{code:'semantic'});
  assert.equal(subject.reads-reads,2);
}
// Isolate both validation caps from the binding's drawing cache. A reset
// only replaces an unrelated registration, so the built-in is unchanged.
for(const [length,capacity] of [[0,1024],[40000,6]]){
  subject.register({type:'unrelated'});
  const source=i=>'%% '+i+' '+'x'.repeat(length)+'\ninfo';
  const first=subject.render(source(0),fixed);
  for(let i=1;i<capacity;i++)subject.render(source(i),fixed);
  const reads=subject.reads;
  assert.deepEqual(subject.render(source(0),fixed),first);
  assert.equal(subject.reads,reads);
  subject.render(source(capacity),fixed);
  subject.render(source(1),fixed);
  assert.equal(subject.reads,reads+1,'evicted a more recent validation');
  assert.deepEqual(subject.render(source(0),fixed),first);
  assert.equal(subject.reads,reads+2,'expected validation eviction');
}
// Six roughly 43,680-unit sources alone fit. Together with their immutable
// four-edge projections only five fit. Repeat the eviction to check that
// a hit leaves the oldest entry in place.
subject.register({type:'unrelated'});
const chart=i=>('%% '+i+' ').padEnd(43650,'x')+'\nflowchart LR\nA & B --> C & D';
assert.ok(chart(0).length*6<262144);
for(let i=0;i<5;i++)subject.render(chart(i),fixed);
for(let i=0;i<8;i++){
  const count=subject.reads;
  subject.render(chart(i),fixed);
  assert.equal(subject.reads,count,'evicted too early');
  subject.render(chart(i+5),fixed);
  subject.render(chart(i+1),fixed);
  assert.equal(subject.reads,count+1,'failed to release evicted graph');
}
const count=subject.reads;
subject.render(chart(7),fixed);
assert.equal(subject.reads,count+1,'projected fields must count against the cap');
console.log('Only completed static checks are reused within both validation caps');

// The renderer receives the merged configuration, even if a getter changes
// its answer when the public options are enumerated. Never mutate the caller.
{
  const first={useMaxWidth:false},second={useMaxWidth:true};
  let reads=0,received;
  const input=Object.freeze({get config(){return {pie:reads++?second:first}}});
  const provider={type:'pie',parse(){return {}}};
  const local=createRegistry({render(_,options){received=options}},{
    all:[provider],preprocess:text=>({text,config:{pie:first}}),detectDiagram:()=>({type:'pie'}),
    encodeEntities:t=>t,locatingIn:(_,run)=>run()
  });
  local.render('pie',input);
  assert.equal(reads,2);
  assert.equal(received.config.pie,first);
  assert.equal(received.responsive,false);
  const source='pie\n"item": 1';
  assert.throws(()=>candidate.render(source,{outputLimit:1}),{code:'limit',type:'pie',mermaidType:'pie'});
}

// A closed shape declaration can skip model construction only for a name
// from Pele's own table. All other YAML and graph syntax keeps the provider.
{
  const shape=(name,id,label)=>'flowchart LR\n'+id+'@{ shape: '+name+', label: "'+label+'" }';
  const accepted=text=>simplePublicSource('flowchart',text,{},subject.modelSyntax);
  for(const name of ['unknown','rect_x','Rect','null','false']){
    assert.equal(accepted(shape(name,'Box','Item')),false);
  }
  for(const id of ['subgraph','classDef','style','end','linkStyle']){
    assert.equal(accepted(shape('rect',id,'Label')),false);
  }
  for(const label of ['\\n','%%','"','<br>','＃','a}b']){
    assert.equal(accepted(shape('rect','Box',label)),false);
  }
  const forced={...fixed,limit:49999};
  fc.assert(fc.property(
    fc.constantFrom('rect','text','round','stadium','framed-circle','manual-file','docs','paper-tape','fork'),
    fc.stringMatching(/^[A-Za-z][A-Za-z0-9_]{0,12}$/),
    fc.stringMatching(/^[A-Za-z][\w .,?!+-]{0,16}$/),
    (name,id,label)=>{
      const source=shape(name,id,label);
      if(!accepted(source))return;
      assert.equal(reference.parse(source).type,'flowchart');
      const reads=subject.reads;
      assert.deepEqual(subject.render(source,fixed),candidate.render(source,forced));
      assert.equal(subject.reads,reads);
    }),{seed:7731,numRuns:360});
  const source=shape('rect','Access','Getter');
  assert.equal(accepted(source),true);
  let reads=0;
  subject.render(source,{get now(){reads++;return fixed.now}});
  assert.equal(reads,2);
}
