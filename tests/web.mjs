import {render,detectType,supports,SirenError} from '@ade_oshineye/siren';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {siren,checkSvg,now} from './runner.mjs';

const example = 'pie\n"violet":3\n"橙":1';
const first = render(example);
assert.equal(first.svg,siren(example));
assert.equal(first.type,'pie');
assert.equal(supports(example),true);
assert.equal(supports('unknown'),false);
assert.equal(supports('info bad'),true); // detection is independent of validity
assert.deepEqual(first.links,[]);
assert.equal(render(example,{responsive:false}).svg,first.svg.replace('max-width:100%;height:auto;',''));
assert.throws(()=>render(example,{limit:example.length-1}),{code:'limit'});
assert.throws(()=>render(example,{outputLimit:first.svg.length-1}),{code:'limit'});
assert.deepEqual(render(example,{limit:example.length,outputLimit:first.svg.length}),first);
assert.equal(detectType('unknown'),null);
assert.throws(()=>render('unknown'),SirenError);
assert.throws(()=>render('info bad'),{code:'syntax'});
assert.throws(()=>render('🌏'.repeat(25001)),{code:'limit'});
assert.deepEqual(first,render(example));

// Pele trims ECMAScript whitespace (including a BOM) before detection.
for (const space of ['\ufeff', '\u00a0', '\u2003', '\u2028', '\u3000']) {
  assert.equal(detectType(space + example),'pie');
  assert.deepEqual(render(space + example),first);
  assert.equal(detectType('usecase-beta' + space + 'ABC'),'usecase');
  assert.equal(detectType('cynefin-beta' + space + 'ABC'),'cynefin');
}
assert.equal(detectType('\u0085pie'),null);

// Exercise resize and reuse of the same instance after a large response.
const chain = 'graph TD\n'+Array.from({length:220},(_,i)=>'N'+i).join('-->');
assert.ok(render(chain).svg.length>32768);
assert.equal(render(chain).svg,siren(chain));

// A retry used to call the public measurer twice for every span. Count
// calls against the same labels in a diagram below the buffer boundary.
{
  const sequence=n=>'sequenceDiagram\n'+Array.from({length:n},(_,i)=>'A->>B: text '+i).join('\n');
  function draw(n){
    const widths=[];
    const result=render(sequence(n),{measurer:{width(text,size){
      widths.push(text);
      if(widths.length===1)assert.deepEqual(render(example),first);
      return text.length*size/2;
    }}});
    return {widths,svg:result.svg};
  }
  const small=draw(60),large=draw(120);
  assert.ok(small.svg.length<32768 && large.svg.length>32768);
  assert.ok(small.widths.includes('text 0'));
  assert.deepEqual(large.widths.filter(t=>small.widths.includes(t)),small.widths);
  assert.throws(()=>render(sequence(120),{outputLimit:100}),{code:'limit'});
  assert.deepEqual(render(example),first);
}
assert.deepEqual(first,render(example));

if (process.env.PELE) {
  const {records,ref,candidate} = JSON.parse(readFileSync('dist/corpus.json'));
  assert.equal(ref,JSON.parse(readFileSync('upstream.lock')).commit);
  assert.equal(candidate,ref);
  assert.ok(records.length>0);
  let tested = 0;
  for (const row of records) {
    if (!row.actual) continue;
    const [,family,index,hash] = row.id.match(/^(.+)-(\d+)-([a-f0-9]+)$/);
    const src = JSON.parse(readFileSync(join(process.env.PELE,'tests/corpus',family+'-docs.json')))[Number(index)];
    assert.equal(createHash('sha256').update(src).digest('hex').slice(0,12),hash);
    const result = render(src,{now});
    assert.equal(result.type,row.type);
    checkSvg(result.svg,row.type);
    assert.equal(result.svg,siren(src,'--now',String(now)),'Native/WASM disagreement for '+row.id);
    tested++;
  }
  console.log(tested,'native and browser outputs identical');
}

// Compare link metadata and opt-out behavior, including XML attribute escaping.
const {render:oracle}=await import('pele');
const implicit = 'gantt\nA: 2d';
for (const clock of [0,Date.UTC(2024,1,29,6),now]) {
  const expected=oracle(implicit,{now:clock}).svg;
  assert.equal(siren(implicit,'--now',String(clock)),expected);
  assert.equal(render(implicit,{now:clock}).svg,expected);
}
assert.equal(siren(implicit,'--now','nonsense'),null);
for (const src of [
  'classDiagram\nclass X\nlink X "https://example.org?q=1&lang=en" "Tip"',
  'flowchart LR\nA-->B\nclick B "https://www.github.com" "Tip"',
  'classDiagram\nclass X\nlink X "javascript:alert(1)"'
]) {
  for(const options of [{},{links:false}]) assert.deepEqual(render(src,options),oracle(src,options));
}

// Checked against the original source, including CRLFs and indented lines.
const {PeleError}=await import('@ade_oshineye/siren');
for(const [source,options] of [
  ['%% header\r\ngraph LR\r\n  A-->y\r\n  y-->\r\n',{}],
  ['%% header\r\ngraph LR\r\n  x-->y\r\n  y-->\r\n',{}],
  ['sequenceDiagram\n  Blue->>Red',{}],['info\n  unknown',{}],
  ['pie\n"loss": -2.5',{}],['graph LR\nA & B --> C',{maxEdges:1}],
  ['graph LR\nA-->B-->C',{maxEdges:1}]
]) {
  let ref;
  try { oracle(source,options) } catch(e) { ref=e }
  assert.ok(ref);
  assert.throws(()=>render(source,options),e=>{
    assert.ok(e instanceof PeleError && e instanceof SirenError);
    for(const key of ['code','name','type','mermaidType','message','line','column','snippet']) assert.equal(e[key],ref[key],key);
    return true;
  });
  assert.deepEqual(render(example),first);
}

