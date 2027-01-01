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
function snapshot(record,syntax) {
  // Swimlane delegates parsing to flowchart and uses the same node and
  // expanded edge identities. Keep each family's own header on replay.
  if(record.family.type==='flowchart' || record.family.type==='swimlane') {
    record.labels = new Map(Array.from(record.model.nodes,([id,v])=>[id,{text:v.text,labelType:v.labelType}]));
    record.direction = record.model.direction;
    record.title = record.model.title;
    record.edges = record.model.edges.map(({text,labelType})=>({text,labelType}));
  }
}

// Send changed labels separately from Mermaid source. In particular, editing
// one edge of a Cartesian product must not rename all its siblings. A NUL
// cannot occur in XML. Strip it before using it as the field delimiter.
function modelEdits(record,syntax){
  if(record.model && (record.family.type==='info' || record.family.type==='pie'))return chartFields(record,syntax);
  if(!record.labels)return;
  const {model}=record;
  const fields=[];
  const clean=value=>String(value).replaceAll('\0','');
  function add(key,kind,text){
    fields.push(clean(key),kind==='markdown'?'markdown':'text',syntax.decodeEntities(clean(text??'')));
  }
  if(model.title!==record.title)add('t','text',model.title);
  for(const [id,node] of model.nodes){
    const old=record.labels.get(id);
    if(old && (old.text!==node.text || old.labelType!==node.labelType))add('n'+id,node.labelType,node.text??id);
  }
  model.edges.forEach((edge,i)=>{
    const old=record.edges[i];
    if(old && (old.text!==edge.text || old.labelType!==edge.labelType))add('e'+i,edge.labelType,edge.text);
  });
  if(fields.length)return fields.join('\0');
}

function drawingSource(record,syntax) {
  const {model,text}=record;
  if(record.labels) {
    let source=text;
    if(model.direction!==record.direction && /^(LR|RL|TD|TB|BT)$/.test(model.direction)) {
      // Map the first diagram token to the retained source. A config
      // key or a line inside a directive can also start with "flowchart".
      const steps=[];
      const pre=syntax.preprocess(source,steps);
      const body=syntax.cleanupComments(pre.withComments,steps);
      const at=syntax.inputOffset(steps,body.search(/\S/));
      source=syntax.normalizeLineBreaks(source);
      source=source.slice(0,at)+source.slice(at).replace(/^(graph|flowchart(?:-elk)?|swimlane-beta)\b(?:[ \t]*(?:(?:LR|RL|TD|TB|BT|BR|v)\b|[<>^]))?/,
        (_,header)=>header+' '+model.direction);
    }
    return source;
  }
  return text;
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
