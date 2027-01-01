// Browser-only adapter for the synchronous Blood renderer. Rendering the
// initial text also validates hidden mounts. Cache only the natural size
// while the element is visible and retains its font settings.
let naturalDrawings=new WeakMap();
export function forgetTextWidths() {
  fontGeneration++;
  naturalDrawings=new WeakMap();
}
const mountedEngine={
  parse(source,options) {
    const prepared={source};
    const drawing=render(source,options);
    if (options.maxWidth===undefined) naturalDrawings.set(prepared,{options,drawing});
    return prepared;
  },
  render(prepared,options) {
    const previous=naturalDrawings.get(prepared);
    if (previous && options.maxWidth===undefined &&
        ['idPrefix','fontFamily','fontFamilyMono','fontSize','responsive','links','images','outputLimit','limit','maxEdges'].every(
          key=>previous.options[key]===options[key])) return previous.drawing;
    const drawing=render(prepared.source,options);
    if(options.maxWidth===undefined) naturalDrawings.set(prepared,{options,drawing});
    return drawing;
  }
};
export function mount(element,text,options={}) {
  return mountWith(mountedEngine,element,text,options);
}