for(const href of ['https://example.org:misspelled.port','https{://example.org','index.html#link-clicked','#link-clicked','mailto:user@user.user','tel:+123','notes/a']){
  const source='flowchart LR\nA-->B\nclick B "'+href+'"';
  const result=render(source);
  assert.deepEqual(result,oracle(source));
  checkSvg(result.svg,result.type);
  assert.deepEqual(render(source,{links:false}),oracle(source,{links:false}));
}

// Pele #167, Ondine #17. Use the physical SVG width even in print mode.
const phone='cynefin-beta\n  complex\n    "A"\n  complicated\n  clear\n  chaotic';
const printChain='flowchart LR\n  A[aaaaaaaaaa] --> B[bbbbbbbbbb] --> C[cccccccccc] --> D[dddddddddd] --> E[eeeeeeeeee] --> F[ffffffffff]';
for(const maxWidth of [1,200,360,640,1000]) {
  const r=render(phone,{maxWidth,responsive:false});
  assert.equal(r.width,Math.min(maxWidth,656));
  assert.equal(r.fits,true);
  assert.equal(+checkSvg(r.svg,r.type).documentElement.getAttribute('width'),r.width);
}
assert.equal(render(printChain,{maxWidth:800,responsive:false}).fits,true);
for(const options of [{autoDirection:false},{directionBreakpoint:640}]) {
  const r=render(printChain,{maxWidth:800,...options});
  assert.ok(r.width>800 && r.fits===false);
}
assert.equal(render(printChain).fits,undefined);

// Pele #141. Hosts can use the link metadata or the note anchor.
for (const source of [
  'stateDiagram-v2\n  state "Test Link" as S1\n  [*] --> S1\n  class S1 internal-link;',
  'stateDiagram-v2\n  state "Test Link" as S1\n  [*] --> S1:::internal-link',
  'stateDiagram-v2\n  state "Test Link" as S1\n  [*] --> S1\n  class S1  internal-link; %% note',
  'flowchart LR\n  S1[Test Link]:::internal-link --> S2'
]) {
  const result=render(source);
  assert.deepEqual(result.links,[{id:'S1',href:'Test Link',internal:true}]);
  checkSvg(result.svg,result.type);
  const disabled=render(source,{links:false});
  assert.deepEqual(disabled.links,[]);
  assert.doesNotMatch(disabled.svg,/<a /);
}

// Pele #157. Parsing a header never creates a synthetic link.
const {parse}=await import('@ade_oshineye/siren');
const dataRows='    Leads,Qualified,50\n    Qualified,Proposal,30\n    Proposal,Won,10\n    Proposal,Lost,20';
const expectedFlow=render('sankey-beta\n'+dataRows);
for(const header of ['Source,Target,Value',' source, TARGET ,value','"Source","Target","Value"']){
  const source='sankey-beta\n    '+header+'\n'+dataRows;
  assert.deepEqual(render(source),expectedFlow);
  assert.deepEqual(render(parse(source)),expectedFlow);
  assert.throws(()=>parse(source+'\n'+header),{code:'syntax'});
  assert.throws(()=>parse('sankey-beta\n'+header),{code:'syntax'});
}

// Pele #162. Keep small wedges, suppress only their percentage labels.
const slices=['pie showData','"Main": 900',...Array.from({length:20},(_,i)=>'"Small '+(i+1)+'": 5')].join('\n');
for(const donutHole of [0,0.5]){
  const {svg}=render(slices,{config:{pie:{drawSmallSlices:true,donutHole}}});
  assert.equal(svg.match(/class="pele-slice"/g)?.length,21);
  assert.equal(svg.match(/%<\/text>/g)?.length,1);
  assert.match(svg,/>90%<\/text>/);
}

assert.equal(parse('treeView-beta\n  /\n    wiki/').root.children[0].name,'/');
assert.deepEqual(render('stateDiagram-v2\n  [*] --> S1\n  state "prefix S1:::internal-link" as S2').links,[]);

// Pele #121. A theme must not change a schedule's layout or leak into another call.
const schedule='gantt\ndateFormat YYYY-MM-DD\nTask A :2022-01-01, 2d\nTask B :2022-01-04, 4d';
for (const maxWidth of [240,360,511,1024]) {
  const plain=render(schedule,{maxWidth,now});
  assert.equal(plain.width,maxWidth);
  assert.equal(plain.fits,true);
  const themed=render(schedule,{maxWidth,now,config:{theme:'forest',themeVariables:{taskBkgColor:'#123abc'}}});
  assert.equal(themed.width,plain.width);
  assert.equal(themed.height,plain.height);
  assert.match(themed.svg,/fill="#123abc"/);
  assert.deepEqual(render(schedule,{maxWidth,now}),plain);
}

// Alias text can contain whitespace. A class follows the whole entity.
const notes='erDiagram\n Note:::internal-link { string body }\n p["My page"]:::internal-link';
assert.deepEqual(render(notes),oracle(notes));
assert.deepEqual(render(notes,{links:false}),oracle(notes,{links:false}));
