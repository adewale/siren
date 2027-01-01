// Exercise the standalone renderer independently of the host grammar.
// Compare complete SVGs for accepted inputs and explicit rejection for the
// others. Unexpected errors in either implementation must fail the suite.
import assert from 'node:assert/strict';
import {reference, siren} from './runner.mjs';
import {render} from 'pele';
import {build} from 'esbuild';
import {join} from 'node:path';
import {checkout} from '../tools/checkout.mjs';

// The syntax probes include a supplementary-plane emoji. Hold measurement
// constant on both sides for that probe so we still compare every SVG byte.
// The release matrix independently compares unmodified Pele on every input.
const metrics=await build({entryPoints:[join(checkout,'src/text/measurer.ts')],
  format:'esm',platform:'node',bundle:true,write:false});
const {metricsMeasurer}=await import('data:text/javascript;base64,'+Buffer.from(metrics.outputFiles[0].contents).toString('base64'));
const emoji=/\p{Emoji_Presentation}/u;
const graphemes=new Intl.Segmenter('en',{granularity:'grapheme'});
const measurer={width(text,size,style){
  if(!emoji.test(text)) return metricsMeasurer.width(text,size,style);
  let width=0;
  for(const {segment} of graphemes.segment(text)) {
    width+=emoji.test(segment) ? size*1.29 : metricsMeasurer.width(segment,size,style);
  }
  return width;
}};

let accepted = 0, rejected = 0;
function compare(input) {
  let expected;
  try {
    expected = (emoji.test(input) ? render(input,{measurer}) : reference(input)).svg;
    accepted++;
  } catch (error) {
    if (error.name !== 'PeleError') throw error;
    expected = null;
    rejected++;
  }
  assert.equal(siren(input), expected, JSON.stringify(input));
}

// Each string crosses five different lexical contexts.
const labels = [
  "a@b", "a @b", "foo a@b", "first word @foo", "a\"b", "a[b", "a]b", "a{b", "a}b", "a|b",
  "a(b", "a)b", "\"|b|{ }\"", "a -- b", "a -> b", "a-->b", "🦕", "abc+", "<img src=\"a\">",
  "\"#\"", "\"a | b\"", "☃", "<a href=\"https://example.com\">docs</a>",
  "foo <a href=\"https://example.com\">docs</a>", "%", "&", "a & b", "\"a & b\"",
  "\"foo -- a\"", "\"foo == z\"", "\"foo | a\"", "a \"bc\"", "\"a\"b", "\"", "A {B}",
  "\"a\" \"b\"", "a \\ b", "a; b",
];
for (const s of labels) {
  for (const row of [
    'A[' + s + ']', 'A[/' + s + '/]', 'A -->|' + s + '| B', 'A -- ' + s + ' --> B',
    'subgraph ID[' + s + ']\nA\nend',
  ]) compare('flowchart TB\n' + row);
}
for (const command of [
  "click A \"_blank\"", "click A call go()", "click A call hello(\"x\")",
  "click A call hello(\"x\", \"y\") \"tip\"", "click A call hello() \"tip\"",
  "classDef x fill:#fff", "classDef x fill:rgb(255, 0, 0)",
  "style A font-family:\"Inter\",color:blue", "linkStyle default interpolate basis",
  "style A fill:url(#a)", "class A 🦕", "class A, B cool", "classDef default font-family:メイリオ",
  "click A href \"https://example.com\" \"tip\" _blank",
  "classDef x color:#fff,stroke-width:3px,stroke-dasharray: 5 5",
]) compare('flowchart TB\nA-->B\n' + command);

// Independent audit probes for split links, delimiters, callbacks and YAML.
for (const row of [
  "A -->|a\n b| B", "A -->|\"a\n b\"| B", "A -->|a| B", "A -->|\"foo|bar\"| B", "A -->|a-b| B",
  "A -->|x@y| B", "A -->|{foo}| B", "A -->|a[b]| B", "A -->|a\"b\"| B", "A -->| | B",
  "A -->|| B", "A -- \"foo\" --> B", "A -- \"foo --> bar\" --> B", "A -- \"foo\nbar\" --> B",
  "A -- foo\n bar --> B", "A -- foo|bar --> B", "A -- hey --> B", "A -- hi--> B",
  "A --. hi .-> B", "A -- x -- B", "A --> B --> C", "A -- C --> B & C", "A -- \"C\" --> B & C",
  "A -- \"C --> B & C", "A[\"foo]bar\"] --> B", "A[\"x\n y\"] --> B", "A[\"x \\\" y\"] --> B",
  "A[x(y)] --> B", "A[x {y}] --> B", "A[x|y] --> B", "A[x@y] --> B", "A[x y@z] --> B",
  "A[x y[ ] --> B", "A[] --> B", "A(\"\") --> B", "A(()) --> B", "A[B} --> C", "A{B] --> C",
  "A[/foo\\] --> C", "A[/foo/] --> C", "A[foo) --> C", "A[foo} --> C", "A([foo)]) --> C",
  "A[(foo)] --> C", "A((\"foo)\")) --> B", "A(\"foo)\") --> B", "A[\"foo\" \"bar\"] --> C",
  "A[\"foo\"bar] --> C", "A[\"foo\" ] --> C", "A[[foo]]] --> C",
  "A --> B\nclick A \"hi\" _blank", "A --> B\nclick A call foo(\"bar\") \"baz\"",
  "A --> B\nclick A call foo(\")\") \"baz\"", "A --> B\nclick A \"abc\" \"xyz\" bad",
  "A --> B\nclick A \"abc\" \"xyz\" _blank", "A --> B\nclick A href \"url\" \"tip\" _blank",
  "A --> B\nclassDef hot fill:#fff,color:#f00", "A --> B\nclassDef hot fill:#fff;color:#f00",
  "A --> B\nclassDef hot fill:\"red\"", "A --> B\nstyle A fill:rgb(1,2,3)",
  "A --> B\nstyle A fill:blue,stroke:red", "A --> B\nstyle A fill:\"rgb(1,2,3)\"",
  "A --> B\nstyle A fill:url(#grad)", "A --> B\nstyle A fill:#f00 %%ok",
  "A --> B\nlinkStyle 100 stroke:red", "A --> B\nlinkStyle default stroke:red",
  "A --> B\nclass A hot", "A --> B\nclass A,B hot", "A --> B\nclass A, B hot",
  "A --> B\nclass A foo_bar", "A --> B\nclass A foo-bar", "A --> B\ndirection XYZ",
  "subgraph A [brackets]\nX --> Y\nend", "subgraph A [\"test [ ]\"]\nX --> Y\nend",
  "subgraph Foo\nX --> Y", "subgraph Foo\nX --> Y\nend\nend",
  "A@{ label: \"name, after\", shape: rect }", "A@{ label: \"name } after\", shape: rect }",
  "A@{ label: \"name \\\" after\", shape: rect }", "A@{ label: 'name, after', shape: rect }",
  "A@{ label: \"bad\\q\", shape: rect }", "A@{ label: \"A\", label: \"B\" }",
  "A@{\n  label: \"abc\" # rest\n  shape: rect\n}",
  "A@{\n  foo: \n    child: ignored\n  label: \"yes\"\n}", "A@{\n label: A\nlabel: B\n}",
  "A@{shape: rect, label: \"a\" \"b\" }", "%%{init: {}}%%\nA --> B", "A --> B\n%%{init: {}}%%",
  "A --> B\n%% comment", "A --> B %% tail",
]) compare('flowchart TD\n' + row);
console.log('flowchart syntax differential', {accepted, rejected});
