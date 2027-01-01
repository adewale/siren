// Validate the installed CLI's descriptor against the freshly generated
// binding even when building a tarball without the full browser test suite.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {lock} from './checkout.mjs';

export function verifyCapabilities({write=false,path='docs/data/model-capabilities.json'}={}) {
  const {commit}=lock;
  const binding=readFileSync('dist/model-syntax.js','utf8');
  assert.ok(binding.startsWith('// Public model syntax from '+commit+' '));
  const source=readFileSync('js/model-source.mjs','utf8');
  const families=JSON.parse(runInNewContext(binding+'\n'+source+'\nJSON.stringify(modelSyntax.all.map(modelDescriptor))'))
    .sort((a,b)=>a.type<b.type?-1:a.type>b.type?1:0);
  const data=JSON.stringify({commit,unsupportedEdit:'semantic',families},null,2)+'\n';
  if(write)writeFileSync(path,data);
  assert.equal(readFileSync(path,'utf8'),data,
    'Stale CLI capabilities. Review provider changes, then run node tools/model-binding.mjs --write-capabilities.');
  return families;
}
