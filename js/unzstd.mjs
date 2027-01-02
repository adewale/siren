// Decode one trusted frame from tools/payload.mjs with the pinned zstddec
// module. The package's own wrapper is asynchronous and render() is not.
// Nothing keeps the instance, so its memory is released after the copy.
export function unzstd(frame, size, decoder) {
  const module = new WebAssembly.Module(decoder)
  const {exports: api} = new WebAssembly.Instance(module, {env: {emscripten_notify_memory_growth() {}}})
  // Allocate before taking a view because malloc can grow the memory.
  const source = api.malloc(frame.length)
  const target = api.malloc(size)
  if (!source || !target) throw new RangeError('Cannot allocate the module decoder')
  new Uint8Array(api.memory.buffer, source, frame.length).set(frame)
  if (api.ZSTD_decompress(target, size, source, frame.length) !== size) throw new Error('Invalid embedded module')
  return new Uint8Array(api.memory.buffer, target, size)
}
