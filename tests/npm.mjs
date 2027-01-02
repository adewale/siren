// Pack once, install offline and exercise the public import in a clean project.
// Save the exact artifact for the Pages build and any later registry release.
import assert from 'node:assert/strict'
import {execFileSync, spawnSync} from 'node:child_process'
import {copyFileSync, readFileSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {gzipSync, zstdDecompressSync} from 'node:zlib'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {withInstalled} from '../tools/installed.mjs'

const families = JSON.parse(readFileSync('tests/families.json', 'utf8'))

function checkContents({archive, root, manifest}) {
  assert.deepEqual(archive.files.map(file => file.path).sort(), [
    'LICENSE', 'LICENSE.blood.txt', 'LICENSE.pele', 'LICENSE.zstddec', 'README.md', 'UNICODE-LICENSE.txt',
    'dist/index.js', 'js/index.d.ts', 'package.json'
  ])
  assert.deepEqual(Object.keys(manifest.exports), ['.'])
  for (const key of ['bin', 'dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.equal(manifest[key], undefined, key)
  }
  for (const key of ['install', 'preinstall', 'postinstall']) assert.equal(manifest.scripts[key], undefined)
  const esm = readFileSync(join(root, 'dist/index.js'), 'utf8')
  const frames = esm.match(/[a-zA-Z0-9+/=]{10000,}/g)
  assert.equal(frames?.length, 2, 'Expected one embedded module and its decoder')
  frames.sort((a, b) => b.length - a.length)
  const wasm = zstdDecompressSync(Buffer.from(frames[0], 'base64'))
  assert.ok(wasm.equals(readFileSync('dist/siren-web.wasm')), 'Packed WASM differs from the checked Blood binary')
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm)),
    [{module: 'env', name: 'siren_write', kind: 'function'}])
  console.log('Portable ESM', Buffer.byteLength(esm), 'bytes, gzip', gzipSync(esm).length, 'bytes')
}

function typecheck(cwd) {
  const code = `
    import {render, detectType, SirenError, type RenderResult, type RenderOptions} from '@ade_oshineye/siren'
    const options: RenderOptions = {maxWidth: 800, maxEdges: 2, responsive: false, now: 0}
    const graph: RenderResult = render('flowchart LR\\nA --> B', options)
    const family: string | null = detectType('pie')
    const test: number = graph.width + graph.height
    function explain(e: unknown): string {
      return e instanceof SirenError ? e.code + ' at ' + e.line + ', ' + e.column : String(e)
    }
    // @ts-expect-error source is the only supported render input
    render(graph)
    // @ts-expect-error limits must be numbers
    render('pie', {maxEdges: '1'})
  `
  for (const [file, lib, extra] of [
    ['headless.mts', 'es2022', '// @ts-expect-error no DOM globals\ndocument.body'],
    ['browser.mts', 'es2022,dom', 'document.createElement("img").width = graph.width']
  ]) {
    writeFileSync(join(cwd, file), code + '\n' + extra)
    execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'),
      '--strict', '--noEmit', '--target', 'es2022', '--module', 'nodenext', '--lib', lib, file],
      {cwd, stdio: 'inherit'})
  }
}

async function browserConsumer(cwd) {
  const result = await build({absWorkingDir: cwd, entryPoints: ['consumer.mjs'], bundle: true,
    write: false, format: 'esm', platform: 'browser', target: 'es2022', metafile: true})
  assert.deepEqual(Object.keys(result.metafile.inputs).sort(),
    ['consumer.mjs', 'node_modules/@ade_oshineye/siren/dist/index.js'])
  assert.deepEqual(Object.values(result.metafile.outputs)[0].imports, [])
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'})
  try {
    const page = await browser.newPage({offline: true})
    return await page.evaluate(async ({code, families}) => {
      const url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}))
      try {
        const consumer = await import(url)
        return consumer.exercise(families)
      } finally {
        URL.revokeObjectURL(url)
      }
    }, {code: result.outputFiles[0].text, families})
  } finally {
    await browser.close()
  }
}

await withInstalled(async install => {
  const {archive, cwd} = install
  checkContents(install)
  typecheck(cwd)
  copyFileSync('tests/npm-consumer.mjs', join(cwd, 'consumer.mjs'))
  writeFileSync(join(cwd, 'run.mjs'),
    `import {exercise} from './consumer.mjs'\nconsole.log(JSON.stringify(exercise(${JSON.stringify(families)})))`)
  const run = (command, ...args) => JSON.parse(execFileSync(command, [...args, 'run.mjs'],
    {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']}))
  const node = run(process.execPath)
  const bun = process.env.BUN || 'bun'
  if (spawnSync(bun, ['--version']).status === 0) {
    assert.deepEqual(run(bun, '--no-install'), node)
    console.log('Bun', execFileSync(bun, ['--version'], {encoding: 'utf8'}).trim(), 'matches Node')
  } else if (process.env.BUN || process.argv.includes('--bun')) {
    throw Error('Bun unavailable. Point BUN at the executable.')
  } else console.warn('Bun unavailable. Pass --bun to require it for a release check.')
  assert.deepEqual(await browserConsumer(cwd), node)
  copyFileSync(join(cwd, archive.filename), join('dist', archive.filename))
  writeFileSync(join('dist', archive.filename + '.sha256'), archive.sha256 + '  ' + archive.filename + '\n')
  console.log('Packed Node, strict TypeScript and offline browser consumers passed for all 33 families')
})
