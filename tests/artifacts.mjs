import {readFileSync} from 'node:fs';
import {hash} from './contract.mjs';

export function artifacts() {
  const files=['siren','dist/siren-web.wasm','dist/siren.wasm','dist/index.js','dist/browser.js',
    'dist/node.js','js/siren.mjs','package-lock.json','tests/corpora/lock.json','upstream.lock'];
  return Object.fromEntries(files.map(name=>[name,hash(readFileSync(name))]));
}
