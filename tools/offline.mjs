// Build a portable page from exactly the same module as the npm browser entry.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const read=file=>readFileSync(file,'utf8');
const examples=['review','cache','power'].map(name=>read('docs/examples/'+name+'.mmd'));
const notices=['LICENSE','LICENSE.pele','LICENSE.blood.txt','UNICODE-LICENSE.txt','LICENSE.zstddec'];
const data={
  sources:JSON.stringify(examples).replaceAll('<','\\u003c'),
  module:'data:text/javascript;base64,'+readFileSync('dist/index.js').toString('base64'),
  notices:notices.map(name=>name+'\n\n'+read(name)).join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;')
};
let page=read('tools/offline.html');
for(const [key,value] of Object.entries(data)){
  const marker='@@'+key+'@@';
  assert.equal(page.split(marker).length,2,key);
  page=page.replace(marker,()=>value);
}
writeFileSync('dist/siren.html',page);
console.log('Open dist/siren.html in a browser. The module, examples and notices are embedded.');
