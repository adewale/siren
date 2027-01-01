import * as fc from 'fast-check';
import assert from 'node:assert/strict';
import {checkSvg,reference,siren} from './runner.mjs';
import './flow-syntax.mjs';

const seed = Number(process.env.SEED || 424242);
const numRuns = Number(process.env.RUNS || 100);
const label = fc.array(fc.constantFrom('Z','&','<','>',"'",'8','🌱','ญ','水','é'),{minLength:1,maxLength:16}).map(a=>a.join(''));
const values = fc.array(fc.integer({min:1,max:500}),{minLength:1,maxLength:12});

async function property(name,...args) {
  console.log(name,{seed,numRuns});
  await fc.assert(fc.property(...args), {seed,numRuns,verbose:true});
}
await property('pie rendering agrees byte for byte with Pele',values,fc.boolean(),(ns,show) => {
  const input = ['pie'+(show?' showData':''),...ns.map((n,i)=>`"slice${i}" : ${n}`)].join('\n');
  assert.equal(siren(input),reference(input).svg);
});
await property('info preserves inert plain titles across newline styles', label, name => {
  const input = 'info\ntitle '+name;
  const svg = siren(input);
  assert.equal(siren('%% test\r\n'+input.replaceAll('\n','\r\n')),svg);
  assert.ok(checkSvg(svg,'info').documentElement.textContent.includes(name));
});
await property('generated flowchart chains match Pele SVG and preserve node identity', values,fc.constantFrom('LR','RL','TD','BT'),(ns,direction) => {
  const input = ['flowchart '+direction,...ns.map((n,i)=>`id${i}["N${n}"] --> id${i+1}`)].join('\n');
  const svg = siren(input);
  assert.equal(siren(input),svg);
  assert.equal(svg,reference(input).svg);
  const ids = Array.from(checkSvg(svg,'flowchart').getElementsByTagName('g'))
    .filter(g=>g.getAttribute('class')?.split(' ').includes('pele-node'))
    .map(g=>g.getAttribute('data-id'));
  assert.deepEqual(ids.sort(),Array.from({length:ns.length+1},(_,i)=>'id'+i).sort());
});
await property('sequence messages survive source order and repeats',values,ns => {
  const input = ['sequenceDiagram',...ns.map(n=>'A->>B: msg'+n+'!')].join('\n');
  const doc = checkSvg(siren(input),'sequence');
  assert.deepEqual(doc.documentElement.textContent.match(/msg\d+!/g),ns.map(n=>'msg'+n+'!'));
});
await property('bad input never produces partial XML or a crash',fc.constantFrom('pie','info','flowchart LR','sequenceDiagram'),fc.string({maxLength:80}), (head,tail) => {
  const input = head+'\n'+tail;
  const svg = siren(input);
  if (svg !== null) checkSvg(svg,siren(input,'--detect').split('\t')[0]);
});
assert.equal(siren('info'+'🌏'.repeat(24999)),null);
await property('state transitions match Pele in all four directions',values,fc.constantFrom('LR','RL','TB','BT'),fc.boolean(),(ns,direction,labels) => {
  const transitions = ns.map((n,i)=>`N${i} --> N${i+1}` + (labels ? ': Go to '+n : ''));
  const input = ['stateDiagram-v2','direction '+direction,'[*] --> N0',...transitions,'N'+ns.length+' --> [*]'].join('\n');
  const svg = siren(input);
  assert.equal(svg,reference(input).svg);
  checkSvg(svg,'state');
});
await property('small parallel state regions match Pele',fc.constantFrom('LR','RL','TB','BT'),fc.integer({min:2,max:4}),(direction,n) => {
  const branches = Array.from({length:n},(_,i)=>`Fork --> S${i}\nS${i} --> Join`);
  const input = ['stateDiagram-v2','direction '+direction,'state Fork <<fork>>','state Join <<join>>','[*] --> Fork',...branches,'Join --> [*]'].join('\n');
  assert.equal(siren(input),reference(input).svg);
});

const classRelation = fc.constantFrom('--','-->','..>','<|--','..|>','--*','o--','*--','<--','<|--|>');
const entityRelation = fc.tuple(
  fc.constantFrom('||','}o','}|','o|'),
  fc.constantFrom('--','..'),
  fc.constantFrom('||','o{','|{','|o')
).map(parts => parts.join(''));
for (const kind of ['class','er']) {
  const relations = fc.array(kind === 'er' ? entityRelation : classRelation, {minLength:1,maxLength:8});
  await property(kind+' markers and cardinalities match Pele across orientations',relations,fc.constantFrom('LR','RL','TB','BT'),fc.boolean(),(edges,direction,cards) => {
    const marked = kind === 'class' && cards;
    const chain = edges.map((edge,i) => `S${i} ${marked?'"1" ':''}${edge} ${marked?'"*" ':''}S${i+1} : label${i}`);
    const input = [kind+'Diagram','direction '+direction,...chain].join('\n');
    const svg = siren(input);
    assert.equal(svg,reference(input).svg);
    checkSvg(svg,kind);
  });
}


// A declaration can be superseded, can span more than one validation
// step, or can resolve at EOF. Rendering tracks each actor separately.
for (const events of [
  "create participant A\ncreate participant B\nC->>B: only B",
  "participant A\nparticipant B\ndestroy A\ndestroy B\nC->>B: only B",
  "participant A\nparticipant B\ndestroy A\ndestroy B\nA->>B: both",
  "participant A\nparticipant B\ndestroy A\nA->>B: one\ndestroy A\nB->>A: two",
  "participant A\nparticipant B\ndestroy A\nA->>B: one\ndestroy A",
  "participant A\ndestroy A\ncreate participant B\nA->>B: in\nC->>B: unrelated",
  "participant A\ndestroy A\ncreate participant B\nA->>B: in\nC->>A: to A",
  "create participant A",
  "create participant A\nA->>A: self",
  "participant A as Customer\nparticipant B as Customer\nA->>+B: Same\ndestroy B\nB-->>A: Same\nB->>A: Already gone",
]) {
  const input='sequenceDiagram\n'+events;
  let expected;
  try { expected=reference(input).svg }
  catch(e) {
    if(e.code!=='semantic') throw e;
    expected=null;
  }
  assert.equal(siren(input),expected,input);
}
