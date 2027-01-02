// Compare entry points and behavior. Each option must affect the reference
// or this would only prove that both engines can ignore an option.
import * as pele from 'pele';
import * as siren from '@ade_oshineye/siren';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import * as fc from 'fast-check';
import {checkout} from '../tools/checkout.mjs';
import {compare} from './contract.mjs';

for(const key of Object.keys(pele)){
  assert.equal(typeof siren[key],typeof pele[key],key);
  assert.equal(siren[key].length,pele[key].length,key+' arity');
}

const flow='flowchart LR\nAlpha --> Bravo --> Charlie';
const link='classDiagram\nclass X\nlink X "https://example.org"';
const image='flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 }';
const cases={
  fontFamily:[flow,'Serif'], fontFamilyMono:[flow,'Consolas'],
  fontSize:['info',22], padding:[flow,22],
  idPrefix:['flowchart LR\naccTitle: Read me\nA-->B','docs'],
  responsive:[flow,false], maxWidth:[flow,130],
  autoDirection:[flow,false,{maxWidth:130}],
  directionBreakpoint:[flow,80,{maxWidth:130}],
  limit:[flow,10], outputLimit:[flow,120], maxEdges:[flow,1],
  links:[link,false], linkSchemes:[link,['http']], linkRel:[link,'noopener noreferrer'],
  images:[image,false],imageSchemes:[image,[]],
  icons:['architecture-beta\nservice api(server)[API]',()=>'<circle r="6"/>'],
  math:['flowchart LR\nA["Speed $$v$$"]',()=>({width:26,height:30,svg:'<g/>'})],
  monospace:['treeView-beta\n  src/\n    index.js',['files']],
  measurer:[flow,{width:text=>text.length*18}],
  config:['pie\n"A":2\n"B":1',{pie:{textPosition:0.3}}],
  now:['gantt\nA: 2d\nB: 1d',Date.UTC(2024,6,1)]
};
const typed=readFileSync(join(checkout,'src/types.ts'),'utf8').split('interface RenderOptions {')[1].split('}')[0];
const options=Array.from(typed.matchAll(/^  (\w+)\?:/gm),m=>m[1]);
assert.deepEqual(Object.keys(cases).sort(),options.sort(),'Review new RenderOptions');
function observe(api,source,options,parsed=false){
  try {return api.render(parsed?api.parse(source,options):source,options)}
  catch(e){
    if(!(e instanceof api.PeleError))throw e;
    return {error:e.code,message:e.message};
  }
}
for(const [name,[source,value,extra]] of Object.entries(cases)){
  const base={now:Date.UTC(2026,0,15,12),...extra};
  const options={...base,[name]:value};
  const expected=observe(pele,source,options);
  assert.notDeepEqual(expected,observe(pele,source,base),name+' had no effect');
  for(const parsed of [false,true]){
    const actual=observe(siren,source,options,parsed);
    const diff=compare(expected,actual);
    if(expected.error)assert.equal(actual.message,expected.message,name);
    assert.deepEqual(diff,[],name+' via '+(parsed?'model':'source'));
  }
}

fc.assert(fc.property(fc.integer({min:3,max:25}),unit=>{
  const plain=siren.render(flow);
  let nested;
  const options={measurer:{width(text){
    nested??=siren.render(flow);
    return unit*text.length;
  }}};
  assert.deepEqual(siren.render(flow,options),pele.render(flow,{measurer:{width:t=>unit*t.length}}));
  assert.deepEqual(nested,plain);
  assert.deepEqual(siren.render(flow),plain);
}),{seed:424242,numRuns:24});
const failure=new Error('interrupted measurement');
assert.throws(()=>siren.render(flow,{measurer:{width(){throw failure}}}),e=>e===failure);
assert.deepEqual(siren.render(flow),pele.render(flow));
console.log(Object.keys(pele).length,'public exports,',Object.keys(cases).length,'option probes across source and model');

fc.assert(fc.property(fc.integer({min:4,max:60}),fc.integer({min:4,max:60}),fc.boolean(),(width,height,html)=>{
  const source='flowchart LR\nA["Area $$x$$"] --> B["$$x$$"]';
  let count=0;
  const mark=html?{html:'<b>x</b>'}:{svg:'<text>x</text>'};
  const math=(tex,size)=>{
    assert.equal(tex,'x');
    assert.equal(size,16);
    count++;
    return {...mark,width,height};
  };
  const actual=siren.render(source,{math});
  assert.equal(count,1,'Repeated TeX should be resolved once per size and render');
  assert.deepEqual(actual,pele.render(source,{math}));
  assert.deepEqual(siren.render(source),pele.render(source));
}),{seed:424242,numRuns:32});
for(const source of ['flowchart LR\nA["fa:fa-book Read"]','flowchart LR\nA@{icon:"fa:book",label:"Read"}']){
  for(const icons of [()=>null,()=>'<path d="M1 1L2 2"/>']){
    assert.deepEqual(siren.render(source,{icons}),pele.render(source,{icons}));
  }
}

