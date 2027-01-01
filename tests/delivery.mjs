import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {loadSiren} from '@adewale/siren/factory';
import {render} from '@adewale/siren';

const source='flowchart LR\nA-->B\nclick B "https://example.org"';
const dir=mkdtempSync('dist/delivery-');
const input=join(dir,'graph.mmd'), output=join(dir,'graph.svg');
const run=(input,...args)=>spawnSync(process.execPath,['js/compile.mjs',...args],{input,encoding:'utf8',timeout:15000});
assert.equal(run(source).stdout,render(source).svg);
assert.equal(run('info bad','-o',output).status,1);
assert.equal(existsSync(output),false);
writeFileSync(input,source);
assert.equal(run('','--no-links',input,'-o',output).status,0);
const expected=render(source,{links:false}).svg;
assert.equal(readFileSync(output,'utf8'),expected);
assert.equal(run('info','-o',output).status,1);
assert.equal(readFileSync(output,'utf8'),expected);

const bytes=readFileSync('dist/siren-web.wasm');
for(const mime of ['application/wasm','application/octet-stream']){
  const response=new Response(bytes,{headers:{'content-type':mime}});
  const api=await loadSiren(Promise.resolve(response));
  assert.deepEqual(api.render(source),render(source));
}
await assert.rejects(loadSiren(new Response(null,{status:404})),/HTTP 404/);
await assert.rejects(loadSiren(new Response('bad')),WebAssembly.CompileError);
console.log('Static compilation and both binary delivery paths passed');
