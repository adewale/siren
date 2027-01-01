// Reconstitute source only where the host has supplied settings or edited
// public fields. No layout or SVG work is done by these codecs.
function configuration(config, indent='  ', stack=new Set()) {
  if (!config || typeof config!=='object' || stack.has(config) || indent.length>64) return '';
  stack.add(config);
  let lines='';
  for(const [key,value] of Object.entries(config)) {
    if(!/^[\p{L}\p{N}_.-][\p{L}\p{N}_. -]*$/u.test(key) || value==null) continue;
    if(typeof value==='object' && !Array.isArray(value)){
      const children=configuration(value,indent+'  ',stack);
      if(children) lines+=indent+key+':\n'+children;
    } else if(['string','number','boolean'].includes(typeof value) && !/[\n\r]/.test(value)) {
      lines+=indent+key+': '+String(value)+'\n';
    }
  }
  stack.delete(config);
  return lines;
}

function configuredText(pre, config, keepComments=false) {
  const settings=configuration(config);
  const title=pre.title ? 'title: '+pre.title.replace(/[\r\n]/g,' ')+'\n' : '';
  const header=title+(settings?'config:\n'+settings:'');
  return (header?'---\n'+header+'---\n':'')+(keepComments?pre.withComments:pre.text);
}

// The public FlowDb has resolved node overrides, product expansion and
// explicit edge IDs. Give Blood the ordered values before exposing any
// mutable public object. Keep original source for diagnostics and features
// that this model cannot express (in particular, an unpaired tail marker).
function flowFields(m,source) {
  if(!m.nodes.size || m.nodes.size>2048 || m.edges.length>5000 || m.subgraphs.length>512 ||
      m.tooltips.size || m.defaultInterpolate ||
      /[\0\x01]|<[-.=]|(?:^|[\s\])}])[ox][-.=]{2}|#\w+;|\\,|(?:^|[\s;])(?:click|style)\s/.test(source))return;
  const shapes={square:'rect',round:'rounded',lean_right:'lean-r',lean_left:'lean-l',
    trapezoid:'trap-b',inv_trapezoid:'trap-t'};
  const styles=[];
  for(const [name,def] of m.classes)styles.push('def',name,def.styles.join(','));
  if(m.defaultEdgeStyle)styles.push('link','default',m.defaultEdgeStyle.join(','));
  // The pinned parser preserves the legacy BR spelling. Blood lays it
  // out top to bottom, even when an edit later changes the direction.
  const direction=m.direction==='BR'?'TB':m.direction;
  if(!/^(LR|RL|TD|TB|BT)$/.test(direction))return;
  const fields=['flow/1',direction,m.nodes.size,m.edges.length,m.subgraphs.length];
  const mode=n=>n.labelType==='markdown'?'markdown':'text';
  for(const [id,n] of m.nodes){
    if(typeof n.text!=='string' || n.text.endsWith('\n') || n.link || n.icon || n.img ||
        n.styles.length || n.form || n.type==='collapsedGroup')return;
    fields.push(id,shapes[n.type]??n.type??'rect',n.text,mode(n),n.classes.join(' '));
  }
  for(const [i,e] of m.edges.entries()){
    if(m.nodes.has(e.id) || !e.id ||
        !m.nodes.has(e.start) || !m.nodes.has(e.end) || e.type==='INVALID' || !e.length)return;
    if(e.classes.length)styles.push('class',e.id,e.classes.join(' '));
    if(e.style)styles.push('link',String(i),e.style.join(','));
    if(e.interpolate!=null && typeof e.interpolate!=='string')return;
    if(e.interpolate)styles.push('curve',e.id,e.interpolate);
    fields.push(e.start,e.end,e.id,e.type,e.stroke==='normal'?'':e.stroke,Math.min(e.length,10),e.text,mode(e));
  }
  for(const group of m.subgraphs){
    if(group.metadata ||
        group.nodes.length>m.nodes.size || group.nodes.some(id=>!m.nodes.has(id)))return;
    if(group.classes.length)styles.push('class',group.id,group.classes.join(' '));
    // A missing title can have the default markdown mode too.
    if(group.labelType!=='markdown' && group.title.startsWith('\x60'))return;
    const title=group.title && group.labelType==='markdown'?'\x60'+group.title+'\x60':group.title;
    fields.push(group.id,title,group.dir??'',group.nodes.length);
    for(let i=group.nodes.length-1;i>=0;i--)fields.push(group.nodes[i]);
  }
  for(const value of styles)fields.push(value);
  // YAML escapes can introduce control characters absent from the source.
  let units=fields.length;
  for(const field of fields){
    if(Number.isSafeInteger(field))continue;
    // In particular, never let join() coerce an array supplied by YAML.
    if(typeof field!=='string')return;
    units+=field.length;
    if(units>262144 || /[\0\x01]/.test(field))return;
  }
  const value=fields.join('\0');
  if(value.length<=262144)return value+'\x01';
}

