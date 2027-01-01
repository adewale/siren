// Run with node tests/subset.mjs after installing the pinned toolchain.
// Build outside dist, then import only the single artifact, as a data URL.
import assert from 'node:assert/strict';
import {mkdtempDisposableSync,readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import * as pele from 'pele';
import {buildSubset} from '../tools/subset.mjs';

const fixtures={
  pie:'pie showData\n  title Seasons\n  "Summer" : 40\n  "Autumn" : 15',
  flowchart:'flowchart LR\nA[Start] --> B[Finish]',
  sequence:'sequenceDiagram\nA->>B: Hello',
};
const bytes=data=>({raw:data.length,gzip:gzipSync(data,{level:9}).length});
const upstream=bytes(readFileSync('node_modules/pele/dist/pele.js'));

async function compare(types,dir) {
  const artifact=buildSubset(types,dir);
  assert.deepEqual(readdirSync(dir),['index.js']);
  const source=readFileSync(artifact);
  const api=await import('data:text/javascript;base64,'+source.toString('base64'));
  for(const [type,text] of Object.entries(fixtures)) {
    const included=types.includes(type);
    assert.equal(api.detectType(text),type);
    assert.equal(api.registered(type),included);
    assert.equal(api.supports(text),included);
    if(!included) {
      for(const run of [api.parse,api.render]) assert.throws(()=>run(text),{code:'unsupported-diagram'});
      continue;
    }
    for(const options of [{},{fontSize:20,padding:14,maxWidth:180}]) {
      const expected=pele.render(text,options);
      assert.equal(api.render(text,options).svg,expected.svg);
      assert.equal(api.render(api.parse(text),options).svg,expected.svg);
    }
  }
  // Compare both releases intact as well as Pele's equivalent selective
  // entry points, so a smaller bundled subset is never mistaken for a win
  // over Pele bundled with exactly the same diagram types.
  const entry=types.map(type=>"import "+type+" from 'pele/diagrams/"+type+"';").join('\n')+
    "\nimport {register} from 'pele/core'; register("+types.join(',')+"); export * from 'pele/core';";
  const {outputFiles}=await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,
    format:'esm',platform:'browser',target:'es2022',minify:true,write:false});
  const siren=bytes(source);
  console.log(types.join('+'),{siren,peleSelected:bytes(outputFiles[0].contents),peleFull:upstream});
  return siren;
}

const work=mkdtempDisposableSync(join(tmpdir(),'siren-subset-test-'));
try {
  assert.throws(()=>buildSubset([],work.path),/Usage:/);
  const pie=await compare(['pie'],work.path);
  const previous=readFileSync(join(work.path,'index.js'));
  assert.throws(()=>buildSubset(['pie','unknown'],work.path),/Unknown diagram type/);
  assert.ok(previous.equals(readFileSync(join(work.path,'index.js'))));
  const both=await compare(['flowchart','pie'],work.path);
  assert.ok(pie.raw<both.raw && pie.gzip<both.gzip);
  assert.ok(pie.raw<upstream.raw && pie.gzip<upstream.gzip);
} finally {
  work.remove();
}