for(const [part,source] of [
  ['members','classDiagram\nclass Post {\n+String title\n}'],
  ['attributes','erDiagram\nPOST { string title }'],
  ['messages','sequenceDiagram\nA->>B: save settings'],
]){
  const options={monospace:[part]};
  const expected=pele.render(source,options);
  assert.notDeepEqual(expected,pele.render(source));
  assert.deepEqual(siren.render(source,options),expected,part);
  assert.deepEqual(siren.render(siren.parse(source),options),expected,part);
}
const nestedFailure=()=>siren.render('flowchart LR\nA[');
for(const options of [{math:nestedFailure},{measurer:{width:nestedFailure}}]){
  let expected;
  try {nestedFailure()}catch(e){expected=e}
  assert.throws(()=>siren.render('flowchart LR\nA["$$x$$"]',options),
    {message:expected.message,code:'syntax',snippet:expected.snippet});
}
const shared={width:30,height:20,svg:''};
const rendered=siren.render('flowchart LR\nA["$$x$$ and $$y$$"]',{math:tex=>{
  shared.svg='<text>'+tex+'</text>';
  return shared;
}});
for(const letter of ['x','y'])assert.ok(rendered.svg.includes('<text>'+letter+'</text>'));
const damaged='treeView-beta\n  \ud83d地';
assert.ok(!siren.render(damaged).svg.includes('\ufffd'));
assert.ok(siren.render(damaged.toWellFormed()).svg.includes('\ufffd'));

// Prefixes control more than accessible names. Alternate explicit and
// omitted prefixes on the same model, including an output-buffer retry.
const repeated='sankey\n'+'A,B,1\n'.repeat(120);
for(const source of [
  repeated,
  '---\nconfig:\n  sankey:\n    nodeColors:\n      A: "#abc"\n---\nsankey\nA,B,3',
  'cynefin-beta\ncomplex\n  "Example"',
  '---\nconfig:\n  cynefin:\n    seed: 19\n---\ncynefin-beta\nclear',
  'flowchart LR\naccTitle: Heading\naccDescr: Description\nA-->B'
]){
  const model=siren.parse(source);
  for(const idPrefix of ['docs-','', 'A🦕B', 'unsafe )"&', 'other_2',undefined]) {
    const options={idPrefix};
    const expected=pele.render(source,options);
    assert.deepEqual(siren.render(source,options),expected);
    assert.deepEqual(siren.render(model,options),expected);
    if(source===repeated && idPrefix==='docs-'){
      assert.ok(expected.svg.length>16384);
      assert.equal(expected.svg.match(/<linearGradient /g).length,1);
      assert.equal(expected.svg.match(/url\(#docs--sankey-/g).length,120);
    }
  }
}


// Reuse a parsed model across different host settings. Check all shared
// fields, then test Siren's extra fits field against the actual viewport.
for(const source of [
  'pie title Budget\n"A":3\n"B":2',
  'flowchart LR\nA[Build]-->|done|B[Test]',
  'sankey\nA,B,12\nA,C,4',
  'gantt\ndateFormat YYYY-MM-DD\nTask :2024-02-01, 2d'
]){
  const model=siren.parse(source);
  const sized=[
    {fontSize:20}, {padding:32}, {fontSize:12,padding:4}
  ];
  if(source.startsWith('sankey')||source.startsWith('pie')){
    sized.push({maxWidth:90},{maxWidth:230,fontSize:18,padding:11});
  }
  for(const options of [...sized,{}]){
    const expected=pele.render(source,options);
    for(const input of [source,model]){
      const {fits,...result}=siren.render(input,options);
      assert.deepEqual(result,expected,source+' '+JSON.stringify(options));
      assert.equal(fits,options.maxWidth ? result.width<=options.maxWidth : undefined);
    }
  }
}

for(const direction of ['LR','RL','TB','BT']){
  const header='flowchart '+direction+'\nsubgraph A\n';
  for(const body of ['end','end\nsubgraph B\nend','subgraph B\nend\nend']){
    for(const options of [{},{fontSize:20,padding:12}]){
      assert.deepEqual(siren.render(header+body,options),pele.render(header+body,options));
    }
  }
}
