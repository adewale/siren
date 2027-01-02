// Under these conditions Pele's normalize, front matter, HTML, directive,
// comment and entity passes are identities. Match only the two unambiguous
// v2 keywords. In particular, flowchart-elk stays on the detector path.
function plainFlowSource(text) {
  return typeof text==='string' && /^(?:flowchart|graph)\s/.test(text) && !/[\r<%#]/.test(text);
}

// A sufficient grammar for source-only renders. Match complete statements,
// including their boundaries, before omitting construction of a JS model.
// Blood still parses and validates the original input. On any uncertainty
// invoke the pinned provider so errors retain their original positions.
const plainFlowKeyword=/^(?:accTitle|accDescr|call|classDef|class|click|style|subgraph|default|linkStyle|interpolate|href|flowchart|graph|end|x|o|v|direction)$/i;
const plainActorKeyword=/^(?:actor|alt|and|activate|accTitle|accDescr|autonumber|box|break|create|critical|destroy|details|deactivate|else|end|loop|left|links?|note|opt|option|over|off|participant|par|par_over|properties|rect|right|sequenceDiagram|title)$/i;
// timeline and journey share line-oriented titles and sections. Require a
// task before continuation events, and a score on every journey task.
function simpleTasks(timeline,lines) {
  if(timeline ? !/^timeline(?: LR| TD)?$/.test(lines[0]) : lines[0]!=='journey')return false;
  let task=false;
  for(let i=1;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line || /^(?:title|section) +[A-Za-z0-9][\w .,'!?()/&+-]*$/.test(line))continue;
    // A reserved word in name position can change how ':' is tokenized.
    if(/^(?:timeline|journey|title|section|accTitle|accDescr)/i.test(line))return false;
    const colon=line.indexOf(':');
    if(colon===0){
      if(!timeline || !task)return false;
    } else {
      if(!/^[A-Za-z0-9][\w .,'!?()/&+-]*$/.test(colon<0?line:line.slice(0,colon)))return false;
      task=true;
    }
    if(timeline){
      if(colon>=0 && !/^(?:: +[A-Za-z0-9][\w .,'!?()/&+-]*)+$/.test(line.slice(colon)))return false;
    } else if(colon<0 || !/^: *[1-5](?: *: *[A-Za-z0-9][\w .,'!?()/&+-]*)?$/.test(line.slice(colon)))return false;
  }
  return task;
}

// packet/{parser,model}.ts. An absolute range must begin at the very
// next bit. A positive relative length always advances that same cursor.
function simplePacket(lines) {
  if(!/^packet(?:-beta)?$/.test(lines[0]))return false;
  let next=0;
  for(let i=1;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line || /^title +[A-Za-z0-9][\w .,'!?()/&+-]*$/.test(line))continue;
    const field=/^(?:\+([1-9]\d{0,3})|(0|[1-9]\d{0,3})(?:-(0|[1-9]\d{0,3}))?) *: *"[A-Za-z0-9][\w .,'!?()/&+-]*"$/.exec(line);
    if(!field)return false;
    if(field[1])next+=Number(field[1]);
    else {
      const end=Number(field[3]??field[2]);
      if(Number(field[2])!==next || end<next)return false;
      next=end+1;
    }
    if(next>8192)return false; // Below MAX_ROWS even at one bit per row.
  }
  return next>0;
}
// Only these message-only sequences previously bypassed the model's
// validation hook. Preserve the clock getter boundary for those sources.
function directMessages(text) {
  if(text.length>16384 || /[^\x20-\x7e\n]/.test(text))return false;
  const lines=text.trim().split('\n');
  return lines.length>=2 && lines.length<=1024 && lines[0]==='sequenceDiagram' &&
    lines.slice(1).every(line=>{
      const m=/^([A-Za-z]\w*)--?>>([A-Za-z]\w*): *[A-Za-z0-9][\w .,?!+-]*$/.exec(line.trim());
      return m && !plainActorKeyword.test(m[1]) && !plainActorKeyword.test(m[2]);
    });
}
// git/{parser,db}.ts. Unique IDs outside the generated namespace let a
// branch retain its head by identity. Keep the author too: a branch cut
// from X cannot merge X even if X has since moved. No picks or escapes.
function simpleGit(lines,config) {
  if(!/^gitGraph(?:(?: +(?:LR|TB|BT))?:)?$/.test(lines[0].trimEnd()))return false;
  const main=config.gitGraph?.mainBranchName;
  let current=typeof main==='string'?main:'main';
  const heads=new Map([[current,null]]),ids=new Set();
  for(let i=1;i<lines.length;i++){
    const row=lines[i].trim();
    if(!row)continue;
    if(row.includes('%%') || row.includes('#'))return false;
    const step=/^(?:commit|(branch|checkout|switch|merge) +([A-Za-z_]\w*))(.*)$/.exec(row);
    if(!step)return false;
    const op=step[1],name=step[2];
    let tail=step[3];
    if(op){
      // Only bare REFERENCE tokens, never keywords, INTs or title text.
      if(/^(?:gitGraph|commit|checkout|branch|switch|merge|NORMAL|REVERSE|HIGHLIGHT|LR|TB|BT|title)$/.test(name))return false;
      if(op==='branch'){
        if(heads.has(name) || (tail && !/^ +order: *(?:0|[1-9]\d{0,6})$/.test(tail)))return false;
        heads.set(name,heads.get(current));
      } else if(!heads.has(name))return false;
      else if(op==='merge'){
        const a=heads.get(current),b=heads.get(name);
        if(!a || !b || a===b || a.owner===name)return false;
      } else if(tail)return false;
      if(op!=='merge'){current=name;continue}
    }
    while(tail){
      const arg=/^ +(?:id: *"([^"\\]+)"|tag: *"[^"\\]*"|type: *(?:NORMAL|REVERSE|HIGHLIGHT))/.exec(tail);
      if(!arg)return false;
      if(arg[1]){
        if(ids.has(arg[1]) || /^\d+-[a-f0-9]{7}$/.test(arg[1]))return false;
        ids.add(arg[1]);
      }
      tail=tail.slice(arg[0].length);
    }
    heads.set(current,{owner:current});
  }
  return !!heads.get(current);
}

// Pele er/{lexer,parser,db}.ts. ER ignores config during parsing. No
// ordering, uniqueness or reference checks apply to these statements.
// Names split at a reserved word boundary, even before a hyphen.
const erReserved=/^(?:erdiagram|end|style|subgraph|classdef|class|one|many|to|acctitle|accdescr)\b|^u[.-]/i;
function simpleER(lines) {
  if(lines[0]!=='erDiagram')return false;
  let block=false,entity=false;
  for(let i=1;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line)continue;
    if(block){
      if(line==='}'){block=false;continue}
      // A key token cannot occupy the type or attribute-name slot.
      const attr=/^([a-z_]\w*)(?:\[\]|\(\d+\))?\?? +([a-z_]\w*)(?: +[pfu]k(?: *, *[pfu]k)*)?(?: +"[\w .,'+-]*")?$/i.exec(line);
      if(!attr || /^[pfu]k$/i.test(attr[1]) || /^[pfu]k$/i.test(attr[2]))return false;
      continue;
    }
    // The direction token can eat an entire line, even from inside
    // a quoted role, and look ahead over a newline. Allow it alone.
    if(/direction/i.test(line)){
      if(!/^direction +(?:TB|BT|LR|RL)$/.test(line))return false;
      continue;
    }
    const decl=/^([a-z_]\w*(?:-\w+)*)(?: *(\{) *\}?)?$/i.exec(line);
    if(decl){
      if(/^o\{/i.test(line) || erReserved.test(decl[1]))return false;
      block=!!decl[2] && !line.endsWith('}');
    }else{
      const rel=/^([a-z_]\w*(?:-\w+)*) +(?:\|\||\|o|\}o|\}\|)(?:--|\.\.)(?:\|\||o\||o\{|\|\{) +([a-z_]\w*(?:-\w+)*) *: *([a-z_]\w*(?:-\w+)*|"[\w .,'+-]*")$/i.exec(line);
      if(!rel || erReserved.test(rel[1]) || erReserved.test(rel[2]) || erReserved.test(rel[3]))return false;
    }
    entity=true;
  }
  return entity && !block;
}

function simplePublicSource(type,text,config={},syntax) {
  if(type!=='gitGraph' && type!=='er' && type!=='pie' && type!=='flowchart' && type!=='sequence' &&
      type!=='timeline' && type!=='journey' && type!=='packet')return false;
  if(text.length>16384 || /[^\x20-\x7e\n]/.test(text))return false;
  const lines=(type==='sequence'||type==='er'||type==='gitGraph'?text.trimStart():text.trim()).split('\n');
  if(lines.length<2 || lines.length>1024)return false;
  if(type==='er')return simpleER(lines);
  if(type==='gitGraph')return simpleGit(lines,config);
  if(type==='timeline' || type==='journey' || type==='packet'){
    // Leading newlines can precede the header token in these lexers.
    if(!text.startsWith(lines[0]))return false;
    return type==='packet'?simplePacket(lines):simpleTasks(type==='timeline',lines);
  }
  if(type==='flowchart') {
    // flowchart/{lexer,parser,db}.ts. No commands, custom ids, grouping,
    // Cartesian products or activation of the direction lexer in a label.
    if(!/^(?:flowchart|graph) (?:TD|TB|LR|RL|BT)$/.test(lines[0]) || /direction|L_/i.test(text))return false;
    // A standalone named shape has no edges or implicit aliases. Use the
    // pinned provider's own name table and a single quoted YAML scalar.
    if(text.includes('@{')){
      if(!syntax?.isValidShape || lines.length>257)return false;
      for(let i=1;i<lines.length;i++){
        const m=/^ *([A-Za-z]\w*)@\{ *shape: +([a-z][a-z-]*), *label: +"[A-Za-z0-9][\w .,?!+-]*" *\} *$/.exec(lines[i]);
        if(!m || plainFlowKeyword.test(m[1]) || !syntax.isValidShape(m[2]))return false;
      }
      return true;
    }
    let nodes=0;
    for(let i=1;i<lines.length;i++){
      const chain=lines[i].split('-->');
      // At most one edge per consecutive pair, below the default 5000.
      nodes+=chain.length;
      if(nodes>2048)return false;
      for(let j=0;j<chain.length;j++){
        let part=chain[j].trim();
        if(j && part.startsWith('|'))part=part.replace(/^\|[A-Za-z0-9][\w .,?!+-]*\| */,'');
        const node=/^([A-Za-z]\w*)(?:\[[A-Za-z0-9][\w .,?!+-]*\]|\([A-Za-z0-9][\w .,?!+-]*\)|\{[A-Za-z0-9][\w .,?!+-]*\})?$/.exec(part);
        if(!node || plainFlowKeyword.test(node[1]))return false;
      }
    }
  } else if(type==='sequence'){
    // sequence/{lexer,parser,db}.ts. Messages introduce their own actors.
    // No activations, lifetimes or boxes. The only metadata allowed is
    // one quoted type field, valid YAML without escapes or aliases.
    if(lines[0]!=='sequenceDiagram')return false;
    let statement=false;
    for(let i=1;i<lines.length;i++){
      const line=lines[i].trimStart();
      if(!line)continue;
      // A trailing space after autonumber or '}' can swallow the newline
      // in the initial lexer state. Only accept explicit line boundaries.
      if(line.endsWith(' '))return false;
      statement=true;
      if(line==='autonumber')continue;
      const m=/^([A-Za-z]\w*)--?(?:>>?|\)|x)([A-Za-z]\w*): *[A-Za-z0-9][\w .,?!()+/-]*$/.exec(line)
        ?? /^(?:participant|actor) +([A-Za-z]\w*)(?:@\{ *"type" *: *"(?:boundary|control|entity|database|queue|collections)" *\})?(?: +as +[A-Za-z0-9][\w .,?!+-]*)?$/.exec(line)
        ?? /^Note +over +([A-Za-z]\w*), *([A-Za-z]\w*): *[A-Za-z0-9][\w .,?!()+/-]*$/i.exec(line)
        ?? /^Note +(?:left|right) of +([A-Za-z]\w*): *[A-Za-z0-9][\w .,?!()+/-]*$/i.exec(line);
      if(!m || plainActorKeyword.test(m[1]) || (m[2] && plainActorKeyword.test(m[2])))return false;
    }
    return statement;
  } else {
    // pie/{parser,model}.ts. Literal quoted labels and bounded nonnegative
    // NUMBER_PIE tokens. Duplicate labels retain their first value in Blood.
    if(!/^pie(?: showData)?(?: title [A-Za-z0-9][\w .,?!+-]*)?$/.test(lines[0]))return false;
    for(let i=1;i<lines.length;i++){
      if(!/^"[A-Za-z0-9][\w .,?!+-]*" *: *(?:0|[1-9]\d{0,12})(?:\.\d{1,8})?$/.test(lines[i].trim()))return false;
    }
  }
  return true;
}

// Public models carry identity. Capture the actual provider at parse time so
// replacing a plugin can never reinterpret one of its outstanding models.
function createRegistry(native, syntax, cache) {
  const counts=cache?.validation;
  const builtins = new Set(syntax.all);
  const providers = new Map();
  const records = new WeakMap();
  // A repeated source render can reuse successful public grammar checks.
  // Each record owns a fresh identity for the binding's bounded preview
  // cache. Never expose mutable parser models, user options or callbacks.
  // Use FIFO so a stream of new inputs has a bounded cost per eviction.
  const validated = new Map();
  let units = 0, generation = 0;
  // Gantt resolves calendar instants per draw. A Sankey error needs the
  // original model to reconstruct the offending cycle. All other source
  // checks (including deferred column, plot and relation checks) become
  // reusable only after validateForDrawing and a successful render.
  const deferred = new Set(['gantt','sankey']);
  function clearValidation(){
    generation++;
    validated.clear();
    units=0;
  }
  cache?.resets.push(clearValidation);
  function register(...list) {
    for (const provider of list) {
      const type=provider.type;
      providers.set(type,provider);
      counts?.drop();
      clearValidation();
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
  function prepare(text, options, reuse=false) {
    const version=generation;
    const {limit=50000,maxEdges=5000,config:extra}=options;
    if (text.length > limit) throw new SirenError('limit','Diagram source is longer than the limit of '+limit+' characters.');
    const eligible=reuse && !extra && limit===50000 && maxEdges===5000;
    const enabled=eligible && version===generation && cache?.enabled!==false;
    const hit=enabled?validated.get(text):undefined;
    if(hit){
      if((!hit.structural || Object.keys(options).every(key=>key==='now')) && version===generation){
        // Allocate an opaque drawing key only on a repeat, never on a
        // stream of one-off inputs. It cannot retain the parser record.
        counts?.access(true,true);
        hit.key??=Symbol();
        return hit;
      }
    }
    if(reuse)counts?.access(enabled && version===generation,false);
    const authored=text;
    const plain=plainFlowSource(text);
    const pre=plain?{text,withComments:text,lineOffset:0,config:{}}:syntax.preprocess(text);
    const family=plain?{type:'flowchart',mermaidType:'flowchart-v2'}:syntax.detectDiagram(pre.text);
    if (!family) throw new SirenError('unsupported-diagram');
    const provider = providers.get(family.type);
    if (!provider) throw new SirenError('unsupported-diagram','Diagram type "'+family.type+'" is not supported yet.',family);
    const config = extra ? {...extra,...pre.config} : pre.config;
    // Never store a structural check as a full provider validation. A
    // later parse, custom option or provider must still run its own grammar.
    // These providers read pre.text without comments. The grammar
    // excludes entity syntax, so their input is identical after encoding.
    const normalized=family.type==='er'||family.type==='gitGraph'||family.type==='timeline'||family.type==='journey'||family.type==='packet'||family.type==='sequence';
    const body=normalized?pre.text:text;
    if (eligible && builtins.has(provider) && simplePublicSource(family.type,body,config,syntax)
        && Object.keys(options).every(key=>key==='now')) {
      const checkClock=(normalized || (family.type==='flowchart' && body.includes('@{'))) && 'now' in Object(options) && !(family.type==='sequence' && directMessages(text));
      return {provider,family,config,text,version,structural:true,checkClock};
    }
    const keep = provider.keepComments===true;
    let parsed = (plain?text:syntax.encodeEntities(keep ? pre.withComments : pre.text))+'\n';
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
    // With custom drawing options recheck the grammar above, then keep
    // the clock behavior of an already validated source. No model edits
    // are possible on these string-only paths.
    if(hit && normalized && version===generation && hit.provider===provider &&
        !(family.type==='sequence' && directMessages(text)))return hit;
    // Send explicit configuration through the native front matter reader.
    if (builtins.has(provider) && extra && Object.keys(extra).some(key=>!Object.hasOwn(pre.config,key))) {
      text=configuredText(pre,config,keep);
    }
    // Leave dynamic validation and Sankey error reconstruction on their
    // ordinary path. Models returned by parse() are always independent.
    const candidate=eligible && builtins.has(provider) && !deferred.has(family.type);
    const flowSource=family.type==='flowchart' && builtins.has(provider) ? pre.text : undefined;
    return {provider,model,family,config,text,authored,flowSource,maxEdges,version:candidate?version:undefined};
  }
  // Commit only after rendering and output validation both succeed. A
  // nested registration or completed render wins over an older attempt.
  function publishValidation({provider,family,config,text,version,structural,flow}){
    if(version!==generation || cache?.enabled===false || validated.has(text))return;
    const cost=text.length+(flow?.length??0);
    if(cost>262144)return;
    while(validated.size && (validated.size>=1024 || units+cost>262144 || counts?.fits(2*cost)===false)){
      const oldest=validated.keys().next().value;
      const removed=oldest.length+(validated.get(oldest).flow?.length??0);
      counts?.drop(2*removed,1);
      units-=removed;
      validated.delete(oldest);
    }
    if(counts?.fits(2*cost)===false)return;
    counts?.add(2*cost);
    validated.set(text,{provider,family,config,text,structural,flow});
    units+=cost;
  }
  function parse(text, options={}) {
    return checked(()=>{
      const record = prepare(text,options);
      Object.defineProperty(record.model,'mermaidType',{value:record.family.mermaidType,enumerable:true});
      if (builtins.has(record.provider)) snapshot(record);
      records.set(record.model,record);
      return record.model;
    });
  }
  function render(source, options={}, renderer=native) {
    const revision=cache?.version;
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
      if(record.shape && !record.shape.every(unchanged))unsupportedEdit(family);
      // Parsing alone does not need a transfer. After structural validation,
      // project the original captions and direction, even on an edited first
      // draw. All later changes travel separately as model edits.
      if(record.flowSource!==undefined){
        record.flow=flowFields(model,record.flowSource,record.labels?record:undefined);
        record.flowSource=undefined;
      }
      // Even a no-op validation reads the clock before copying the options.
      // Preserve that observable getter on a fresh source, never on a cache hit.
      const dates=model || record.checkClock ? checked(()=>validateForDrawing(record,options.now),family) : undefined;
      try {
        const drawing=text;
        // Source and edge limits are parse-time contracts. Count only the
        // authored source, never generated option headers or typed fields.
        // Start with an own field so V8 does not clone an arbitrary caller
        // shape and then extend it on every draw. The spread must still read
        // getters, including config, before restoring the merged front matter.
        const drawingOptions={config,...options,responsive,limit:drawing.length,maxEdges:undefined};
        drawingOptions.config=config;
        if(record.maxEdges>5000)drawingOptions[expandedEdges]=record.maxEdges;
        const updates=dates??modelEdits(record,syntax);
        // Keep an edit separate from the immutable graph. A one-off
        // source should not pin a second copy in WebAssembly memory.
        const result=renderer.render(drawing,drawingOptions,updates,
          record.key ?? (typeof source==='string' && arguments[1]===undefined && family.type!=='gantt'),
          record.flow,typeof source!=='string' || record.key!==undefined,revision);
        if(record.version!==undefined)publishValidation(record);
        return result;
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
