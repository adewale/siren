// Resolve the actual immutable files named in this wrapper without
// importing them, which would warm up the code under measurement.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';

export function addonAssets(){
  const js=readFileSync('dist/native.js','utf8');
  const assets={};
  for(const [,name,digest,kind] of js.matchAll(/['"]\.\/(siren-([a-f0-9]{64})\.(node|wasm))['"]/g)){
    const file='dist/'+name;
    assert.equal(hash(readFileSync(file)),digest);
    assets[kind]={file,digest};
  }
  assert.deepEqual(Object.keys(assets).sort(),['node','wasm']);
  assert.equal(assets.wasm.digest,hash(readFileSync('dist/siren-web.wasm')),'Rebuild the local addon');
  return assets;
}
