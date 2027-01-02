// Exercise complete UTF-8 labels through the public JS/WASM boundary.
// This file also runs under Bun to exercise JavaScriptCore independently.
import {render} from '@ade_oshineye/siren';
import assert from 'node:assert/strict';

for(const text of ['📝','👩🏽‍💻','𠀀','𝄞','📝 & 🔀']) {
  const svg=render('flowchart LR\nA["'+text+'"]-->B').svg;
  assert.ok(svg.includes('>'+text.replace('&','&amp;')+'</text>'),text);
  assert.ok(!svg.includes('\ufffd'));
}
const svg=render('flowchart LR\nA["<s>old</s> new"] --> B["<u>under</u> and <del>gone</del>"]').svg;
for(const word of ['old','gone']) assert.ok(svg.includes('text-decoration="line-through">'+word+'</tspan>'));
assert.ok(svg.includes('text-decoration="underline">under</tspan>'));
const width=text=>render('flowchart LR\nA["'+text+'"]').width;
assert.ok(width('✅✅✅✅')>width('漢漢漢漢'));
assert.equal(width('👨🏽‍💻👨🏽‍💻👨🏽‍💻👨🏽‍💻'),width('✅✅✅✅'));
const sentence=render('flowchart TD\nA["主人读草稿后采纳（成为新版本）"]').svg;
assert.ok(sentence.includes('>主人读草稿后采纳</tspan>'));
assert.ok(sentence.includes('>（成为新版本）</tspan>'));
console.log('Unicode labels and inline text formatting passed');
