export function forgetTextWidths() {
  fontGeneration++;
}
export function mount(element,text,options={}) {
  // A mounted drawing keeps its text. Blood reads it again on each draw, so
  // displaying a diagram needs no JavaScript model. Settings edited in place
  // wait for update(), as they did when the model held them.
  const copy=value=>Array.isArray(value)?value.map(copy):value && typeof value==='object'
    ?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,copy(item)])):value;
  const keep=(source,inputs)=>({source,inputs:{...inputs,config:copy(inputs.config)}});
  const draw=({source,inputs},settings)=>render(source,{...settings,...inputs});
  return mountWith({parse:keep,render:draw},element,text,options);
}
