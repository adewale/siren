// mountWith already owns the natural drawing. A second cache here would
// hide changes to padding and to fonts that become available after parse.
export function forgetTextWidths() {
  fontGeneration++;
}
const mountedEngine={
  parse(source,options) {
    render(source,options); // Validate even when the mount is hidden.
    return {source};
  },
  render(prepared,options) {
    return render(prepared.source,options);
  }
};
export function mount(element,text,options={}) {
  return mountWith(mountedEngine,element,text,options);
}
