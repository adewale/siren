// Shared browser and Node binding. No ambient WASI or filesystem imports.
export class SirenError extends Error {
  constructor(code) {
    super('Siren: ' + code);
    this.name = 'SirenError';
    this.code = code;
  }
}

export function createSiren(bytes) {
  const module = bytes instanceof WebAssembly.Module ? bytes : new WebAssembly.Module(bytes);
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let instance;
  function call(symbol, text) {
    if (typeof text !== 'string') throw new TypeError('Expected Mermaid source text');
    if (text.length > 50000) throw new SirenError('limit');
    const src = encoder.encode(text);
    if (!instance) {
      const fresh = new WebAssembly.Instance(module).exports;
      fresh.__wasm_call_ctors?.();
      instance = fresh;
    }
    const api = instance;
    const size = Math.max(1,src.length);
    let capacity = symbol === 'siren_detect' ? 128 : 32768;
    let p = 0, q = 0;
    try {
      p = api.blood_alloc(size,16) >>> 0;
      if (!p) throw new RangeError('Cannot allocate input');
      new Uint8Array(api.memory.buffer,p,src.length).set(src);
      for (;;) {
        q = api.blood_alloc(capacity,16) >>> 0;
        if (!q) throw new RangeError('Cannot allocate output');
        const n = api[symbol](p,src.length,q,capacity);
        if (n < 0) throw new SirenError(({'-1':'unsupported-diagram','-2':'syntax','-3':'limit'})[n]);
        if (n <= capacity) return decoder.decode(new Uint8Array(api.memory.buffer,q,n));
        api.blood_free(q,capacity);
        q = 0;
        capacity = n;
      }
    } catch (error) {
      // A trapped Blood instance cannot be reused, even to call blood_free.
      if (error instanceof WebAssembly.RuntimeError) instance = undefined;
      throw error;
    } finally {
      if (instance) {
        // A trap during cleanup also invalidates the instance.
        instance = undefined;
        if (q) api.blood_free(q,capacity);
        if (p) api.blood_free(p,size);
        instance = api;
      }
    }
  }

  function detect(text) {
    const [type,mermaidType] = call('siren_detect',text).split('\t');
    return type ? {type,mermaidType} : null;
  }
  function detectType(text) {
    return detect(text)?.type ?? null;
  }
  function supports(text) {
    try { return detectType(text) !== null; }
    catch (error) {
      if (error instanceof SirenError || error instanceof TypeError) return false;
      throw error;
    }
  }
  function render(text, options = {}) {
    if (typeof text !== 'string') throw new TypeError('Expected Mermaid source text');
    if (text.length > (options.limit ?? 50000)) throw new SirenError('limit');
    let svg = call('siren_render',text);
    if (options.responsive === false) svg = svg.replace('style="max-width:100%;height:auto;', 'style="');
    if (svg.length > (options.outputLimit ?? 4000000)) throw new SirenError('limit');
    const [,width,height] = svg.match(/ width="(\d+)" height="(\d+)"/);
    return {...detect(text),width:Number(width),height:Number(height),links:[],svg};
  }
  return {render,detectType,supports};
}
