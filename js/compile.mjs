#!/usr/bin/env node
// Precompile static documents without shipping an interactive renderer.
import {readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {render} from '../dist/node.js';

try {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    output:{type:'string',short:'o'},help:{type:'boolean',short:'h'},
    'no-responsive':{type:'boolean'},'max-width':{type:'string'},'direction-breakpoint':{type:'string'},
    'no-links':{type:'boolean'},'no-images':{type:'boolean'}
  }});
  if (values.help || positionals.length>1) {
    console.error('Usage: siren-compile [--no-responsive] [--max-width px] [--direction-breakpoint px] [--no-links] [--no-images] [-o new.svg] [source.mmd]');
    if(!values.help) process.exitCode=2;
  } else {
    const options={links:!values['no-links'],images:!values['no-images']};
    if(values['no-responsive']) options.responsive=false;
    for(const [key,field] of [['max-width','maxWidth'],['direction-breakpoint','directionBreakpoint']]){
      if(values[key]===undefined) continue;
      const px=Number(values[key]);
      if(!Number.isFinite(px) || px<=0) throw Error('--'+key+' needs a positive width in pixels');
      options[field]=px;
    }
    const source=readFileSync(positionals[0]??0,'utf8');
    const {svg}=render(source,options);
    // Complete rendering before creating any destination, and refuse to
    // clobber either the original source or an existing output.
    if(values.output) writeFileSync(values.output,svg,{flag:'wx'});
    else process.stdout.write(svg);
  }
} catch(e) {
  console.error(e.message);
  process.exitCode=e.code?.startsWith('ERR_PARSE_ARGS_') ? 2 : 1;
}
