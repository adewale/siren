export function forgetTextWidths() {
  fontGeneration++;
}
export function mount(element,text,options={}) {
  return mountWith({parse,render},element,text,options);
}
