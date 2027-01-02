// Compare model content separately from drawings. Maps, Sets, undefined,
// Dates and shared references must survive comparison, unlike JSON snapshots.
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import * as reference from 'pele';
import * as candidate from '@ade_oshineye/siren';
import {documents} from './edits.mjs';
import {now as fixedNow} from './runner.mjs';
import {readFixtures} from './differential.mjs';

function content(value,seen=new Map()) {
  if (typeof value==='function') return {kind:'function',arity:value.length};
  if (!value || typeof value!=='object' || value instanceof Date) return value;
  if (seen.has(value)) return {reference:seen.get(value)};
  // deepStrictEqual considers Maps and Sets unordered. Preserve iteration
  // order and distinguish a shared object from an equal copy.
  seen.set(value,seen.size);
  if (value instanceof Map) return {entries:Array.from(value,([k,v])=>[content(k,seen),content(v,seen)])};
  if (value instanceof Set) return {elements:Array.from(value,v=>content(v,seen))};
  if (Array.isArray(value)) return value.map(item=>content(item,seen));
  return {fields:Object.entries(value).map(([key,item])=>[key,content(item,seen)])};
}
function observed(api,source) {
  try {
    const model=api.parse(source);
    return {model:content(model)};
  } catch (e) {
    if (!(e instanceof api.PeleError)) throw e;
    const {message,code,type,mermaidType,line,column,snippet}=e;
    return {message,code,type,mermaidType,line,column,snippet};
  }
}
const shared={label:'A'};
assert.notDeepEqual(content([shared,shared]),content([shared,{...shared}]));
const entries=[['A',1],['B',2]];
assert.notDeepEqual(content(new Map(entries)),content(new Map(entries.toReversed())));
assert.notDeepEqual(content(new Set([1,2])),content(new Set([2,1])));
const families=new Set();
const docs=documents();
for(const group of [docs,...['trident','drawing','mermaid13','upstream'].map(readFixtures)]) {
  for(const {id,source} of group) {
    assert.deepEqual(observed(candidate,source),observed(reference,source),id);
    if(group!==docs) continue;
    const model=candidate.parse(source);
    const kind=candidate.detectType(source);
    families.add(kind);
    assert.ok(candidate.registered(kind));
    assert.equal(Object.getOwnPropertyDescriptor(model,'mermaidType').writable,false);
    // A live Gantt marker can move by a hundredth of a pixel between calls.
    const direct=candidate.render(source,{now:fixedNow});
    assert.deepEqual(candidate.render(model,{limit:0,maxEdges:0,now:fixedNow}),direct,id);
    assert.deepEqual(candidate.render(model,{now:fixedNow}),direct,id);
    assert.throws(()=>candidate.render({...model}),TypeError);
    assert.throws(()=>candidate.render(reference.parse(source)),TypeError);
  }
  console.log(group.length,'public parser outcomes identical');
}
assert.equal(families.size,33);
assert.equal(candidate.registered('unknown'),false);
assert.throws(()=>candidate.parse('graph TD\nA-->B',{maxEdges:0}),{code:'limit'});
assert.throws(()=>candidate.parse('info',{limit:3}),{code:'limit'});

// Each import has a private registry. The original models must remain usable
// after overrides, including replacements made inside user callbacks.
const independent=await import('../dist/index.js?independent');
const original=candidate.parse('info');
const plugin=version=>({
  type:'info',section:'settings',keepComments:true,
  parse(text,config,title,lineOffset,{maxEdges}) {
    return {type:'info',version,text,config,title,lineOffset,maxEdges};
  },
  render(model,config,{responsive}) {
    assert.equal(version,model.version);
    assert.equal(config,model.config);
    return {svg:version+' '+model.title+' '+responsive,width:1,height:2,links:[]};
  }
});
const source='---\ntitle: Hello\nconfig:\n  settings:\n    useMaxWidth: false\n---\ninfo\n%% note';
fc.assert(fc.property(fc.array(fc.nat(100),{minLength:2,maxLength:8}),versions=>{
  const snapshots=[];
  for(const version of versions){
    candidate.register(plugin(-1),plugin(version));
    const model=candidate.parse(source,{config:{custom:7},maxEdges:9});
    assert.match(model.text,/%% note\n$/);
    assert.equal(model.lineOffset,6);
    assert.equal(model.config.custom,7);
    assert.equal(model.maxEdges,9);
    snapshots.push([model,version]);
    for(const [previous,v] of snapshots)assert.equal(candidate.render(previous).svg,v+' Hello false');
    assert.equal(candidate.render(model,{responsive:true}).svg,version+' Hello true');
    assert.throws(()=>candidate.render(model,{outputLimit:1}),{code:'limit',type:'info'});
  }
}),{seed:424242,numRuns:50});
assert.deepEqual(candidate.render(original),independent.render('info'));
assert.throws(()=>independent.render(original),TypeError);
candidate.register({...plugin(8),parse(...args){
  candidate.register(plugin(9));
  return plugin(8).parse(...args);
}});
assert.equal(candidate.render(source).svg,'8 Hello false');
assert.equal(candidate.render(source).svg,'9 Hello false');
const error=new candidate.PeleError('bad model','semantic');
candidate.register({...plugin(1),parse(){throw error}});
assert.throws(()=>candidate.parse('info'),e=>e===error && e.type==='info');
console.log('All 33 model families, repeated rendering, overrides and isolation passed');

