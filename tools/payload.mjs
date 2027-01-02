// The Blood module is a Zstandard frame. Its small decoder is WebAssembly
// too, and travels as raw DEFLATE for the reader in js/unpack.mjs. Neither
// needs a Node built-in, so every host and worker takes the same path.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {constants, deflateRawSync, zstdCompressSync, zstdDecompressSync} from 'node:zlib'
import {unpack} from '../js/unpack.mjs'
import {unzstd} from '../js/unzstd.mjs'

// The lockfile pins the package. Fail the build if its format changes.
const source = new URL(import.meta.resolve('zstddec'))
const match = readFileSync(source, 'utf8').match(/^const wasm = "([A-Za-z0-9+/=]+)";$/m)
assert.ok(match, 'Review the zstddec WebAssembly export')
export const decoder = Buffer.from(match[1], 'base64')
assert.equal(readFileSync(new URL('../LICENSE.zstddec', import.meta.url), 'utf8'),
  readFileSync(new URL('../LICENSE', source), 'utf8'), 'LICENSE.zstddec is out of date')

export function payload(bytes) {
  const frame = zstdCompressSync(bytes, {params: {[constants.ZSTD_c_compressionLevel]: 19}})
  const packed = deflateRawSync(decoder, {level: 9})
  assert.ok(decoder.equals(unpack(packed, decoder.length)), 'Embedded decoder changed during compression')
  assert.ok(bytes.equals(zstdDecompressSync(frame)), 'Embedded WebAssembly changed during compression')
  assert.ok(bytes.equals(unzstd(frame, bytes.length, decoder)), 'The embedded decoder cannot read the module')
  return {
    SIREN_FRAME: JSON.stringify(frame.toString('base64')),
    SIREN_SIZE: String(bytes.length),
    SIREN_DECODER: JSON.stringify(packed.toString('base64')),
    SIREN_DECODER_SIZE: String(decoder.length)
  }
}
