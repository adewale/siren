// tools/embed.mjs supplies a single compressed Blood module. No I/O, clock,
// canvas or JS parser is involved in a draw, including inside a Web Worker.
import {unpack} from './unpack.mjs'
import {unzstd} from './unzstd.mjs'

function base64(frame) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(frame)
  const raw = atob(frame)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

function compile() {
  const decoder = unpack(base64(SIREN_DECODER), SIREN_DECODER_SIZE)
  return new WebAssembly.Module(unzstd(base64(SIREN_FRAME), SIREN_SIZE, decoder))
}

export class SirenError extends Error {
  constructor(diagnostic) {
    super(diagnostic.message)
    this.name = 'SirenError'
    this.code = diagnostic.code
    this.line = diagnostic.line
    this.column = diagnostic.column
    this.location = diagnostic.location
    this.resource = diagnostic.resource
    this.limit = diagnostic.limit
  }
}

let module, instance
function instantiate() {
  module ??= compile()
  const decoder = new TextDecoder('utf-8', {fatal: true})
  let result
  // Each slice is borrowed only until this synchronous import returns.
  // Reacquire the view every time because Blood can grow its memory.
  function siren_write(field, pointer, length) {
    const bytes = new Uint8Array(api.memory.buffer, pointer >>> 0, length >>> 0)
    result[field] = decoder.decode(bytes)
    return 0
  }
  const api = new WebAssembly.Instance(module, {env: {siren_write}}).exports
  api.__wasm_call_ctors?.()
  const encoder = new TextEncoder()
  return (operation, text, args) => {
    const input = encoder.encode(text)
    const capacity = Math.max(1, input.length)
    const pointer = api.blood_alloc(capacity, 16) >>> 0
    if (!pointer) throw new RangeError('Cannot allocate Siren input')
    result = []
    new Uint8Array(api.memory.buffer, pointer, input.length).set(input)
    const status = api[operation](pointer, input.length, ...args)
    api.blood_free(pointer, capacity)
    const fields = result
    result = undefined
    return {status, fields}
  }
}

function call(operation, text, args = []) {
  if (typeof text !== 'string') throw new TypeError('Expected Mermaid source text')
  instance ??= instantiate()
  try {
    return instance(operation, text, args)
  } catch (error) {
    // Never call even the allocator on an instance unwound by a trap.
    instance = undefined
    throw error
  }
}

export function detectType(source) {
  const {status, fields} = call('siren_detect', source)
  return status === 0 ? fields[1] : null
}

export function supports(source) {
  return detectType(source) !== null
}

function number(key, value, fallback) {
  if (value === undefined) return fallback
  if (!Number.isFinite(value)) throw new TypeError(key + ' must be a finite number')
  return value
}

function quota(key, value, fallback, max = 0x7fffffff) {
  if (value === undefined) return fallback
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new RangeError(key + ' must be an integer between 0 and ' + max)
  }
  return value
}

function flag(key, value, fallback) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw new TypeError(key + ' must be a boolean')
  return Number(value)
}

// Read dimensions from the SVG root produced by Blood. A nested element's
// size cannot supply a missing root dimension.
function dimension(root, name) {
  const prefix = ' ' + name + '="'
  const start = root.indexOf(prefix)
  if (start >= 0) {
    const from = start + prefix.length
    const value = Number(root.slice(from, root.indexOf('"', from)))
    if (Number.isFinite(value) && value > 0) return value
  }
  throw new Error('Missing SVG ' + name)
}

export function render(source, options = {}) {
  // Evaluate all caller-owned options before entering WASM. Getters can
  // start another render, but they cannot re-enter a live Blood request.
  const {status, fields: [diagnostic, type, mermaidType, svg]} = call('siren_render', source, [
    number('fontSize', options.fontSize, 16),
    number('padding', options.padding, -1),
    number('maxWidth', options.maxWidth, 0),
    flag('autoDirection', options.autoDirection, 0),
    number('now', options.now, 0) / 1000,
    flag('responsive', options.responsive, 1),
    flag('links', options.links, 1),
    flag('images', options.images, 1),
    quota('limit', options.limit, 50000),
    quota('outputLimit', options.outputLimit, 4000000),
    quota('maxEdges', options.maxEdges, 5000),
    quota('maxLayout', options.maxLayout, -1, Number.MAX_SAFE_INTEGER),
    quota('maxRouting', options.maxRouting, -1, Number.MAX_SAFE_INTEGER)
  ])
  if (status === 1 && diagnostic) throw new SirenError(JSON.parse(diagnostic))
  if (status !== 0 || !type || !mermaidType || !svg) throw new Error('Invalid Siren render result')
  const root = svg.slice(0, svg.indexOf('>'))
  return {type, mermaidType, svg, width: dimension(root, 'width'), height: dimension(root, 'height')}
}
