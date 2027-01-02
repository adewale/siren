import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {loadSiren} from '@ade_oshineye/siren/factory';
import {render} from '@ade_oshineye/siren';
import {siren} from './runner.mjs';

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
for(const mime of ['application/wasm','application/octet-stream','Application/Wasm']){
  const response=new Response(bytes,{headers:{'content-type':mime}});
  const api=await loadSiren(Promise.resolve(response));
  assert.deepEqual(api.render(source),render(source));
}
await assert.rejects(loadSiren(new Response(null,{status:404})),/HTTP 404/);
await assert.rejects(loadSiren(new Response('bad')),WebAssembly.CompileError);
console.log('Static compilation and both binary delivery paths passed');

// Ondine #16. Match SVG dimensions and omit responsive CSS for print.
const printSource='flowchart LR\n A[long label] --> B[long label] --> C[long label] --> D[long label]';
for(const directionBreakpoint of [200,1000]){
  const args=['--no-responsive','--max-width','400','--direction-breakpoint',String(directionBreakpoint)];
  const expected=render(printSource,{responsive:false,maxWidth:400,directionBreakpoint}).svg;
  assert.ok(!expected.includes('max-width:100%'));
  assert.equal(run(printSource,...args).stdout,expected);
  assert.equal(siren(printSource,...args,'--now','0'),expected);
}
for (const value of ['0','NaN','Infinity','invalid']){
  assert.equal(run(printSource,'--max-width',value).status,1);
  assert.equal(siren(printSource,'--max-width',value),null);
}

// The Node compiler reads the raw binary from disk and has the same model
// and option contract as the self-contained module.
{
  const node=await import('@ade_oshineye/siren/node');
  const {documents}=await import('./edits.mjs');
  const options={now:Date.UTC(2026,0,15,12)};
  for(const {id,source} of documents()){
    const expected=render(source,options);
    assert.deepEqual(node.render(source,options),expected,id);
    assert.deepEqual(node.render(node.parse(source),options),expected,id);
  }
  assert.throws(()=>node.render('info bad'),{code:'syntax'});
}
