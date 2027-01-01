// Optional, local Linux binding. The default build and package never
// compile C or distribute a machine-specific shared object.
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempDisposableSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';

if(process.platform!=='linux')throw Error('The local Node-API build currently supports Linux only.');
const include=process.env.NODE_INCLUDE??resolve(process.execPath,'../../include/node');
for(const file of [join(include,'node_api.h'),'dist/siren-web.wasm','dist/model-syntax.js']){
  if(!existsSync(file))throw Error('Missing '+file+'. Run npm run build:web and set NODE_INCLUDE to the directory containing node_api.h.');
}
const stage=mkdtempDisposableSync('dist/.addon-');
try{
  const lib=join(stage.path,'siren.a');
  const binary=join(stage.path,'siren.node');
  const run=(cmd,args)=>execFileSync(cmd,args,{stdio:'inherit'});
  run('blood',['build','siren','--release','--emit','staticlib','--emit-header',join(stage.path,'siren.h'),'-o',lib]);
  run(process.env.CC??'cc',['-O2','-fPIC','-shared','-fvisibility=hidden','-Wl,--exclude-libs,ALL',
    '-I'+include,'-I'+stage.path,'js/native.c',lib,'-lpthread','-lm','-ldl','-o',binary]);
  renameSync(binary,'dist/siren.node');
  run(process.execPath,['tools/embed.mjs','--addon']);
}finally{stage.remove()}
