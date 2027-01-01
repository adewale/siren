// Reconstitute source only where the host has supplied settings or edited
// public fields. No layout or SVG work is done by these codecs.
function configuration(config, indent='  ', stack=new Set()) {
  if (!config || typeof config!=='object' || stack.has(config) || indent.length>64) return '';
  stack.add(config);
  let lines='';
  for(const [key,value] of Object.entries(config)) {
    if(!/^[\w.-]+$/.test(key) || value==null) continue;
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

function configuredText(pre, config) {
  const settings=configuration(config);
  const title=pre.title ? 'title: '+pre.title.replace(/[\r\n]/g,' ')+'\n' : '';
  const header=title+(settings?'config:\n'+settings:'');
  return (header?'---\n'+header+'---\n':'')+pre.text;
}

function editableSource({model:m,family,config}, syntax) {
  if(family.type!=='pie' && family.type!=='info') return;
  const rows=[family.type+(m.showData?' showData':'')];
  const line=value=>syntax.writtenCodes(String(value)).replace(/[\r\n]/g,' ');
  if(m.title) rows.push('title '+line(m.title));
  if(m.accTitle) rows.push('accTitle: '+line(m.accTitle));
  if(m.accDescr) rows.push('accDescr {\n'+syntax.writtenCodes(m.accDescr)+'\n}');
  if(family.type==='pie'){
    for(const [label,value] of m.sections) {
      rows.push(JSON.stringify(syntax.writtenCodes(label))+' : '+Number(value));
    }
  }
  return configuredText({text:rows.join('\n')},config);
}
function snapshot(record,syntax) {
  record.initial = editableSource(record,syntax);
  if(record.family.type==='flowchart') {
    record.labels = new Map(Array.from(record.model.nodes,([id,v])=>[id,{text:v.text,labelType:v.labelType}]));
    record.direction = record.model.direction;
  }
}

// A public label can contain literal Mermaid codes or HTML entities.
// Protect the former before restoring placeholders from parsed input.
// Keep each line break separate so blank lines survive re-serialization.
function flowModelLabel(text,syntax) {
  const raw=text.replace(/&#(?:x[\da-f]+|\d+);|#(?=\w+;)|["\\]|\r\n?|\n/gi,token=>{
    if(token.endsWith('\n'))return '<br/>';
    if(token.startsWith('&')){
      const char=syntax.decodeEntities(token);
      return char===token?'&#35;'+token.slice(2):'#'+char.codePointAt(0)+';';
    }
    return '#'+token.charCodeAt(0)+';';
  });
  return syntax.writtenCodes(raw);
}

function drawingSource(record,syntax) {
  const {model,text}=record;
  if(record.initial!==undefined) {
    const current=editableSource(record,syntax);
    if(current!==record.initial) return current;
  }
  if(record.labels) {
    let source=text;
    if(model.direction!==record.direction && /^(LR|RL|TD|TB|BT)$/.test(model.direction)) {
      // Match the graph header as a whole, including ELK and the
      // single-character direction aliases accepted by the lexer.
      source=source.replace(/^([ \t]*(?:graph|flowchart(?:-elk)?))\b(?:[ \t]*(?:(?:LR|RL|TD|TB|BT|BR|v)\b|[<>^]))?/m,
        (_,header)=>header+' '+model.direction);
    }
    // A later node declaration updates its label while retaining edge order.
    for(const [id,node] of model.nodes) {
      const old=record.labels.get(id);
      if(old && old.text===node.text && old.labelType===node.labelType) continue;
      if(!/^[\p{L}\p{N}_./-]+$/u.test(id)) continue;
      // A shape-data label defaults to markdown. Retain the node's
      // actual mode and protect literal text from the YAML string lexer.
      const mode=node.labelType==='markdown'?'markdown':'text';
      const label=flowModelLabel(String(node.text??id),syntax);
      source+='\n'+id+'@{ labelType: '+mode+', label: "'+label+'" }';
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
    case 'gantt':
      model.getTasks(now);
      break;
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
