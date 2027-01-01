import {WASI} from 'node:wasi';
import {readFileSync,writeFileSync,mkdtempDisposableSync,openSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// Match the stream ABI. Capture all bytes, including any partial output
// before an error. Compilation is shared, memory and file handles are not.
export function streamHost(bytes,run) {
  const mod=new WebAssembly.Module(bytes);
  const dir=mkdtempDisposableSync(join(tmpdir(),'siren-wasi-'));
  const input=join(dir.path,'input'), output=join(dir.path,'output');
  function draw(source) {
    writeFileSync(input,source);
    const stdin=openSync(input,'r');
    try {
      const stdout=openSync(output,'w');
      try {
        const wasi=new WASI({version:'preview1',stdin,stdout,returnOnExit:true});
        const instance=new WebAssembly.Instance(mod,wasi.getImportObject());
        const status=wasi.start(instance);
        const svg=readFileSync(output,'utf8');
        if(status===0) return svg;
        assert.equal(status,1);
        assert.equal(svg,'','WASI returned partial output on rejection');
        return null;
      } finally {closeSync(stdout)}
    } finally {closeSync(stdin)}
  }
  try {return run(draw)}
  finally {dir.remove()}
}