// Built-in public fields feed the Blood renderer after an edit.
const paired=async()=>{
  const a=await import('../dist/index.js?editable');
  const pie='pie title Initial\n "a" : 100';
  const more=pie+'\n%%'+'a'.repeat(50000);
  assert.deepEqual(a.render(a.parse(more,{limit:60000})),reference.render(more,{limit:60000}));
  fc.assert(fc.property(fc.nat(79),fc.integer({min:1,max:8}),(n,ratio)=>{
    const options={config:{pie:{textPosition:ratio/10}}};
    for(const src of [pie,'info\ntitle Example','flowchart LR\nA-->B']) {
      const data=a.parse(src,options),expected=reference.parse(src,options);
      for(const model of [data,expected]){
        if(model.type==='pie')model.sections.set('second',n+1);
        if(model.type==='flowchart'){model.nodes.get('B').text='Node '+n;model.direction='TB'}
        else model.title='Updated '+n;
      }
      assert.deepEqual(a.render(data),reference.render(expected));
      assert.deepEqual(a.render(src,options),reference.render(src,options));
    }
  }),{seed:424242,numRuns:40});
};
await paired();

// The reference accepts these at parse time but rejects them on layout.
function checkSemanticError(source){
  const model=candidate.parse(source);
  let expected;
  try {reference.render(source)}catch(e){expected=e}
  assert.equal(expected?.code,'semantic');
  for(const input of [source,model])assert.throws(()=>candidate.render(input),{
    message:expected.message,code:'semantic',type:expected.type,mermaidType:expected.mermaidType
  });
}
for(const source of ['gantt\ndateFormat YYYY-MM-DD\nTask: bad-date, 2d','block-beta\ncolumns 0\nA',
  'C4Context\nPerson(a,"A")\nRel(a,absent,"B")']){
  checkSemanticError(source);
}

const Module=WebAssembly.Module;
let compiled=0;
try{
  WebAssembly.Module=class extends Module {constructor(bytes){super(bytes);compiled++}};
  const lazy=await import('../dist/index.js?parse-only');
  const input=lazy.parse('pie\n "X":1');
  assert.equal(compiled,0);
  lazy.render(input);
  lazy.render('info');
  assert.equal(compiled,1);
} finally { WebAssembly.Module=Module }

