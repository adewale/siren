import {readFileSync,writeFileSync} from 'node:fs';
const pin=JSON.parse(readFileSync('upstream.lock'));
if (!/^\d+\.\d+\.\d+$/.test(pin.tag) || pin.tag !== JSON.parse(readFileSync('package.json')).devDependencies.pele)
  throw Error('npm oracle and upstream.lock must match');
writeFileSync('src/version.blood',`namespace siren

// Generated from upstream.lock by tools/regenerate-version.mjs
const PELE_VERSION: str = "${pin.tag}"
`);
