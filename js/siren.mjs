// Shared browser and Node binding. No ambient WASI or filesystem imports.
// The public error carries one-based UTF-16 coordinates in the original
// source. Preserve indentation and comments when constructing the caret.
export class PeleError extends Error {
  constructor(message,code='syntax',info={}) {
    super(message);
    this.name='PeleError';
    this.code=code;
    this.type=info.type ?? null;
    this.mermaidType=info.mermaidType ?? null;
    this.line=info.line ?? 0;
    this.column=info.column ?? 0;
    this.snippet=info.snippet ?? '';
  }
}

export class SirenError extends PeleError {
  constructor(code,message,info) {
    super(message ?? (code==='unsupported-diagram' ? 'No diagram type detected for the given text.' : 'Siren: '+code),code,info);
  }
}

function syntaxDiagnostic(source,kind) {
  const lines=source.split(/\r\n?|\n/);
  function located(i,offset,detail) {
    const snippet=lines[i]+'\n'+'-'.repeat(offset)+'^';
    const line=i+1;
    const message=detail ? 'Parse error on line '+line+':\n'+snippet+'\n'+detail :
      'Lexical error on line '+line+'. Unrecognized text.\n'+snippet;
    return new SirenError('syntax',message,{...kind,line,column:offset+1,snippet});
  }
  const body=[];
  let front=false,first=true;
  for(const [i,raw] of lines.entries()) {
    const line=raw.trim();
    if(!line || line.startsWith('%%')) continue;
    if(first && line==='---'){front=true;first=false;continue}
    first=false;
    if(front){if(line==='---') front=false;continue}
    body.push(i);
  }
  if(!body.length || !kind) return new SirenError('syntax',undefined,kind??{});
  const last=body.at(-1);
  const tail=lines[last].trimEnd();
  if(kind.type==='flowchart' && body.length>1 && /^\s*[xo]--/.test(lines[body[1]])) {
    // Mermaid reserves x-- and o-- as decorated edge starts.
    return located(body[0],lines[body[0]].trimEnd().length,"Expecting 'SEMI', 'NEWLINE', 'SPACE', got 'LINK'");
  }
  if(kind.type==='flowchart' && /(?:--+>|--+-|==+>|-\.+->)$/.test(tail)) {
    return located(last,tail.length,"Expecting 'NODE_STRING', got 'EOF'");
  }
  if(kind.type==='sequence'){
    for(const i of body){
      const token=lines[i].match(/--?>>?\s*(?=-x)/);
      if(token) return located(i,token.index+token[0].length,"Expecting 'ACTOR', got 'SOLID_CROSS'");
    }
  }
  if(kind.type==='sequence' && /^\s*[^:<>\s]+\s*--?>>?\s*[^:<>\s]+$/.test(tail)) {
    return located(last,tail.length,"Expecting 'TXT', got 'NEWLINE'");
  }
  if(kind.type==='info') {
    for(const i of body){
      const line=lines[i];
      if(i===body[0]){
        const prefix=line.match(/^\s*info\b\s*(?:showInfo\b\s*)?/);
        const at=prefix?.[0].length??line.search(/\S/);
        if(at<line.length) return located(i,at);
      } else if(!/^\s*(?:title\s|accTitle\s*:|accDescr\s*:|showInfo\b)/.test(line)) {
        return located(i,line.search(/\S/));
      }
    }
  }
  if(kind.type==='pie') {
    for(const i of body){
      const match=lines[i].match(/^\s*"([^"]*)"\s*:\s*(-(?:0|[1-9]\d*)(?:\.\d+)?)\s*$/);
      if(match && Number(match[2])<0) {
        const message='"'+match[1]+'" has invalid value: '+Number(match[2])+'. Negative values are not allowed in pie charts. All slice values must be >= 0.';
        return new SirenError('semantic',message,kind);
      }
    }
  }
  return new SirenError('syntax',undefined,kind);
}

