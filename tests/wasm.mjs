import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {siren} from './runner.mjs';
import {streamHost} from './wasi-host.mjs';

streamHost(readFileSync('dist/siren.wasm'),draw=>{
  for(const source of ['info','pie\n"A": 5\n"B": 9','flowchart LR\n a[Earth] --> b[🌏]', 'sequenceDiagram\nA->>B: Coffee?']) {
    assert.equal(draw(source),siren(source));
  }
  assert.equal(draw('unknown diagram'),null);
  assert.equal(draw('info'),siren('info'));
});
