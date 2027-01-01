// Growth limits on deliverables. The public 267 KiB gzip target is tracked
// separately and remains unmet. Updating a ceiling requires a size review.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const ceilings={
  'index.js':[1500,950],
  'browser.js':[390,135],
  'node.js':[390,135],
  'siren-web.wasm':[2400,950],
};
for(const [file,[raw,gzip]] of Object.entries(ceilings)){
  const bytes=readFileSync('dist/'+file);
  if(file.endsWith('.js'))assert.ok(bytes.every(b=>b<128),file+' contains non-ASCII source');
  const zipped=gzipSync(bytes,{level:9}).length;
  console.log(file,bytes.length,'raw',zipped,'gzip-9');
  assert.ok(bytes.length<=raw*1024 && zipped<=gzip*1024,file+' exceeds its reviewed growth limit');
}
