// Resolve from the installed package, even when run in a consumer's project.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const file=name=>new URL('../'+name,import.meta.url);
const read=name=>readFileSync(file(name),'utf8');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');

export function editorPage(draft=null) {
  const examples=['review','cache','power'].map(name=>read('docs/examples/'+name+'.mmd'));
  const notices=['LICENSE','LICENSE.pele','LICENSE.blood.txt','UNICODE-LICENSE.txt','LICENSE.zstddec'];
  const fields={
    sources:json(examples),
    draft:json(draft),
    module:'data:text/javascript;base64,'+readFileSync(file('dist/index.js')).toString('base64'),
    notices:notices.map(name=>name+'\n\n'+read(name)).join('\n\n').replaceAll('&','&amp;').replaceAll('<','&lt;')
  };
  // Replace the template once. Mermaid source can itself contain a marker,
  // a closing script tag, or a dollar substitution such as $&.
  const remaining=new Set(Object.keys(fields));
  const page=read('tools/offline.html').replace(/@@(\w+)@@/g,(_,key)=>{
    assert.ok(remaining.delete(key),'Unexpected or repeated editor field '+key);
    return fields[key];
  });
  assert.equal(remaining.size,0,'Missing editor field');
  return page;
}

if(import.meta.main){
  writeFileSync(file('dist/siren.html'),editorPage());
  console.log('Open dist/siren.html in a browser. The module, examples and notices are embedded.');
}
