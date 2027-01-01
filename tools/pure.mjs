// Generate the dependency from the very same Blood files used by the CLI.
// Keep the permission boundary in a manifest checked by the compiler.
import {cpSync, mkdirSync, rmSync, readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {basename, join} from 'node:path';
import assert from 'node:assert/strict';

const cwd='dist/pure', root=join(cwd,'siren');
const toolchain=readFileSync('package.blood','utf8').match(/toolchain: "([^"]+)"/)[1];
const config=(name,body)=>writeFileSync(join(cwd,name),body+'\n');
rmSync(cwd,{recursive:true,force:true});
mkdirSync(join(cwd,'consumer'),{recursive:true});
cpSync('src',join(root,'src'),{recursive:true,filter:path=>{
  if(['exports.blood','wasi.blood','flow_handles.blood'].includes(basename(path)))return false;
  if(path.endsWith('.blood'))assert.doesNotMatch(readFileSync(path,'utf8'),/^\s*(?:extern |@export\(|unsafe \{)| needs\s*\{/m,path);
  return true;
}});
for(const name of ['LICENSE','LICENSE.pele','LICENSE.blood.txt','UNICODE-LICENSE.txt'])cpSync(name,join(root,name));
config('siren/package.blood','Package { name: "siren", caps: [] }');
config('consumer/package.blood','Package { name: "consumer", deps: [Dep { name: "siren" }], caps: [] }');
config('workspace.blood','Workspace { toolchain: "'+toolchain+'", members: ["siren","consumer"] }');
cpSync('tests/pure.blood.in',join(cwd,'consumer/check.blood'));
for(const args of [['check'],['test','consumer','--engine','native']])
  execFileSync('blood',args,{cwd,stdio:'inherit'});
console.log('Copy dist/pure/siren into a Blood workspace as a local dependency.');
