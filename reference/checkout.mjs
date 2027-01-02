import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const pin = JSON.parse(readFileSync(new URL('upstream.lock', import.meta.url)));
export const checkout = resolve(process.env.PELE || resolve(root, '.cache/pele-' + pin.commit));
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], {encoding:'utf8'}).trim();

export function verify() {
  assert.equal(git('rev-parse','HEAD'), pin.commit, 'Wrong Pele checkout');
  const manifest = JSON.parse(git('show','HEAD:package.json'));
  assert.equal(manifest.name,'pele');
  assert.equal(manifest.version, pin.tag);
  assert.equal(git('status','--porcelain','--untracked-files=all','--','tests/corpus'), '', 'Dirty Pele corpus');
  assert.equal(JSON.parse(readFileSync(new URL('node_modules/pele/package.json',import.meta.url))).version, pin.tag);
}

// Only this explicit command acquires reference sources. Never regenerate
// product files when downloading or checking a reference.
if (import.meta.main) {
  if (!existsSync(checkout)) {
    mkdirSync(dirname(checkout),{recursive:true});
    execFileSync('git',['clone','--depth=1','--branch',pin.tag,pin.repository,checkout],{stdio:'inherit'});
  }
  verify();
  console.log('Verified pinned Pele documentation in',checkout);
}
