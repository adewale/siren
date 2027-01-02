// Both release checks and the editor use a real installation outside the
// checkout. A local package self-reference must never satisfy the import.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempDisposableSync, readFileSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export function installArchive(cwd, run) {
  writeFileSync(join(cwd, 'package.json'), '{"private":true,"type":"module"}')
  const [archive] = JSON.parse(run('npm', ['pack', process.cwd(), '--offline', '--ignore-scripts', '--json']))
  const path = join(cwd, archive.filename)
  const bytes = readFileSync(path)
  if (process.env.SIREN_TARBALL) {
    const supplied = readFileSync(process.env.SIREN_TARBALL)
    assert.ok(bytes.equals(supplied), 'SIREN_TARBALL differs from the checked build')
    writeFileSync(path, supplied)
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  console.log(archive.filename, 'SHA-256', sha256)
  run('npm', ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', './' + archive.filename])
  return {...archive, sha256}
}

export async function withInstalled(check) {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'siren-install-'))
  try {
    const cwd = temp.path
    const archive = installArchive(cwd, (cmd, args) => execFileSync(cmd, args, {cwd, encoding: 'utf8'}))
    const root = join(cwd, 'node_modules', archive.name)
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    assert.equal(manifest.name, '@ade_oshineye/siren')
    assert.equal(manifest.version, archive.version)
    return await check({archive, cwd, root, manifest})
  } finally {
    temp.remove()
  }
}
