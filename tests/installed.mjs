// Install a sealed archive from disk when supplied. Refuse any mismatch
// with the current checkout before npm or Bun sees the candidate.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function installArchive(cwd,run) {
  writeFileSync(join(cwd,'package.json'),'{"private":true,"type":"module"}');
  const [archive]=JSON.parse(run('npm',['pack',process.cwd(),'--ignore-scripts','--json']));
  const path=join(cwd,archive.filename);
  const bytes=readFileSync(path);
  if(process.env.SIREN_TARBALL){
    const supplied=readFileSync(process.env.SIREN_TARBALL);
    assert.ok(bytes.equals(supplied),'SIREN_TARBALL differs from the checked build');
    writeFileSync(path,supplied);
  }
  const sha256=createHash('sha256').update(bytes).digest('hex');
  console.error(archive.filename,'SHA-256',sha256);
  run('npm',['install','--offline','--ignore-scripts','--no-audit','--no-fund','./'+archive.filename]);
  return {...archive,sha256};
}
