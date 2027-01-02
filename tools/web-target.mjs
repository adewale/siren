// The native and WASI code have no host effects. Only the browser target
// can ask its host about fonts. Blood checks every effect explicitly, so
// compile a private copy of the renderer with that service in its scope.
// Never change the native sources or keep two copies of the algorithms.
import {mkdtempDisposableSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const selected=process.argv[2]==='--subset' ? new Set(process.argv.slice(3)) : null;

// Drop unreachable branches before Blood's ordinary reachability analysis.
// Keep the detector complete so a missing family and unknown syntax still
// produce the same public diagnostics as an unregistered diagram.
function selectDispatch(source) {
  const first='    let result = ';
  const last='        else { fail .Unsupported }';
  const start=source.indexOf(first),end=source.indexOf(last,start);
  assert.ok(start>=0 && end>start,'Missing diagram dispatch');
  const branches=source.slice(start+first.length,end).trimEnd().split('\n        else ');
  const keep=branches.filter(branch=>{
    const type=branch.match(/^if kind == "(\w+)" \{ [^\n]+ \}$/)?.[1];
    assert.ok(type,'Unexpected diagram dispatch: '+branch);
    return selected.has(type);
  });
  assert.ok(keep.length && keep.length===selected.size,'Unrecognized diagram selection');
  return source.slice(0,start)+first+keep.join('\n        else ')+'\n'+source.slice(end);
}

const target=mkdtempDisposableSync(join(tmpdir(),'siren-canvas-'));
try {
  const cwd=target.path;
  let pkg=readFileSync('package.blood','utf8')
    .replace('symbols: [','common: Link { ld_flags: ["--allow-undefined"] }, symbols: ["siren_text_width", "siren_inline", ')
    .replace('    entry: "siren.main"','');
  const omitCounter=selected && !selected.has('flowchart');
  // Only the web binding owns an instance-scoped graph cache. The raw
  // library, addon and non-flowchart subsets keep their existing ABI.
  const handles=omitCounter?[]:['prepare','render','release'];
  for(const op of handles)pkg=pkg.replace('symbols: [','symbols: ["siren_flow_'+op+'", ');
  if(omitCounter) pkg=pkg.replace('"siren_edge_count", ','');
  writeFileSync(join(cwd,'package.blood'),pkg);
  const files=readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.blood') && f!=='wasi.blood');
  assert.equal(new Set(files.map(file=>file.replaceAll('/','_'))).size,files.length,'Ambiguous browser target paths');
  for(const file of files) {
    let src=readFileSync(join('src',file),'utf8');
    if(selected && file==='core.blood') src=selectDispatch(src);
    if(file==='diagrams/flow_handles.blood'){
      for(const op of handles){
        const fn='fn flow_handle_'+op+'(';
        assert.equal(src.split('priv '+fn).length,2);
        src=src.replace('priv '+fn,'@export("siren_flow_'+op+'")\npub '+fn);
      }
    }
    if(omitCounter && file==='exports.blood') {
      // Exporting the flowchart edge counter would retain its entire parser.
      const counter='@export("siren_edge_count")';
      assert.equal(src.split(counter).length,2);
      src=src.replace(counter,'');
    }
    // Top-level functions in the renderer are plain named functions.
    // Insert the effect before any failure row, leaving all bodies intact.
    let text=src.replace(/^((?:priv |pub )?fn [a-zA-Z0-9_]+\s*\([^{}]*?\)(?:\s*->\s*[^{}]*?)?)(?=\s+(?:fails\s*)?\{)/gm,
      '$1 needs { Canvas }');
    if(file==='exports.blood'){
      // Web callers opt in to receiving an oversized result while Blood
      // still owns its bytes. Keep the legacy caller-owned buffer ABI for
      // raw hosts. Field 5 on the inline channel carries the completed SVG.
      const needle='            if size<=out.len() {';
      assert.equal(text.split(needle).length,2);
      text=text.replace(needle,`            if (turn & 32)!=0 && size>out.len() && head.len()<=out.len() {
                let sent=Canvas.inline_value(value.drawing,0.0,5)
                return transfer(head,mut out)
            }
${needle}`);
    }
    // Canvas consumes the borrowed bytes synchronously. Keep ownership
    // of the text in Blood until the host returns. Where the original source
    // is itself a transient loop slice, the caller owns a small clone.
    if(file==='text/inline.blood'){
      const hook='    // Browser inline measurement hook\n    0.0';
      assert.equal(text.split(hook).length,2);
      text=text.replace(hook,'    Canvas.inline_value(text,size,field)');
    }
    if(file==='text/measurer.blood') {
      const needle='    // Browser text measurement hook';
      assert.ok(text.includes(needle));
      text=text.replace(needle,`    let host = Canvas.width(text,size,style)
    if host >= 0.0 { return host }
`+needle);
    }
    writeFileSync(join(cwd,file.replaceAll('/','_')),text);
  }
  writeFileSync(join(cwd,'canvas.blood'),`namespace siren
extern service Canvas {
    fn inline_value(text:[u8],size:f64,field:u32) -> f64 = "siren_inline"
    fn width(text:[u8],size:f64,style:u32) -> f64 = "siren_text_width"
}
`);
  const profile=process.argv[2]==='--speed'?['--opt','3']:
    ['--lto',selected || process.argv[2]==='--small'?'full':'thin','--opt','z'];
  execFileSync('blood',['build','siren','--target','wasm32-unknown-unknown','--emit','cdylib','--release',
    // Full linking reduces bytes but slows first draws. Reserve it for
    // explicitly size-oriented builds, including family selections.
    ...profile,'--wasm-stack-size','262144','-o',resolve('dist/siren-web.wasm')],{cwd,stdio:'inherit'});
} finally {
  target.remove();
}
