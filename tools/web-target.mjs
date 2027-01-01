// The native and WASI code have no host effects. Only the browser target
// can ask its host about fonts. Blood checks every effect explicitly, so
// compile a private copy of the renderer with that service in its scope.
// Never change the native sources or keep two copies of the algorithms.
import {mkdtempDisposableSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const target=mkdtempDisposableSync(join(tmpdir(),'siren-canvas-'));
try {
  const cwd=target.path;
  const pkg=readFileSync('package.blood','utf8')
    .replace('symbols: [','common: Link { ld_flags: ["--allow-undefined"] }, symbols: ["siren_text_width", "siren_inline", ')
    .replace('    entry: "siren.main"','');
  writeFileSync(join(cwd,'package.blood'),pkg);
  const files=readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.blood') && f!=='wasi.blood');
  assert.equal(new Set(files.map(file=>file.replaceAll('/','_'))).size,files.length,'Ambiguous browser target paths');
  for(const file of files) {
    const src=readFileSync(join('src',file),'utf8');
    // Top-level functions in the renderer are plain named functions.
    // Insert the effect before any failure row, leaving all bodies intact.
    let text=src.replace(/^((?:priv |pub )?fn [a-zA-Z0-9_]+\s*\([^{}]*?\)(?:\s*->\s*[^{}]*?)?)(?=\s+(?:fails\s*)?\{)/gm,
      '$1 needs { Canvas }');
    if(file==='text/inline.blood'){
      const hook='    // Browser inline measurement hook\n    0.0';
      assert.equal(text.split(hook).length,2);
      text=text.replace(hook,'    Canvas.inline_value(std.bytes.of_str(text).view_of(),size,field)');
    }
    if(file==='text/measurer.blood') {
      const needle='    // Browser text measurement hook';
      assert.ok(text.includes(needle));
      text=text.replace(needle,`    let host = Canvas.width(std.bytes.of_str(text).view_of(),size,style)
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
  execFileSync('blood',['build','siren','--target','wasm32-unknown-unknown','--emit','cdylib','--release',
    '--opt','z','--wasm-stack-size','262144','-o',resolve('dist/siren-web.wasm')],{cwd,stdio:'inherit'});
} finally {
  target.remove();
}
