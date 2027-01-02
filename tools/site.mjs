// Build the editor from a packed installation. Hashed local assets work
// from the project subpath and avoid a network fetch for the WASM binary.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {basename, join, resolve} from 'node:path'
import {page} from '../site/page.mjs'
import {withInstalled} from './installed.mjs'

if (!existsSync('dist/index.js')) throw Error('Run npm run build:web first')
const outdir = resolve('dist/site')
rmSync(outdir, {recursive: true, force: true})
mkdirSync(outdir, {recursive: true})
const packages = new Set(['lucide'])
async function bundle(entry, define = {}, directory = process.cwd()) {
  const {metafile} = await build({
    absWorkingDir: directory, entryPoints: [entry], outdir, define, bundle: true,
    minify: true, format: 'esm', target: 'es2022', legalComments: 'none',
    metafile: true, entryNames: '[name]-[hash]', assetNames: '[name]-[hash]',
    loader: {'.woff2': 'file'}
  })
  const inputs = Object.keys(metafile.inputs)
  const [path, output] = Object.entries(metafile.outputs).find(([, output]) => output.entryPoint === entry)
  if (entry === 'worker.js') {
    assert.deepEqual(inputs.sort(), ['node_modules/@ade_oshineye/siren/dist/index.js', 'worker.js'])
    assert.deepEqual(output.imports, [])
  } else {
    for (const input of inputs) {
      const name = input.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]
      if (name) packages.add(name)
    }
  }
  return './' + basename(path)
}

const notice = (title, file) => title + '\n' + '='.repeat(title.length) + '\n\n' + readFileSync(file, 'utf8').trim() + '\n'
const notices = []
const {worker, version} = await withInstalled(async ({archive, cwd, root}) => {
  copyFileSync('site/worker.js', join(cwd, 'worker.js'))
  const worker = await bundle('worker.js', {}, cwd)
  notices.push(archive.name + '@' + archive.version + '\nArchive SHA-256 ' + archive.sha256)
  for (const file of ['LICENSE', 'LICENSE.pele', 'LICENSE.blood.txt', 'LICENSE.zstddec', 'UNICODE-LICENSE.txt']) {
    notices.push(notice(file, join(root, file)))
  }
  return {worker, version: archive.version}
})
const script = await bundle('site/editor.js', {SIREN_WORKER_URL: JSON.stringify(worker)})
const style = await bundle('site/style.css')
copyFileSync('site/favicon.svg', outdir + '/favicon.svg')
writeFileSync(outdir + '/index.html', page({script, style, favicon: './favicon.svg', version}))
writeFileSync(outdir + '/.nojekyll', '')

for (const name of [...packages].sort()) {
  const dir = 'node_modules/' + name + '/'
  const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].find(file => existsSync(dir + file))
  if (!file) throw Error('Missing license for ' + name)
  notices.push(notice(name + ' ' + JSON.parse(readFileSync(dir + 'package.json')).version, dir + file))
}
writeFileSync(outdir + '/licenses.txt', notices.join('\n\n'))
console.log('Built the editor in', outdir, 'with', packages.size, 'third-party packages')
