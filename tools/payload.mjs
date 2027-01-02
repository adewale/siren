// A single trusted frame. The fallback reader works in synchronous workers
// and requires neither Node built-ins nor a second WebAssembly module.
import assert from 'node:assert/strict'
import {deflateRawSync} from 'node:zlib'
import {unpack} from '../js/unpack.mjs'

export function payload(bytes) {
  const packed = deflateRawSync(bytes, {level: 9})
  assert.ok(bytes.equals(unpack(packed, bytes.length)), 'Embedded WebAssembly changed during compression')
  return {
    SIREN_FRAME: JSON.stringify(packed.toString('base64')),
    SIREN_SIZE: String(bytes.length)
  }
}
