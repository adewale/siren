import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { streamHost } from './wasi-host.mjs'
import { render, detectType } from '../dist/index.js'

const samples = JSON.parse(readFileSync('tests/families.json'))
const cli = (...args) => execFileSync('dist/siren', args, {encoding:'utf8'})
const capabilities = JSON.parse(cli('capabilities', '--json'))
assert.deepEqual(capabilities.families.map(f => f.type).sort(), Object.keys(samples).sort())
streamHost(readFileSync('dist/siren.wasm'), wasi => {
  for (const [kind,input] of Object.entries(samples)) {
    assert.equal(detectType(input), kind)
    const result = render(input)
    assert.equal(result.type, kind)
    assert.ok(result.width > 0 && result.height > 0 && result.svg.startsWith('<svg'))
    const native = execFileSync('dist/siren', ['render', '-'], {input,encoding:'utf8'})
    assert.equal(native.trimEnd(), result.svg, kind + ' native')
    assert.equal(wasi(input), result.svg, kind + ' WASI')
  }
  for (const bad of ['unknown', 'flowchart LR\nA -->', 'pie\n"X": -1', 'sequenceDiagram\na->>Actor: Ping', 'sequenceDiagram\na->>EnD: Ping']) {
    assert.equal(wasi(bad), null)
  }
})
console.log(Object.keys(samples).length, 'families match across native CLI, WASI and embedded WebAssembly')