// A numeric Map entry is already a number, and captions are already model
// text. Reconstructing Mermaid here would re-interpret literal braces, entity
// codes, quotes and comments, and its number lexer rejects exponent notation.
// Send typed fields to Blood using the same separate slice as graph edits.
// Decode the pinned parser's private placeholders exactly once.
function chartFields({model:m,family},syntax) {
  const label=value=>{
    if(value==null)return '';
    if(typeof value!=='string' || value.includes('\0'))throw new TypeError('A model caption must be text without NUL.');
    return syntax.decodeEntities(value);
  };
  const fields=[family.type,label(m.title),label(m.accTitle),label(m.accDescr)];
  if(family.type==='pie'){
    if(!(m.sections instanceof Map)) throw new TypeError('Pie sections must be a Map.');
    fields.push(m.showData?'1':'0');
    for(const [name,value] of m.sections){
      if(!Number.isFinite(value) || value<0)
        throw new SirenError('semantic','Pie values must be finite and nonnegative.',family);
      fields.push(label(name),String(value));
    }
  }
  return fields.join('\0');
}
// Both runtime validation and the machine-readable family table are
// derived from the registered provider. An empty editable list means
// that drawing retains the original source and requires a fresh parse.
function modelDescriptor(provider) {
  const type=provider.type;
  const graph=type==='flowchart' || type==='swimlane';
  const chart=type==='pie' || type==='info';
  const editable=chart ? ['title','accTitle','accDescr'] : graph ?
    ['title','direction','nodes.*.text','nodes.*.labelType','edges.*.text','edges.*.labelType'] : [];
  if(type==='pie')editable.push('sections','showData');
  return {type,section:provider.section??type,keepComments:provider.keepComments===true,
    math:!!provider.math,transfer:graph?'graph-edits':chart?'chart-fields':type==='gantt'?'schedule':'source',editable};
}

// Track the original references and scalar values of source-backed fields.
// Iterative traversal visits an aliased or cyclic object only once. Comparing
// Maps in insertion order and retaining separate object references catches
// structural edits even when a pair of edges has identical labels and IDs.
function sourceShape(record,descriptor) {
  const {model}=record;
  const rootMutable=new Set(descriptor.editable);
  const graph=descriptor.transfer==='graph-edits';
  const schedule=descriptor.transfer==='schedule';
  const labels=graph ? new Set([...model.nodes.values(),...model.edges]) : null;
  const tasks=schedule ? new Set(model.tasks) : null;
  if(schedule)for(const name of ['now','work','includeSet','excludeSet','excludedDays','datedTokens'])rootMutable.add(name);
  const pending=[model],seen=new Set(),shape=[];
  while(pending.length){
    const object=pending.pop();
    if(!object || typeof object!=='object' || seen.has(object))continue;
    seen.add(object);
    let keys,values;
    if(Array.isArray(object))values=object.slice();
    else if(object instanceof Map) {
      values=[];
      for(const [k,v] of object)values.push(k,v);
    } else if(object instanceof Set)values=[...object];
    else if(object instanceof Date)values=[+object];
    else {
      let ignore;
      if(object===model)ignore=rootMutable;
      else if(labels?.has(object))ignore=graphCaptionFields;
      else if(tasks?.has(object))ignore=scheduleResults;
      keys=Object.keys(object).filter(key=>!ignore?.has(key));
      values=keys.map(key=>object[key]);
      shape.push({object,keys,values,ignore});
    }
    if(!keys)shape.push({object,values});
    for(const value of values)if(value && typeof value==='object')pending.push(value);
  }
  return shape;
}
const graphCaptionFields=new Set(['text','labelType']);
const scheduleResults=new Set(['startTime','endTime','renderEndTime','manualEndTime','processed']);

function unchanged({object,keys,values,ignore}) {
  if(keys){
    let count=0;
    for(const key in object)if(Object.hasOwn(object,key) && !ignore?.has(key))count++;
    if(count!==keys.length)return false;
    for(let i=0;i<keys.length;i++)
      if(!Object.hasOwn(object,keys[i]) || !Object.is(object[keys[i]],values[i]))return false;
  } else if(Array.isArray(object)){
    if(object.length!==values.length)return false;
    for(let i=0;i<values.length;i++)if(!Object.is(object[i],values[i]))return false;
  } else if(object instanceof Map) {
    if(object.size*2!==values.length)return false;
    let i=0;
    for(const [k,v] of object)if(!Object.is(values[i++],k) || !Object.is(values[i++],v))return false;
  } else if(object instanceof Set){
    if(object.size!==values.length)return false;
    let i=0;
    for(const v of object)if(!Object.is(values[i++],v))return false;
  } else return Object.is(+object,values[0]);
  return true;
}

function unsupportedEdit(family){
  throw new SirenError('semantic','Unsupported '+family.type+' model edit. Parse the updated source before drawing.',family);
}

