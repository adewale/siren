// Optional, local Linux binding. The default build and package never
// compile C or distribute a machine-specific shared object.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempDisposableSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';

if(process.platform!=='linux')throw Error('The local Node-API build currently supports Linux only.');
const include=process.env.NODE_INCLUDE??resolve(process.execPath,'../../include/node');
for(const file of [join(include,'node_api.h'),'dist/siren-web.wasm','dist/model-syntax.js']){
  if(!existsSync(file))throw Error('Missing '+file+'. Run npm run build:web and set NODE_INCLUDE to the directory containing node_api.h.');
}
const stage=mkdtempDisposableSync('dist/.addon-');
try{
  // A concurrent web rebuild may replace either input during compilation.
  // Embed a private snapshot and refuse to publish if its inputs changed.
  const web=['siren-web.wasm','model-syntax.js'];
  for(const file of web)writeFileSync(join(stage.path,file),readFileSync(join('dist',file)));
  const lib=join(stage.path,'siren.a');
  const binary=join(stage.path,'siren.node');
  const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
  run('blood',['build','siren','--release','--emit','staticlib','--emit-header',join(stage.path,'siren.h'),'-o',lib]);
  // Blood registers per-thread cleanup. Keep its code mapped until the
  // thread exits even when a worker is the last Node environment using it.
  run(process.env.CC??'cc',['-Wl,-z,nodelete','-Wl,--gc-sections','-s','-O2','-fPIC','-shared','-fvisibility=hidden','-Wl,--exclude-libs,ALL',
    '-I'+include,'-I'+stage.path,'js/native.c',lib,'-lpthread','-lm','-ldl','-o',binary]);
  run(process.execPath,['tools/embed.mjs','--addon',stage.path]);
  const wrapper=join(stage.path,'native.js');
  run(process.execPath,['--check',wrapper]);
  for(const file of web){
    if(!readFileSync(join(stage.path,file)).equals(readFileSync(join('dist',file))))
      throw Error('Web build changed during addon compilation. Retry after it completes.');
  }
  // The only mutable entry point. An interrupted build leaves the previous
  // wrapper and every file it may lazily load usable by existing workers.
  renameSync(wrapper,'dist/native.js');
}finally{stage.remove()}
