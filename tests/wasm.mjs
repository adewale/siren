import {WASI} from 'node:wasi';
import {readFileSync,writeFileSync,mkdtempSync,openSync,closeSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {siren} from './runner.mjs';

const mod=await WebAssembly.compile(readFileSync('dist/siren.wasm'));
const dir=mkdtempSync(join(tmpdir(),'siren-'));
const input=join(dir,'input'), output=join(dir,'output');
try {
  for(const source of ['info','pie\n"A": 5\n"B": 9','flowchart LR\n a[Earth] --> b[🌏]', 'sequenceDiagram\nA->>B: Coffee?']) {
    writeFileSync(input,source);
    const stdin=openSync(input,'r'),stdout=openSync(output,'w');
    try {
      const wasi=new WASI({version:'preview1',stdin,stdout});
      const instance=await WebAssembly.instantiate(mod,wasi.getImportObject());
      assert.equal(wasi.start(instance),0);
    } finally {closeSync(stdin);closeSync(stdout)}
    assert.equal(readFileSync(output,'utf8'),siren(source));
  }
} finally {rmSync(dir,{recursive:true})}