function chartValues(model) {
  const values=[model.title,model.accTitle,model.accDescr,model.showData];
  if(model.sections instanceof Map){
    for(const [name,value] of model.sections)values.push(name,value);
  } else values.push(model.sections);
  return values;
}
function snapshot(record) {
  const descriptor=modelDescriptor(record.provider);
  record.shape=sourceShape(record,descriptor);
  if(descriptor.transfer==='chart-fields')record.chart=chartValues(record.model);
  if(descriptor.transfer==='graph-edits') {
    record.labels = new Map(Array.from(record.model.nodes,([id,v])=>[id,{text:v.text,labelType:v.labelType}]));
    record.direction = record.model.direction;
    record.title = record.model.title;
    record.edges = record.model.edges.map(({id,text,labelType})=>({id,text,labelType}));
  }
}

// Send changed labels separately from Mermaid source. In particular, editing
// one edge of a Cartesian product must not rename all its siblings. A NUL
// cannot occur in XML. Reject it instead of silently changing a caption.
function modelEdits(record,syntax){
  // Authored text follows the source parser even when it contains control
  // characters. Only a *changed* public model needs the field protocol.
  if(record.chart){
    const values=chartValues(record.model);
    if(values.length!==record.chart.length || values.some((v,i)=>!Object.is(v,record.chart[i])))
      return chartFields(record,syntax);
    return;
  }
  if(!record.labels)return;
  const {model}=record;
  const fields=[];
  const clean=value=>{
    if(typeof value!=='string' || value.includes('\0'))unsupportedEdit(record.family);
    return value;
  };
  function add(key,kind,text){
    if(kind!=null && kind!=='text' && kind!=='markdown')unsupportedEdit(record.family);
    fields.push(clean(key),kind==='markdown'?'markdown':'text',syntax.decodeEntities(clean(text??'')));
  }
  if(model.direction!==record.direction){
    if(!/^(LR|RL|TD|TB|BT)$/.test(model.direction))unsupportedEdit(record.family);
    add('d','text',model.direction);
  }
  if(model.title!==record.title)add('t','text',model.title);
  for(const [id,node] of model.nodes){
    const old=record.labels.get(id);
    if(old && (old.text!==node.text || old.labelType!==node.labelType))add('n'+id,node.labelType,node.text??id);
  }
  model.edges.forEach((edge,i)=>{
    const old=record.edges[i];
    if(old && (old.text!==edge.text || old.labelType!==edge.labelType))add('e'+i+':'+old.id,edge.labelType,edge.text);
  });
  if(fields.length)return fields.join('\0');
}

// Several provider contracts defer validation until draw time. Reuse the
// public model for those checks, including references to later declarations.
function validateForDrawing({model,family}, now) {
  switch(family.type){
    case 'xychart':
      if (!model.plots.length) throw new SirenError('semantic','No Plot to render, please provide a plot with some data',family);
      break;
    case 'gantt': {
      // Public validation has already resolved dependencies, exclusions
      // and local calendar durations. Preserve the actual instants,
      // including both occurrences of a repeated autumn clock hour.
      const fields=['gantt'];
      for(const task of model.getTasks(now)) {
        const start=+task.startTime, end=+task.endTime;
        if(!Number.isFinite(start) || !Number.isFinite(end))fields.push('','','');
        else fields.push(start,end,+(task.renderEndTime??task.endTime));
      }
      return fields.join('\0');
    }
    case 'block':
      for(const block of [model.root,...model.blocks]){
        if (block.children?.length && block.columns!==undefined &&
            (block.columns===0 || !Number.isInteger(block.columns))) {
          throw new SirenError('semantic','Columns must be an integer !== 0.',family);
        }
      }
      break;
    case 'c4':
      for(const rel of model.rels) {
        if (rel.fromAttr || rel.toAttr || !model.getC4Shape(rel.from) || !model.getC4Shape(rel.to))
          throw new SirenError('semantic','C4 rel "'+rel.from+'" -> "'+rel.to+'" references an unknown shape or boundary',family);
      }
  }
}

// The native parser rejects cycles. Only reconstruct the diagnostic on
// rejection, so valid drawings pay for a single topological traversal.
// A node left after removing sources can be downstream of a cycle.
// Follow its first remaining predecessor until a node actually repeats.
function sankeyDiagnostic({model,family}) {
  const incoming=model.nodes.map(()=>[]),outgoing=model.nodes.map(()=>[]);
  for(const {source,target} of model.links){
    incoming[target.index].push(source.index);
    outgoing[source.index].push(target.index);
  }
  const pending=incoming.map(list=>list.length);
  const queue=[];
  pending.forEach((n,i)=>{if(!n)queue.push(i)});
  for(const i of queue)for(const j of outgoing[i])if(!--pending[j])queue.push(j);
  if(queue.length===pending.length)return;
  const visited=new Set();
  let i=pending.findIndex(Boolean);
  while(!visited.has(i)){
    visited.add(i);
    i=incoming[i].find(j=>pending[j]);
  }
  throw new SirenError('semantic','Sankey diagrams cannot have circular links, and "'+model.nodes[i].id+'" is part of one.',family);
}
