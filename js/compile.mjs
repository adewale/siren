#!/usr/bin/env node
// Precompile static documents without shipping an interactive renderer.
import {readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {render} from '../dist/index.js';

const {values,positionals}=parseArgs({allowPositionals:true,options:{
  output:{type:'string',short:'o'},help:{type:'boolean',short:'h'},
  'no-links':{type:'boolean'},'no-images':{type:'boolean'}
}});
if (values.help || positionals.length>1) {
  console.error('Usage: siren-compile [--no-links] [--no-images] [-o new.svg] [source.mmd]');
  if(!values.help) process.exitCode=2;
} else {
  try {
    const source=readFileSync(positionals[0]??0,'utf8');
    const {svg}=render(source,{links:!values['no-links'],images:!values['no-images']});
    // Complete rendering before creating any destination, and refuse to
    // clobber either the original source or an existing output.
    if(values.output) writeFileSync(values.output,svg,{flag:'wx'});
    else process.stdout.write(svg);
  } catch(e) {
    console.error(e.message);
    process.exitCode=1;
  }
}