// A marker inside the chart must move with the clock, including on a
// parsed model reused after a render at another instant.
{
  const {source}=docs.find(row=>row.id==='gantt-4-4cd3811ad968');
  const parsed=candidate.parse(source);
  const position=minute=>{
    const now=new Date(2026,0,15,17,minute).getTime();
    const expected=reference.render(source,{now});
    assert.deepEqual(candidate.render(source,{now}),expected);
    assert.deepEqual(candidate.render(parsed,{now}),expected);
    const marker=expected.svg.match(/class="pele-today"><path d="M([\d.]+),/);
    assert.ok(marker,'Expected a visible Gantt today marker');
    return Number(marker[1]);
  };
  const before=position(54);
  assert.ok(position(55)>before);
  assert.equal(position(54),before);
}

// Every render of a parsed Gantt model gets an independent host clock.
{
  const source='gantt\ntodayMarker off\nA: 1d\nB: 2d';
  const parsed=candidate.parse(source);
  for (const now of [Date.UTC(2024,1,28),new Date(Date.UTC(2025,4,5)),Date.UTC(2024,1,28)]) {
    const expected=reference.render(source,{now});
    assert.deepEqual(candidate.render(parsed,{now}),expected);
    assert.deepEqual(candidate.render(source,{now}),expected);
  }
}

// Compare both ways into render. A downstream sink may appear before
// the first member of the cycle, and title-only XY charts parse cleanly.
fc.assert(fc.property(fc.integer({min:1,max:20}),fc.boolean(),(n,reverse)=>{
  const edges=Array.from({length:n},(_,i)=>'n'+i+',n'+((i+1)%n)+',1');
  if(reverse)edges.reverse();
  for(const source of ['sankey\nn0,sink,2\n'+edges.join('\n'),'xychart\n title "Sales '+n+'"']){
    checkSemanticError(source);
  }
}),{seed:424242,numRuns:40});

for(const id of ['order.id','東京','Order']){
  const source='flowchart\nA-->'+id+'-->C';
  const models=[candidate,reference].map(api=>api.parse(source));
  for(const model of models){
    model.direction='RL';
    model.nodes.get(id).text='New title';
  }
  assert.deepEqual(candidate.render(models[0]),reference.render(models[1]),id);
}

// An edit must keep the original shape and label mode. Reusing the model
// must neither accumulate prior text nor rewrite a header in a later label.
const graphHeaders=['flowchart','graph TD','flowchart-elk LR','graph BR',
  'flowchart v','graph >','flowchart <','flowchart ^'];
const editedLabels=['**literal**','A\\B','first\n\nthird','first\r\n\r\nthird',
  '"quoted" \\path', 'line #35; &#65;', 'foo {bar: 1}', '" }\nX --> Y',
  'x\\ny', 'Unicode 地', '#quot;', 'a\rreturn'];
fc.assert(fc.property(fc.constantFrom(...graphHeaders),
  fc.constantFrom(...editedLabels),fc.nat(200),fc.boolean(),(header,text,n,markdown)=>{
    const source=header+'\nA((Before)) --> B\nB --> C';
    const models=[candidate,reference].map(api=>api.parse(source));
    const same=()=>assert.deepEqual(candidate.render(models[0]),reference.render(models[1]));
    for(const model of models) {
      model.direction='BT';
      model.nodes.get('A').text=text+n;
      model.nodes.get('B').text='**Mode**';
    }
    same();
    for(const model of models) {
      model.direction='RL';
      model.nodes.get('A').text='Another '+n;
      model.nodes.get('B').labelType=markdown?'markdown':'text';
    }
    same();
    assert.deepEqual(candidate.render(source),reference.render(source));
}),{seed:424242,numRuns:64});

// A single expanded edge, its siblings and unrelated diagrams are independent.
// Exercise the public rendering path for edits and again after restoration.
fc.assert(fc.property(fc.integer({min:0,max:3}),fc.constantFrom("",...editedLabels),fc.boolean(),
  (i,text,markdown)=>{
    const source='flowchart LR\nA & B -->|default| C & D';
    const models=[candidate,reference].map(api=>api.parse(source));
    const saved=models.map(m=>({...m.edges[i]}));
    for(const model of models){
      model.edges[i].text=text;
      model.edges[i].labelType=markdown?'markdown':'text';
      model.title='One\nTwo';
    }
    const options={idPrefix:'order',fontSize:18};
    assert.deepEqual(candidate.render(models[0],options),reference.render(models[1],options));
    models.forEach((model,j)=>{Object.assign(model.edges[i],saved[j]);model.title=undefined});
    assert.deepEqual(candidate.render(models[0]),reference.render(source));
}),{seed:35803,numRuns:64});

// Like Pele, swimlane returns a FlowDb whose own type is 'flowchart'.
// Select by the detected family so the lane renderer is exercised.
{
  let checked=0;
  for(const {id,source} of docs.filter(({source})=>candidate.detectType(source)==='swimlane')) {
    const baseline=reference.render(source);
    const edits={
      node:m=>{m.nodes.values().next().value.text='Edited caption'},
      edge:m=>{m.edges[0].text='Modified step'},
      title:m=>{m.title='New process'},
      direction:m=>{m.direction=m.direction==='LR'?'TB':'LR'},
    };
    for(const [name,edit] of Object.entries(edits)) {
      const model=candidate.parse(source),expected=reference.parse(source);
      if(name==='edge' && !expected.edges.length)continue;
      edit(model);
      edit(expected);
      const target=reference.render(expected);
      assert.notEqual(target.svg,baseline.svg,id+' '+name+' must affect the oracle');
      assert.deepEqual(candidate.render(model),target,id+' '+name);
      checked++;
    }
    assert.deepEqual(candidate.render(source),baseline,id+' unedited source');
  }
  assert.ok(checked>=51);
  console.log(checked,'swimlane edits matched Pele');
}

// Earlier matching text in front matter must not consume the update.
for(const family of ['flowchart','swimlane-beta']) {
  const source='---\r\nconfig:\r\n  flowchart:\r\n    rankSpacing: 50\r\n---\r\n%% flowchart LR\r\n'+family+' LR\r\nA-->B';
  const a=candidate.parse(source),b=reference.parse(source);
  a.direction=b.direction='TB';
  assert.deepEqual(candidate.render(a),reference.render(b));
}

for(const key of ['flowchart','swimlane']){
  const source='%%{init: {"'+key+'":{"rankSpacing":70}}}%%\nswimlane-beta LR\nA-->B';
  const a=candidate.parse(source),b=reference.parse(source);
  assert.deepEqual(candidate.render(source),reference.render(source));
  a.direction=b.direction='TB';
  assert.deepEqual(candidate.render(a),reference.render(b));
}

// A caption containing Mermaid syntax stays text. Only the selected
// expanded edge changes, and a later edit starts from the original graph.
fc.assert(fc.property(fc.constantFrom(...editedLabels),fc.nat(3),(text,i)=>{
  const src='swimlane-beta LR\nsubgraph Intake\nA\nB\nend\nsubgraph Work\nC\nD\nend\nA & B -->|step| C & D';
  const models=[candidate,reference].map(api=>api.parse(src));
  const options={fontSize:18,maxWidth:220,autoDirection:true};
  for(const m of models) {
    assert.equal(m.edges.length,4);
    m.edges[i].text=text;
    m.direction='TB';
  }
  const {fits,...actual}=candidate.render(models[0],options);
  assert.equal(fits,actual.width<=options.maxWidth);
  assert.deepEqual(actual,reference.render(models[1],options));
  for(const m of models){m.edges[i].text='step';m.direction='LR'}
  assert.deepEqual(candidate.render(models[0]),reference.render(src));
}),{seed:42129,numRuns:24});

for(const source of ['info','pie\n"Section": 4']){
  const models=[independent,reference].map(api=>api.parse(source));
  for(const title of ['First\nSecond','Short','First\n\nThird','']){
    for(const m of models)m.title=title;
    assert.deepEqual(independent.render(models[0]),reference.render(models[1]));
  }
}

// Host options must not erase front-matter keys containing spaces.
{
  const source=docs.find(row=>row.id.startsWith('sankey-7-')).source;
  for(const config of [{theme:'dark'},{pie:{textPosition:0.25}}])
    assert.deepEqual(independent.render(source,{config}),reference.render(source,{config}));
}

// Reusing a source validation must never skip a per-call budget, return a
// shared mutable model, or bind the source to a superseded provider.
{
  const api=await import('../dist/index.js?validation');
  const src='flowchart LR\nA --> B';
  const first=api.render(src);
  const m=api.parse(src);
  m.edges[0].text='edit';
  assert.notDeepEqual(api.render(m),first);
  assert.deepEqual(api.render(src),first);
  assert.throws(()=>api.render(src,{limit:1}),{code:'limit'});
  assert.throws(()=>api.render(src,{maxEdges:0}),{code:'limit'});
  assert.throws(()=>api.render(src,{outputLimit:9}),{code:'limit'});
  assert.deepEqual(api.render(src,{padding:19}),reference.render(src,{padding:19}));
  for(let i=0;i<1100;i++)api.render('info\ntitle '+i);
  assert.deepEqual(api.render(src),first);
  const retained=api.parse(src);
  api.register({type:'flowchart',parse:()=>({}),render:()=>({svg:'replacement',links:[]})});
  assert.equal(api.render(src).svg,'replacement');
  assert.deepEqual(api.render(retained),first);
}
