// Shared browser and Node binding. No ambient WASI or filesystem imports.
export class SirenError extends Error {
  constructor(code, message, info={}) {
    super(message ?? (code==='unsupported-diagram' ? 'No diagram type detected for the given text.' : 'Siren: '+code));
    this.type=info.type ?? null;
    this.mermaidType=info.mermaidType ?? null;
    this.line=info.line ?? 0;
    this.column=info.column ?? 0;
    this.snippet=info.snippet ?? '';
    this.name = 'SirenError';
    this.code = code;
  }
}

// The Blood emitter escapes attributes with these four entities. Read only
// generated tags so a label containing the spelling of a link stays text.
function attribute(text) {
  return text.replace(/&(amp|lt|gt|quot);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"'})[key]);
}
function collectLinks(svg) {
  if (!svg.includes('<a ')) return [];
  const links=[], groups=[];
  for (const [tag] of svg.matchAll(/<g [^>]*>|<\/g>|<a [^>]*>/g)) {
    if (tag==='</g>') groups.pop();
    else if (tag.startsWith('<g ')) groups.push(tag.match(/ data-id="([^"]*)"/)?.[1] ?? groups.at(-1) ?? '');
    else {
      const href=attribute(tag.match(/ href="([^"]*)"/)[1]);
      links.push({id:attribute(groups.at(-1)??''),href,internal:href.startsWith('#')});
    }
  }
  return links;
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
    const limit=options.limit ?? 50000;
    if (text.length > limit) throw new SirenError('limit',`Diagram source is longer than the limit of ${limit} characters.`);
    let svg;
    try { svg=call('siren_render',text) }
    catch(e) {
      if(e instanceof SirenError && e.code==='syntax') Object.assign(e,detect(text));
      throw e;
    }
    if (options.links===false) {
      svg=svg.replace(/<\/?a\b[^>]*>/g,'')
        .replaceAll('class="pele-ticket" fill="var(--_c)"','class="pele-ticket" fill="var(--_m)"');
    }
    if (options.images===false) svg=svg.replace(/<image [^>]*\/>/g,'');
    if (options.responsive === false) svg = svg.replace('style="max-width:100%;height:auto;', 'style="');
    const outputLimit=options.outputLimit ?? 4000000;
    const kind=detect(text);
    if (svg.length > outputLimit) throw new SirenError('limit',`Diagram output is longer than the limit of ${outputLimit} characters.`,kind);
    const [,width,height] = svg.match(/ width="(\d+)" height="(\d+)"/);
    return {...kind,width:Number(width),height:Number(height),links:collectLinks(svg),svg};
  }
  return {render,detectType,supports};
}
