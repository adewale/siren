// Public models carry identity. Capture the actual provider at parse time so
// replacing a plugin can never reinterpret one of its outstanding models.
function createRegistry(native, syntax) {
  const builtins = new Set(syntax.all);
  const providers = new Map();
  const records = new WeakMap();
  // A repeated source render can reuse successful public grammar checks.
  // Do not keep mutable models, user options, callbacks, layouts or SVGs.
  // Use FIFO so a stream of new inputs has a bounded cost per eviction.
  const validated = new Map();
  let units = 0;
  const deferred = new Set(['gantt','block','c4','xychart','sankey']);
  function register(...list) {
    for (const provider of list) {
      const type=provider.type;
      providers.set(type,provider);
      validated.clear();
      units=0;
    }
  }
  register(...builtins);
  function registered(type) { return providers.has(type) }

  function checked(run, family) {
    try { return run() }
    catch (error) {
      if (error instanceof RangeError) throw new SirenError('limit','Diagram is nested too deeply.',family);
      if (error instanceof syntax.PeleError || error instanceof PeleError) {
        const tagged = error instanceof PeleError ? error : new SirenError(error.code,error.message,error);
        if (family) {
          tagged.type ??= family.type;
          tagged.mermaidType ??= family.mermaidType;
          tagged.message = syntax.writtenCodes(tagged.message);
          tagged.snippet = syntax.writtenCodes(tagged.snippet);
        }
        throw tagged;
      }
      throw error;
    }
  }
  function detectType(text) {
    return checked(()=>syntax.detectDiagram(syntax.preprocess(text).text)?.type ?? null);
  }
  function supports(text) {
    try { return registered(detectType(text)) } catch { return false }
  }
  // Error offsets refer to UTF-16 positions before comment removal, entity
  // substitution and front matter. Only construct the edit log on failure.
  function origin(text, keepComments) {
    let edits;
    return offset => {
      if (!edits) {
        edits = [];
        const pre = syntax.preprocess(text, edits);
        syntax.encodeEntities(keepComments ? pre.withComments : syntax.cleanupComments(pre.withComments, edits), edits);
      }
      return [syntax.normalizeLineBreaks(text)+'\n', syntax.inputOffset(edits,offset)];
    };
  }
  function prepare(text, {limit=50000, maxEdges=5000, config:extra}, reuse=false) {
    if (text.length > limit) throw new SirenError('limit','Diagram source is longer than the limit of '+limit+' characters.');
    const eligible=reuse && !extra && limit===50000 && maxEdges===5000;
    if(eligible){
      const hit=validated.get(text);
      if(hit)return hit;
    }
    const pre = syntax.preprocess(text);
    const family = syntax.detectDiagram(pre.text);
    if (!family) throw new SirenError('unsupported-diagram');
    const provider = providers.get(family.type);
    if (!provider) throw new SirenError('unsupported-diagram','Diagram type "'+family.type+'" is not supported yet.',family);
    const config = extra ? {...extra,...pre.config} : pre.config;
    const keep = provider.keepComments===true;
    let parsed = syntax.encodeEntities(keep ? pre.withComments : pre.text)+'\n';
    if (family.type==='sankey' && builtins.has(provider)) {
      // Match Blood's optional CSV heading. Blank the row in place so that
      // syntax errors still refer to the original line and UTF-16 offset.
      parsed=parsed.replace(/^(\s*sankey(?:-beta)?[ \t]*\n(?:[ \t]*\n)*)([^\n]*)/, (all,prefix,line)=>{
        const fields=line.split(',').map(field=>field.trim().replace(/^"(.*)"$/,'$1').trim().toLowerCase());
        return fields.length===3 && fields.join(',')==='source,target,value' ? prefix+' '.repeat(line.length) : all;
      });
    }
    const model = checked(()=>syntax.locatingIn({parsed,find:origin(text,keep)},
      ()=>provider.parse(parsed,config,pre.title,pre.lineOffset,{maxEdges})),family);
    // Send explicit configuration through the native front matter reader.
    // For an extended parse budget discard consumed comments before the ABI.
    if (builtins.has(provider) && (extra || text.length>50000)) text=configuredText(pre,config);
    // Leave dynamic validation and Sankey error reconstruction on their
    // ordinary path. Models returned by parse() are always independent.
    if(eligible && builtins.has(provider) && !deferred.has(family.type) && !validated.has(text)){
      while(validated.size>=1024 || units+text.length>262144){
        const oldest=validated.keys().next().value;
        validated.delete(oldest);
        units-=oldest.length;
      }
      validated.set(text,{provider,family,config,text});
      units+=text.length;
    }
    return {provider, model, family, config, text};
  }
  function parse(text, options={}) {
    return checked(()=>{
      const record = prepare(text,options);
      Object.defineProperty(record.model,'mermaidType',{value:record.family.mermaidType,enumerable:true});
      if (builtins.has(record.provider)) snapshot(record,syntax);
      records.set(record.model,record);
      return record.model;
    });
  }
  function render(source, options={}) {
    const record = typeof source==='string' ? checked(()=>prepare(source,options,true)) : records.get(source);
    if (!record) throw new TypeError('render() takes diagram text or a model that parse() returned.');
    const {family, provider, model, config, text} = record;
    const section = config[provider.section ?? family.type];
    const responsive = options.responsive ?? (Array.isArray(section) || section?.useMaxWidth !== false);
    if (builtins.has(provider)) {
      // Only Blood produces built-in diagrams. A model retains parse-time
      // limits and configuration even if the registry changes under it.
      if(options.math && !provider.math)options={...options,math:undefined};
      if (family.type==='gantt' && options.now==null) options={...options,now:Date.now()};
      if(model)checked(()=>validateForDrawing(record,options.now),family);
      try {
        return native.render(drawingSource(record,syntax),{...options,config,responsive,limit:50000,maxEdges:undefined},modelEdits(record,syntax),
          typeof source==='string' && arguments[1]===undefined && family.type!=='gantt');
      } catch(error) {
        if(family.type==='sankey' && error instanceof SirenError && error.code==='syntax')
          checked(()=>sankeyDiagnostic(record),family);
        throw error;
      }
    }
    // Only explicitly registered host extensions may provide their own SVG.
    const resolve = options.icons;
    const icons = resolve && (name=>resolve(syntax.decodeEntities(name)));
    const result = checked(()=>provider.render(model,config,{...options,responsive,icons}),family);
    const limit = options.outputLimit ?? 4000000;
    if (result.svg.length > limit) throw new SirenError('limit','Diagram output is longer than the limit of '+limit+' characters.',family);
    for (const link of result.links) link.id = syntax.decodeEntities(link.id);
    return {...family,...result};
  }
  return {render,parse,register,registered,detectType,supports};
}
