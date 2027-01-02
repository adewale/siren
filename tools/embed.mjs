// Lower the portable Blood adapter to a single self-contained browser module.
// Neither the checkout nor the host needs a separate binary at runtime.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {payload} from './payload.mjs'

const bytes = readFileSync('dist/siren-web.wasm')
const wasm = new WebAssembly.Module(bytes)
assert.deepEqual(WebAssembly.Module.imports(wasm), [
  {module: 'env', name: 'siren_write', kind: 'function'}
])
const symbols = WebAssembly.Module.exports(wasm).map(e => e.name)
for (const name of ['memory', 'blood_alloc', 'blood_free', 'siren_render', 'siren_detect']) {
  assert.ok(symbols.includes(name), 'Missing Blood export ' + name)
}

const {metafile} = await build({
  entryPoints: ['js/siren.mjs'],
  outfile: 'dist/index.js',
  define: payload(bytes),
  bundle: true,
  banner: {js: '/*! Includes zstddec (MIT) and Zstandard (BSD-3-Clause). See LICENSE.zstddec. */'},
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  metafile: true
})
assert.deepEqual(Object.keys(metafile.inputs).sort(), ['js/siren.mjs', 'js/unpack.mjs', 'js/unzstd.mjs'])
assert.deepEqual(metafile.outputs['dist/index.js'].imports, [])
