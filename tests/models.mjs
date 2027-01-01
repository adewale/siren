// Compare model content separately from drawings. Maps, Sets, undefined,
// Dates and shared references must survive comparison, unlike JSON snapshots.
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import * as reference from 'pele';
import * as candidate from '@adewale/siren';
import {documents} from './edits.mjs';
import {readFixtures} from './differential.mjs';

function content(value,seen=new Map()) {
  if (typeof value==='function') return {kind:'function',arity:value.length};
  if (!value || typeof value!=='object' || value instanceof Date) return value;
  if (seen.has(value)) return seen.get(value);
  const result=value instanceof Map ? new Map() : value instanceof Set ? new Set() : Array.isArray(value) ? [] : Object.create(null);
  seen.set(value,result);
  if (value instanceof Map) for (const [k,v] of value) result.set(content(k,seen),content(v,seen));
  else if (value instanceof Set) for (const v of value) result.add(content(v,seen));
  else for (const [k,v] of Object.entries(value)) result[k]=content(v,seen);
  return result;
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
    const direct=candidate.render(source);
    assert.deepEqual(candidate.render(model,{limit:0,maxEdges:0}),direct,id);
    assert.deepEqual(candidate.render(model),direct,id);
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
for(const source of ['gantt\ndateFormat YYYY-MM-DD\nTask: bad-date, 2d','block-beta\ncolumns 0\nA',
  'C4Context\nPerson(a,"A")\nRel(a,absent,"B")']){
  const model=candidate.parse(source);
  let expected;
  try {reference.render(source)}catch(e){expected=e}
  assert.equal(expected?.code,'semantic');
  for(const input of [source,model])assert.throws(()=>candidate.render(input),{
    message:expected.message,code:'semantic',type:expected.type,mermaidType:expected.mermaidType
  });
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
    const model=candidate.parse(source);
    let expected;
    try {reference.render(source)}catch(e){expected=e}
    assert.equal(expected?.code,'semantic');
    for(const input of [source,model])assert.throws(()=>candidate.render(input),{
      message:expected.message,code:'semantic',type:expected.type,mermaidType:expected.mermaidType
    });
  }
}),{seed:424242,numRuns:40});
