export function forgetTextWidths() {
  fontGeneration++;
}
export function mount(element,text,options={}) {
  // A mounted drawing keeps its text. Blood reads it again on each draw, so
  // displaying a diagram needs no JavaScript model.
  const keep=(source,inputs)=>({source,inputs});
  const draw=({source,inputs},settings)=>render(source,{...settings,...inputs});
  return mountWith({parse:keep,render:draw},element,text,options);
}
