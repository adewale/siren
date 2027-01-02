import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import {observe,request,trace,verifyTrace} from './observations.mjs';

const input=request({id:'sample',source:'flowchart LR\nA[First] --> B[Last]'});
const [expected]=observe(pele,[input]);
const control=trace(input,expected,expected);

test('self comparison detects one changed label separately from a byte-only change',()=>{
  assert.deepEqual(control.differences,[]);
  for (const [replacement,fields] of [['Final',['labelHash','svg','normalized']],['First ',['labelHash','svg','normalized']]]) {
    const altered=structuredClone(expected);
    altered.result.svg=altered.result.svg.replace('First',replacement);
    assert.deepEqual(trace(input,expected,altered).differences,fields);
  }
  const renamed=structuredClone(expected);
  renamed.result.svg=renamed.result.svg.replaceAll('pele','siren');
  assert.deepEqual(trace(input,expected,renamed).differences,['svg']);
  const altered=structuredClone(expected);
  altered.result.svg=altered.result.svg.replace('</svg>',' </svg>');
  assert.deepEqual(trace(input,expected,altered).differences,['svg','normalized']);
});

test('missing calls, stale comparisons and unsafe SVG are fatal',()=>{
  assert.throws(()=>verifyTrace([input],[]));
  assert.throws(()=>verifyTrace([input],[{...control,siren:{...control.siren,svg:'wrong'}}]));
  const bad=structuredClone(expected);
  bad.result.svg=bad.result.svg.replace('</svg>','<script/></svg>');
  assert.throws(()=>trace(input,expected,bad));
});

test('literal replacement characters and branded user labels survive normalization',()=>{
  const label=structuredClone(expected);
  label.result.svg=label.result.svg.replace('First','author class="siren-label"\uFFFD');
  const other=structuredClone(label);
  other.result.svg=other.result.svg.replace('siren-label','pele-label');
  assert.deepEqual(trace(input,label,other).differences,['labelHash','svg','normalized']);
});
