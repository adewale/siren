import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const lock = JSON.parse(readFileSync('upstream.lock'));
export const checkout = process.env.PELE || '.cache/pele-' + lock.commit;
export function verifyCheckout() {
  const git = (...args) => execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
  if (git('rev-parse','HEAD') !== lock.commit) {
    throw Error('Wrong Pele checkout. Unset PELE or point it at ' + lock.commit);
  }
  // Commit alone does not prove we used the corresponding release.
  // Read the tracked manifest so an uncommitted version edit cannot pass.
  const manifest=JSON.parse(git('show','HEAD:package.json'));
  if(manifest.name!=='pele' || manifest.version!==lock.tag) {
    throw Error('Pele checkout and upstream.lock describe different releases');
  }
  const dirty = git('status','--porcelain','--untracked-files=all','--','package.json','src','scripts','tests');
  if (dirty) throw Error('Pele checkout contains local changes\n' + dirty);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--verify') verifyCheckout();
  else console.log(checkout);
}