// The Blood emitter escapes attributes with these four entities. Read only
// generated tags so a label containing the spelling of a link stays text.
function attribute(text) {
  return text.replace(/&(amp|lt|gt|quot);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"'})[key]);
}
function escapeAttribute(text) {
  return String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function permittedScheme(href,schemes) {
  const scheme=/^([a-z][a-z0-9+.-]*):/i.exec(attribute(href));
  return !scheme || !schemes || schemes.includes(scheme[1].toLowerCase());
}
// Blood emits double-quoted attributes with escaped values. Patch only
// generated element tokens, before trusted callback markup is inserted.
// Untouched ranges keep their byte representation and attribute order.
function attr(tag,key) {
  const start=tag.indexOf(' '+key+'="');
  if(start<0)return;
  const value=start+key.length+3;
  return tag.slice(value,tag.indexOf('"',value));
}
function projectSvg(svg,options,idPrefix,links,hasAnchors) {
  const groups=[],anchors=[];
  const rel=options.linkRel;
  const id=idPrefix===undefined?undefined:escapeAttribute(idPrefix);
  // Only links need the group stack. Even with links disabled a Kanban
  // ticket can change colour. Keep all rewrites on the full tokenizer.
  const simple=id===undefined && !hasAnchors && !svg.includes('class="pele-ticket"');
  let start=0,out='',pos=0;
  while((pos=svg.indexOf('<',pos))!==-1){
    const end=svg.indexOf('>',pos+1)+1;
    if(!end)throw Error('Unterminated SVG element');
    if(simple){
      // An image or unmatched </a> can still require rewriting. Preserve
      // tag boundaries, malformed-output errors and per-tag getter reads.
      const head=svg.charCodeAt(pos+1); // i (105), / (47), a (97)
      if(head!==105 && !(head===47 && svg.charCodeAt(pos+2)===97)){
        void options.links;
        pos=end;
        continue;
      }
    }
    const tag=svg.slice(pos,end);
    let next=tag;
    if(tag==='<g>' || tag.startsWith('<g ')){
      if(!tag.endsWith('/>'))groups.push(attr(tag,'data-id')??groups.at(-1)??'');
    }else if(tag==='</g>')groups.pop();
    else if(tag.startsWith('<a ')){
      const value=attr(tag,'href');
      const keep=options.links!==false && value!==undefined && permittedScheme(value,options.linkSchemes);
      anchors.push(keep);
      if(!keep)next='';
      else {
        links.push({id:attribute(groups.at(-1)??''),href:attribute(value),internal:attr(tag,'class')==='internal-link'});
        if(rel!=null)next=tag.replace(' rel="noopener"',()=>rel?' rel="'+escapeAttribute(rel)+'"':'');
      }
    }else if(tag==='</a>'){
      if(!anchors.pop())next='';
    }else if(tag.startsWith('<image ')){
      if(options.images===false || !permittedScheme(attr(tag,'href')??'',options.imageSchemes))next='';
    }else if(id!==undefined && (tag.startsWith('<svg ') || tag.startsWith('<title ') || tag.startsWith('<desc '))){
      for(const [key,role] of [['aria-labelledby','title'],['aria-describedby','desc'],['id','title'],['id','desc']]){
        if(attr(tag,key)==='pele-'+role)
          next=next.replace(' '+key+'="pele-'+role+'"',()=>' '+key+'="'+id+'-'+role+'"');
      }
    }
    if(options.links===false && tag.includes('class="pele-ticket"'))
      next=next.replace('fill="var(--_c)"','fill="var(--_m)"');
    if(next!==tag){out+=svg.slice(start,pos)+next;start=end}
    pos=end;
  }
  return start?out+svg.slice(start):svg;
}

// A negative result selects the same deterministic metrics as native and
// WASI. The host only measures text. It never receives Mermaid syntax and
// cannot control parse, layout or SVG generation.
let fontGeneration=0;
const observedFonts=new WeakSet();
function fontsChanged(){fontGeneration++}
// Pele src/svg/theme.ts. Resolve the same family list for measurement
// and SVG. Unknown CSS falls back to the generic face on both paths.
const FAMILY = String.raw`(?:"[^"'\\\n<>{}();:@]*"|'[^"'\\\n<>{}();:@]*'|[\p{L}\p{N}_-][\p{L}\p{N}_ .-]*)`;
const RE_FAMILIES = new RegExp(String.raw`^\s*${FAMILY}(?:\s*,\s*${FAMILY})*\s*$`, 'u');
function validFont(list) {return typeof list==='string' && RE_FAMILIES.test(list)}

// A FontFace can change its family, coverage or metrics without being
// removed or raising a loading event. Retain values, not mutable descriptors.
const faceFields=['family','style','weight','stretch','unicodeRange','variant',
  'featureSettings','variationSettings','display','ascentOverride','descentOverride',
  'lineGapOverride','sizeAdjust','status'];
function snapshotFaces(fonts) {
  const snapshot=[];
  for(const face of fonts){
    snapshot.push(face);
    for(const key of faceFields)snapshot.push(face[key]);
  }
  return snapshot;
}
// One controller per API, shared by the public grammar and its lazy drawing
// host. Charge retained string payloads in UTF-16 bytes. A layer may displace
// its own entries, never invalidate a live handle in another layer.
function createCache() {
  const layers=Object.create(null),resets=[];
  let requested=true,maxBytes=16*1024*1024,bytes=0;
  function layer(name){
    const counters=layers[name]={};
    function reset(){
      Object.assign(counters,{hits:0,misses:0,bypasses:0,entries:0,bytes:0,evictions:0});
    }
    reset();
    resets.push(reset);
    return {
      get entries(){return counters.entries},
      access(allowed,hit){
        if(!allowed)counters.bypasses++;
        else if(hit)counters.hits++;
        else counters.misses++;
      },
      fits(cost){return cache.enabled && bytes+cost<=maxBytes},
      add(cost){
        bytes+=cost;
        counters.bytes+=cost;
        counters.entries++;
      },
      drop(cost=counters.bytes,count=counters.entries){
        bytes-=cost;
        counters.bytes-=cost;
        counters.entries-=count;
        counters.evictions+=count;
      }
    };
  }
  function clearCache(){
    cache.version++;
    bytes=0;
    for(const reset of resets)reset();
  }
  function configureCache(options){
    if(!options || typeof options!=='object' || Array.isArray(options) ||
        Object.keys(options).some(key=>key!=='enabled' && key!=='maxBytes'))
      throw new TypeError('Expected cache options: enabled, maxBytes');
    const {enabled, maxBytes:limit}=options;
    if(enabled!==undefined && typeof enabled!=='boolean')throw new TypeError('Expected boolean enabled');
    if(limit!==undefined && (!Number.isSafeInteger(limit) || limit<0))
      throw new RangeError('Expected nonnegative integer maxBytes');
    if((enabled??requested)!==requested || (limit??maxBytes)!==maxBytes){
      requested=enabled??requested;
      maxBytes=limit??maxBytes;
      clearCache();
    }
  }
  function cacheStats(){
    const {hits,misses,bypasses}=layers.drawings;
    const result={enabled:cache.enabled,maxBytes,hits,misses,bypasses,entries:0,bytes,evictions:0};
    for(const name in layers){
      const counts=layers[name];
      result[name]={...counts};
      result.entries+=counts.entries;
      result.evictions+=counts.evictions;
    }
    return result;
  }
  const cache={
    version:0,resets,api:{clearCache,configureCache,cacheStats},
    get enabled(){return requested && maxBytes>0},
    validation:layer('validation'),drawings:layer('drawings'),graphs:layer('graphs'),widths:layer('widths')
  };
  return cache;
}

function canvasHost(decoder,getMemory,cache=createCache()) {
  const widths=cache.widths;
  let context=null;
  // A document canvas resolves system fonts against the page. Firefox on
  // macOS can select a different face on an OffscreenCanvas (Pele #164).
  try { context=globalThis.document?.createElement('canvas')?.getContext('2d') } catch {}
  if (!context && typeof OffscreenCanvas==='function') {
    try { context=new OffscreenCanvas(1,1).getContext('2d') } catch {}
  }
  let measurer;
  const fonts=globalThis.document?.fonts??globalThis.fonts;
  // Observe each document or worker once. Listeners retain no renderer or
  // WASM instance, even for a reentrant measurement or a discarded engine.
  if(fonts?.addEventListener && !observedFonts.has(fonts)){
    for(const name of ['loading','loadingdone','loadingerror'])fonts.addEventListener(name,fontsChanged);
    observedFonts.add(fonts);
  }
  const families=new Map();
  let current='',generation=fontGeneration,faces=fonts?.size,status=fonts?.status;
  let family='sans-serif',mono='monospace';
  let epoch=0,stable=false,knownFaces=[];
  // The current run only aliases a map in families. Drop the alias and
  // memory view at both boundaries of every draw, including a failed one.
  let runSize,runStyle,runFace,font,values,bytes;
  let version;
  cache.resets.push(()=>{
    families.clear();
    current='';
    values=undefined;
    knownFaces=[];
  });
  function measureWith(value,revision=cache.version) {
    version=revision;
    measurer=value;
    values=bytes=font=runFace=undefined;
  }
  function select(name,monoName) {
    // An already loaded face can be replaced without any loading event
    // or size change. Compare identities in resolution order as well.
    const enumerable=fonts?.[Symbol.iterator];
    const next=fonts?.size && enumerable ? snapshotFaces(fonts) : [];
    const replaced=knownFaces.length!==next.length || next.some((face,i)=>face!==knownFaces[i]);
    knownFaces=next;
    // Custom faces can also change descriptors in place. Only reuse a
    // complete document with stable default fonts or a headless host.
    stable=!context || (fonts?.size===0 && fonts.status==='loaded');
    mono=validFont(monoName)?monoName:'monospace';
    family=validFont(name)?name:'sans-serif';
    if(replaced || (fonts?.size && !enumerable) || generation!==fontGeneration || faces!==fonts?.size || status!==fonts?.status){
      epoch++;
      generation=fontGeneration;
      faces=fonts?.size;
      status=fonts?.status;
      current='';
      values=undefined;
      widths.drop();
      families.clear();
    }
  }
  function widthText(start,length) {
    // A grow or a rejected graph lease can replace this buffer mid-draw.
    const buffer=getMemory().buffer;
    if(bytes?.buffer!==buffer)bytes=new Uint8Array(buffer);
    const end=start+length;
    if(length<=40 && end<=bytes.length){
      // Small ASCII labels need neither a view per word nor a UTF-8 call.
      // Decode the entire slice on any other byte, preserving BOM handling.
      let text='';
      for(let i=start;i<end;i++){
        const byte=bytes[i];
        if(byte>127)return decoder.decode(bytes.subarray(start,end));
        text+=String.fromCharCode(byte);
      }
      return text;
    }
    return decoder.decode(new Uint8Array(buffer,start,length));
  }
  function width(ptr,n,size,style) {
    if(!context && !measurer)return -1;
    const text=widthText(ptr>>>0,n>>>0);
    if(measurer)return measurer.width(text,size,style);
    const face=style&4?mono:family;
    if(!values || size!==runSize || style!==runStyle || face!==runFace){
      runSize=size;
      runStyle=style;
      runFace=face;
      font=(style&2?'italic ':'')+(style&1?'bold ':'')+size+'px '+face;
      values=families.get(font);
    }
    const permitted=cache.enabled && (version===undefined || version===cache.version);
    const cached=permitted?values?.get(text):undefined;
    widths.access(permitted,cached!==undefined);
    if(cached!==undefined)return cached;
    if(font!==current)context.font=current=font;
    const measured=context.measureText(text).width;
    let ready=true;
    if(faces!==0)try { ready=fonts?.check(font,text)??true } catch { ready=false }
    if(!ready || text.length>256)stable=false;
    if(permitted && ready && text.length<=256 && (version===undefined || version===cache.version)){
      const cost=2*(text.length+font.length)+8;
      if(widths.entries>=16384 || !widths.fits(cost)){
        families.clear();
        widths.drop();
        values=undefined;
      }
      if(widths.fits(cost)){
        if(!values){
          if(families.size>=32){
            const oldest=families.keys().next().value;
            const lost=families.get(oldest);
            widths.drop(lost.cost,lost.size);
            families.delete(oldest);
          }
          families.set(font,values=new Map());
          values.cost=0;
        }
        values.set(text,measured);
        values.cost+=cost;
        widths.add(cost);
      }
    }
    return measured;
  }
  function currentEpoch(){
    return stable && generation===fontGeneration && status===fonts?.status && faces===fonts?.size ? epoch : -1;
  }
  return {width,select,currentEpoch,headless(){return !measurer && !context},measureWith};
}

// Keep trusted markup in the host. Only slot numbers and dimensions cross
// the boundary. A retry with a larger output buffer reuses the same slots.
function inlineHost({math,icons,monospace}) {
  const slots=[],formulas=new Map(),glyphs=new Map();
  function get(text,size,field){
    if(field===4)return Number(Array.isArray(monospace) && monospace.includes(text));
    if(field===3){
      if(!icons)return 0;
      if(!glyphs.has(text))glyphs.set(text,icons(text));
      return glyphs.get(text)?1:0;
    }
    if(!math)return 0;
    const key=size+'\n'+text;
    if(!formulas.has(key)){
      const value=math(text,size);
      const valid=value && Number.isFinite(value.width) && value.width>0 &&
        Number.isFinite(value.height) && value.height>0 &&
        typeof ('svg' in value?value.svg:value.html)==='string';
      formulas.set(key,valid?slots.push({value:{...value},size}):0);
    }
    const slot=formulas.get(key);
    return field===0 || !slot?slot:slots[slot-1].value[field===1?'width':'height'];
  }
  function fill(svg) {
    return svg.replace(/<g data-siren-formula="(\d+)" ([^>]*)\/>|(<svg class="pele-icon" data-icon="([^"]*)"[^>]*>)([\s\S]*?)<\/svg>/g,
      (match,index,box,open,name,fallback)=>{
        if(open){
          const key=attribute(name);
          const content=glyphs.has(key)?glyphs.get(key):icons?.(key);
          return open+(content??fallback)+'</svg>';
        }
        const {value,size}=slots[index-1];
        if('svg' in value)return '<svg class="pele-math" '+box+'>'+value.svg+'</svg>';
        return '<foreignObject class="pele-math" '+box+'><div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:'+size+'px;line-height:normal;white-space:nowrap">'+value.html+'</div></foreignObject>';
      });
  }
  return {get,fill};
}

export function createSiren(bytes) {
  return bindSiren(bytes instanceof WebAssembly.Module ? bytes : new WebAssembly.Module(bytes));
}

// The optional local Node build supplies a headless accelerator and defers
// loading the WASM module until a drawing actually requires host callbacks.
const expandedEdges=Symbol();
let graphOwner=0n;

function flowByteLength(s){
  // The projected strings have already had lone surrogates replaced.
  let bytes=s.length;
  for(let i=0;i<s.length;i++){
    const c=s.charCodeAt(i);
    if(c<128)continue;
    bytes+=c<2048?1:2;
    if(c>=0xd800 && c<=0xdbff)i++;
  }
  return bytes;
}
// The parsed graph supplies its entire body. Keep original bytes when
// Blood needs directives, front matter or source-level accessibility.
function flowHeader(source){
  if(source.includes('%%') || /acc(?:Title|Descr)/.test(source))return source;
  const match=/^\s*(flowchart-elk|flowchart|graph)\b/.exec(source);
  return match?match[1]:source;
}
function bindSiren(module,accelerator,cache=createCache()) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let instance,measuring=false,inline,overflow;
  function inlineValue(ptr,n,size,field){
    // A completed drawing is borrowed only during this callback. Decode
    // now and never retain a view after Blood drops its string.
    if(field===5){
      overflow=decoder.decode(new Uint8Array(instance.memory.buffer,ptr>>>0,n>>>0));
      return 1;
    }
    // Gantt Date instants cross the interface in seconds. The host
    // supplies only the system time-zone offset, including historic DST.
    // Field 6 maps instants to local calendar time. Field 7 resolves
    // a local calendar time with Date's fold and gap disambiguation.
    if(field===6){
      // Date#getTimezoneOffset truncates historical offsets to minutes.
      // Rebuild the civil time in UTC so a midnight with a seconds
      // offset does not fall onto the previous day. UTC setters also
      // handle years 0..99 without Date.UTC's 1900 adjustment.
      const instant=new Date(Math.round(size*1000));
      const wall=new Date(0);
      wall.setUTCFullYear(instant.getFullYear(),instant.getMonth(),instant.getDate());
      wall.setUTCHours(instant.getHours(),instant.getMinutes(),instant.getSeconds(),instant.getMilliseconds());
      return (wall-instant)/1000;
    }
    if(field===7){
      const wall=new Date(Math.round(size*1000));
      const local=new Date(0);
      local.setFullYear(wall.getUTCFullYear(),wall.getUTCMonth(),wall.getUTCDate());
      local.setHours(wall.getUTCHours(),wall.getUTCMinutes(),wall.getUTCSeconds(),wall.getUTCMilliseconds());
      return (local-wall)/1000;
    }
    if(!inline)return 0;
    const text=decoder.decode(new Uint8Array(instance.memory.buffer,ptr>>>0,n>>>0));
    return inline.get(text,size,field);
  }
  const host=canvasHost(decoder,()=>instance.memory,cache);
  const leases=cache.graphs,drawings=cache.drawings;
  // Only immutable packets are keys. A handle can never cross instances.
  // Cache ownership is private to this binding, independent of SVG reuse.
  let graphs,retired=false;
  function discard(){
    leases.drop();
    instance=graphs=undefined;
    retired=false;
  }
  function prepared(api,packet){
    if(!api.siren_flow_prepare || packet.length>24576 || !packet.endsWith('\x01'))return 0n;
    if(!graphs || graphs.api!==api)graphs={api,owner:++graphOwner,items:new Map(),units:0};
    const {items,owner}=graphs;
    const found=items.get(packet);
    leases.access(true,found);
    if(found)return found;
    const cost=2*packet.length;
    if(packet.length>8192 && /[^\x00-\x7f]/.test(packet) && flowByteLength(packet)>24577)return 0n;
    while(items.size && (items.size>=128 || graphs.units+packet.length>24576 || !leases.fits(cost))){
      const first=items.keys().next().value;
      if(!api.siren_flow_release(items.get(first),owner))throw Error('Invalid graph release');
      graphs.units-=first.length;
      leases.drop(2*first.length,1);
      items.delete(first);
    }
    if(!leases.fits(cost))return 0n;
    const size=packet.length*3;
    const p=api.blood_alloc(size,16)>>>0;
    if(!p)return 0n;
    const buffer=new Uint8Array(api.memory.buffer,p,size);
    const {written}=encoder.encodeInto(packet,buffer);
    // Exclude the final SOH. It separates updates only on the one-shot ABI.
    const handle=api.siren_flow_prepare(p,written-1,owner);
    api.blood_free(p,size);
    if(!handle)return 0n;
    leases.add(cost);
    items.set(packet,handle);
    graphs.units+=packet.length;
    return handle;
  }

  function call(symbol, text, params=[], idPrefix,flow,retain) {
    if(flow!==undefined)text=flowHeader(text);
    if (typeof text !== 'string') throw new TypeError('Expected Mermaid source text');
    // TextEncoder silently changes lone UTF-16 surrogates into U+FFFD.
    // Drop those invalid XML scalars, preserving real replacement glyphs.
    if(!text.isWellFormed?.())text=text.replace(/[\ud800-\udfff]/gu,'');
    if(accelerator && !inline && host.headless() && symbol.startsWith('siren_render') &&
        // Native renders are deterministic UTC. Only a local Gantt
        // schedule needs the time-zone callbacks in the WebAssembly path.
        (!(params[3]&16) || !idPrefix?.startsWith('gantt\0') ||
          globalThis.Intl?.DateTimeFormat?.().resolvedOptions().timeZone==='UTC')){
      const fields=flow===undefined?idPrefix:flow+(idPrefix??'');
      const result=fields===undefined?accelerator.draw(text,...params):accelerator.draw(text,...params,fields);
      if(typeof result==='string')return result;
      if(result!==-2)throw new SirenError(result===-1?'unsupported-diagram':'limit');
      // Reconstruct syntax diagnostics with the existing factory path.
    }
    if (!instance) {
      module??=accelerator.load();
      const fresh = new WebAssembly.Instance(module,{env:{siren_text_width:host.width,siren_inline:inlineValue}}).exports;
      fresh.__wasm_call_ctors?.();
      graphs=undefined;
      instance = fresh;
    }
    const api = instance;
    // Bit 5 offers the overflow callback. Older binaries ignore it and
    // return the required size, in which case the original retry applies.
    if(symbol.startsWith('siren_render'))params[3]|=32;
    let handle=0n;
    if(flow!==undefined){
      if(retain && !inline && cache.enabled && !retired){
        try { handle=prepared(api,flow) }
        catch(error){ discard(); throw error }
      }else leases.access(false);
      if(handle)idPrefix??='';
      else idPrefix=flow+(idPrefix??'');
    }
    const size = Math.max(1,(text.length+(idPrefix?.length??0))*3);
    if(size>0x7fffffff)throw new SirenError('limit');
    let capacity = symbol.startsWith('siren_render') ? 32768 : 128;
    let p = 0, q = 0;
    try {
      p = api.blood_alloc(size,16) >>> 0;
      if (!p) throw new RangeError('Cannot allocate input');
      const input=new Uint8Array(api.memory.buffer,p,size);
      const {written}=encoder.encodeInto(text,input);
      if (idPrefix!==undefined) {
        // Encode the option separately, retaining both byte ranges if
        // transfer() asks to retry with a larger output allocation.
        const prefix=encoder.encodeInto(idPrefix,input.subarray(written));
        params.push(p+written,prefix.written);
      }
      for (;;) {
        q = api.blood_alloc(capacity,16) >>> 0;
        if (!q) throw new RangeError('Cannot allocate output');
        let n;
        try {
          n=handle?api.siren_flow_render(handle,graphs.owner,p,written,q,capacity,...params)
            :api[symbol](p,written,q,capacity,...params);
        }
        catch (error) {
          // An exception crossing back from the Canvas import unwinds
          // the WASM frame too, even when it is an ordinary host Error.
          discard();
          throw error;
        }
        if(handle && n===-4){
          // A rejected lease must not be retried on the stale instance.
          discard();overflow=undefined;
          return call(symbol,text,params.slice(0,5),idPrefix,flow,false);
        }
        if (n < 0) throw new SirenError(({'-1':'unsupported-diagram','-2':'syntax','-3':'limit'})[n]);
        if (n <= capacity) {
          const text=decoder.decode(new Uint8Array(api.memory.buffer,q,n));
          return overflow===undefined ? text : text+overflow;
        }
        api.blood_free(q,capacity);
        q = 0;
        capacity = n;
      }
    } catch (error) {
      // A trapped Blood instance cannot be reused, even to call blood_free.
      if (error instanceof WebAssembly.RuntimeError) discard();
      throw error;
    } finally {
      overflow=undefined;
      if (instance===api) {
        // A trap during cleanup also invalidates the instance.
        try {
          if (q) api.blood_free(q,capacity);
          if (p) api.blood_free(p,size);
        }catch(error){
          discard();
          throw error;
        }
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
  // A validation record receives its own key only after a successful
  // public render. Keep the one-document preview for adjacent requests,
  // and promote nonadjacent repeats only after a second successful draw.
  // A registration or a validation eviction discards access to old keys.
  // The FIFO holds up to 2 Mi UTF-16 units including source and result.
  const recurring=new Map();
  let previous,units=0,knownEpoch=-1;
  cache.resets.push(()=>{
    recurring.clear();
    previous=undefined;
    units=0;
    // Do not abandon memory during an import. The outer call keeps its
    // instance until its last access, including allocator cleanup.
    if(measuring)retired=true;
    else discard();
  });
  function remember(entry){
    const {key,cost}=entry;
    if(key){
      // A nested projection may publish this same key and then draw
      // another document, displacing the one-document preview.
      if(recurring.has(key))return;
      while(recurring.size && (recurring.size>=1024 || units+cost>4194304 || !drawings.fits(cost))){
        const first=recurring.keys().next().value;
        const oldest=recurring.get(first);
        units-=oldest.cost;
        drawings.drop(oldest.cost,1);
        recurring.delete(first);
      }
    }
    if(!drawings.fits(cost))return;
    previous=entry;
    drawings.add(cost);
    if(key){
      recurring.set(key,entry);
      units+=cost;
    }
  }
  function render(text, options = {}, edits, repeatable=false,flow,retain=false,version=cache.version) {
    if (typeof text !== 'string') throw new TypeError('Expected Mermaid source text');
    // A callback can render while the outer WASM stack is live.
    if(measuring){
      drawings.access(false);
      const nested=createSiren(module);
      nested.configureCache({enabled:false});
      return nested.render(text,options,edits,false,flow);
    }
    const limit=options.limit ?? 50000;
    if (text.length > limit) throw new SirenError('limit',`Diagram source is longer than the limit of ${limit} characters.`);
    if (options.maxEdges!==undefined && options.maxEdges<5000 && detectType(text)==='flowchart' &&
        Number(call('siren_edge_count',text))>options.maxEdges) {
      throw new SirenError('limit','Edge limit exceeded. The limit is '+options.maxEdges+'.',detect(text));
    }
    const edgeBudget=options[expandedEdges]??options.maxEdges;
    const outputLimit=options.outputLimit??4000000;
    const family=options.fontFamily,mono=options.fontFamilyMono;
    const {icons,math,monospace}=options;
    const suppliedPrefix=options.idPrefix;
    const idPrefix=suppliedPrefix==null?undefined:String(suppliedPrefix);
    const labels=icons || math || monospace?inlineHost({icons,math,monospace}):undefined;
    let svg,type,mermaidType,available,pending;
    try {
      const padding=options.padding;
      const size=Number(options.fontSize??16), pad=Number(padding??8), width=Number(options.maxWidth??0);
      const now=Number(options.now??Date.now())/1000;
      // A wide print column can still overflow. Restrict automatic turning
      // to a breakpoint only if the caller actually supplied one.
      available=width;
      const breakpoint=options.directionBreakpoint;
      const turn=options.autoDirection!==false && (!(breakpoint>0) || width<breakpoint);
      const flags=2 | Number(turn) | (!(breakpoint>0) && width>=640?4:0) | (padding!=null?8:0) | (edits===undefined && flow===undefined?0:16)
        | (text.length>50000?64:0) | (outputLimit>4000000?128:0)
        | (edgeBudget>5000?Math.min(0x7fffff,Math.ceil(edgeBudget))<<8:0);
      // Resolve host getters and coercions before selecting the font. A
      // nested render in a getter must not change this call's metrics.
      const measurer=options.measurer;
      host.select(family,mono);
      host.measureWith(measurer,version);
      let result;
      inline=labels;
      measuring=true;
      // Flowcharts only use the prefix on the JS side for accessibility IDs.
      const extra=flow===undefined?edits??idPrefix:edits;
      try {
        // Only reuse raw, time-independent drawings. Always reapply host
        // policy, rebuild links and check the final output limit below.
        // Projected sources keep the same immutable graph under the validation
        // key. Caller-owned parsed models never get preview permission.
        const projected=flow!==undefined && edits===undefined && flags===19 && idPrefix===undefined;
        const canReuse=cache.enabled && version===cache.version && repeatable && Number.isFinite(now) && !labels && !measurer &&
          size===16 && pad===8 && width===0 && (projected || (extra===undefined && flags===3)) &&
          family===undefined && mono===undefined;
        const epoch=canReuse?host.currentEpoch():-1;
        if(epoch>=0 && knownEpoch!==epoch){
          knownEpoch=epoch;
          recurring.clear();
          previous=undefined;
          drawings.drop();
          units=0;
        }
        const key=epoch>=0 && typeof repeatable==='symbol' ? repeatable : undefined;
        const cached=key && recurring.get(key);
        if(cached && cached.text===text)result=cached.result;
        if(result===undefined && epoch>=0 && previous?.epoch===epoch && previous.text===text)
          result=previous.result;
        drawings.access(epoch>=0,result!==undefined);
        if(result===undefined){
          if(previous && !previous.key)drawings.drop(previous.cost,1);
          previous=undefined;
          result=call(extra===undefined && flow===undefined?'siren_render_at':'siren_render_prefixed',
            text,[size,pad,width,flags,now],extra,flow,retain && version===cache.version);
          if(epoch>=0 && epoch===host.currentEpoch() && text.length+result.length<=65536)
            pending={text,result,epoch,key,cost:2*(text.length+result.length)};
        }
      } finally {measuring=false;inline=undefined;host.measureWith(undefined);if(retired)discard()}
      const end=result.indexOf('\n');
      const tab=result.indexOf('\t');
      if (tab<1 || end<=tab) throw Error('Incompatible Siren document ABI');
      type=result.slice(0,tab);
      mermaidType=result.slice(tab+1,end);
      svg=result.slice(end+1);
    }
    catch(e) {
      if(instance && e instanceof SirenError && e.code==='syntax') throw syntaxDiagnostic(text,detect(text));
      throw e;
    }
    const links=[];
    const hasAnchors=svg.includes('<a ');
    if(hasAnchors || options.links===false || idPrefix!==undefined ||
        options.images===false || options.imageSchemes)
      svg=projectSvg(svg,options,idPrefix,links,hasAnchors);
    if (options.responsive === true) svg=svg.replace('style="--_bg:', 'style="max-width:100%;height:auto;--_bg:');
    // A quoted family is CSS data. Escape it before writing its XML attribute.
    if(family || mono) for (const [value,variable,fallback] of [[family,'font','sans-serif'],[mono,'font-mono','monospace']]) {
      if(validFont(value)) {
        svg=svg.replace('var(--pele-'+variable+','+fallback+')',()=>'var(--pele-'+variable+','+escapeAttribute(value)+')');
      }
    }
    if (options.responsive === false) svg = svg.replace('style="max-width:100%;height:auto;', 'style="');
    if(labels)svg=labels.fill(svg);
    if (svg.length > outputLimit) throw new SirenError('limit',`Diagram output is longer than the limit of ${outputLimit} characters.`,{type,mermaidType});
    const head=svg.slice(0,svg.indexOf('>'));
    const width=attr(head,'width'),height=attr(head,'height');
    const result={type,mermaidType,width:Number(width),height:Number(height),links,svg};
    if (available>0) result.fits=result.width<=available;
    if(pending && pending.epoch===host.currentEpoch() && version===cache.version && !previous)
      remember(pending);
    return result;
  }
  return {...cache.api,render,detectType,supports,forgetTextWidths(){fontGeneration++}};
}

// For servers that can deliver the separate compressed binary. Accept a
// Response so the application controls authentication, caching and aborts.
export async function loadSiren(response) {
  return loadBinding(response);
}
async function loadBinding(response,cache) {
  const body=await response;
  if (!body.ok) throw Error('Could not load Siren WebAssembly (HTTP '+body.status+')');
  // Some streaming implementations check the original header literally.
  // Unusual casing and parameters still work via buffered compilation.
  const mime=body.headers.get('content-type');
  const module=mime==='application/wasm' && WebAssembly.compileStreaming
    ? await WebAssembly.compileStreaming(body)
    : await WebAssembly.compile(await body.arrayBuffer());
  return bindSiren(module,undefined,cache);
}
