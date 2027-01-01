// Build one self-contained browser module without replacing the normal outputs.
// Use the same locked source, compiler, parser generator and adapter as build:web.
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempDisposableSync,readFileSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {checkout} from './checkout.mjs';

export function buildSubset(families,output='dist/subset') {
  const types=[...new Set(families)];
  const core=readFileSync('src/core.blood','utf8');
  const available=new Set(Array.from(core.matchAll(/(?:let result = |else )if kind == "(\w+)" \{/g),m=>m[1]));
  if(!types.length) throw Error('Usage: node tools/subset.mjs flowchart pie');
  for(const type of types) {
    if(!available.has(type)) throw Error('Unknown diagram type '+JSON.stringify(type)+'. Choose from '+[...available].sort().join(', '));
  }
  mkdirSync(output,{recursive:true});
  // A failed compile leaves the last good selection intact. Stage on the
  // output filesystem so even concurrent builds publish complete modules.
  const stage=mkdtempDisposableSync(join(output,'.siren-subset-'));
  try {
    const cwd=resolve(stage.path);
    for(const name of ['package.blood','upstream.lock','src','js']) cpSync(name,join(cwd,name),{recursive:true});
    const env={...process.env,PELE:resolve(checkout)};
    for(const tool of ['model-binding','web-target','embed']) {
      execFileSync(process.execPath,[resolve('tools',tool+'.mjs'),'--subset',...types],{cwd,env,stdio:'inherit'});
    }
    const path=join(output,'index.js');
    renameSync(join(cwd,'dist/index.js'),path);
    console.log('Built '+path+' ('+types.join(', ')+')');
    return path;
  } finally {
    stage.remove();
  }
}

if(import.meta.main) buildSubset(process.argv.slice(2));
