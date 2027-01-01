#!/usr/bin/env node
// Both package commands use this entry point. Keep stdout suitable for a pipe.
import {createReadStream,readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';

const help=`Usage: siren [options] [file.mmd | -]
       siren --editor [file.mmd | -] [-o page.html] [--json]

Render one UTF-8 Mermaid diagram. For rendering, omit the file or use - for stdin.
Write SVG to stdout unless --output, --check, --editor or --json is selected.

  -o, --output FILE          Write a new file. Never overwrite an existing file.
      --editor               Create an offline editor (default siren.html).
                             Omit the file for examples. Use - to embed stdin.
      --check                Render and validate without writing SVG.
      --capabilities         List diagram families and editable model fields.
      --json                 Return a JSON result, or a JSON error on stderr.
      --no-responsive        Omit responsive sizing for print.
      --max-width PX         Try to fit a positive width in pixels.
      --direction-breakpoint PX
                             Allow direction changes below this width.
      --now MS               Set the clock in Unix milliseconds for Gantt.
      --no-links             Remove links.
      --no-images            Remove image references.
  -h, --help                 Show this help.
  -v, --version              Show the package version.

Examples:
  printf 'flowchart LR\\nA-->B\\n' | siren --check --json
  siren --editor diagram.mmd -o review.html
  siren diagram.mmd -o diagram.svg
  siren --check --json diagram.mmd

Exit codes: 0 success, 1 invalid value, input or output failure, 2 usage error.
siren-compile accepts the same options.`;

const args=process.argv.slice(2);
// parseArgs can fail before returning values. Still honor --json for errors,
// but a file named --json after the option terminator is an ordinary path.
const stop=args.indexOf('--');
const json=args.slice(0,stop<0?args.length:stop).includes('--json');
const fail=(code,message,status=1)=>{throw Object.assign(new Error(message),{code,status})};
const reply=value=>process.stdout.write(JSON.stringify({ok:true,...value})+'\n');

async function readSource(path) {
  const stream=path===undefined || path==='-' ? process.stdin : createReadStream(path);
  const chunks=[];
  let bytes=0;
  for await(const chunk of stream) {
    bytes+=chunk.length;
    // Any valid UTF-8 string fits in three bytes per UTF-16 code unit.
    // Stop consuming a large pipe before the renderer's exact length check.
    if(bytes>3*50000)fail('limit','Diagram source exceeds 50000 UTF-16 code units.');
    chunks.push(chunk);
  }
  try {
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks,bytes));
  } catch {
    fail('input','Expected UTF-8 Mermaid source.');
  }
}

async function main() {
  const {values,positionals}=parseArgs({args,allowPositionals:true,options:{
    output:{type:'string',short:'o'},help:{type:'boolean',short:'h'},version:{type:'boolean',short:'v'},
    editor:{type:'boolean'},capabilities:{type:'boolean'},check:{type:'boolean'},json:{type:'boolean'},now:{type:'string'},
    'no-responsive':{type:'boolean'},'max-width':{type:'string'},'direction-breakpoint':{type:'string'},
    'no-links':{type:'boolean'},'no-images':{type:'boolean'}
  }});
  if(values.capabilities){
    if(positionals.length || Object.keys(values).some(k=>k!=='capabilities' && k!=='json'))
      fail('usage','--capabilities accepts only --json.',2);
    // The same generated descriptors are checked against the public providers
    // at build time. Discovery does not load the WASM renderer or read stdin.
    const descriptor=JSON.parse(readFileSync(new URL('../docs/data/model-capabilities.json',import.meta.url),'utf8'));
    if(json)return reply(descriptor);
    for(const row of descriptor.families)
      console.log(row.type+'\t'+(row.editable.join(', ')||'source edits only'));
    return;
  }
  if(values.editor && Object.keys(values).some(k=>!['editor','output','json'].includes(k)))
    fail('usage','--editor accepts only --output and --json with an optional source.',2);
  if(values.help || (!args.length && process.stdin.isTTY))return json?reply({help}):console.log(help);
  if(values.version){
    const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
    return json?reply({version}):console.log(version);
  }
  if(positionals.length>1)fail('usage','Expected at most one input file.',2);
  if(positionals[0]==='')fail('usage','The input filename cannot be empty.',2);
  if(values.output==='')fail('usage','--output needs a filename.',2);
  if(values.output && values.check)fail('usage','--check cannot be combined with --output.',2);

  if(values.editor){
    // A piped draft is opt-in. Creating a page does not execute its renderer.
    const draft=positionals.length?await readSource(positionals[0]):null;
    if(draft!==null && draft.length>50000)fail('limit','Diagram source exceeds 50000 UTF-16 code units.');
    const {editorPage}=await import('../tools/offline.mjs');
    const output=values.output??'siren.html';
    writeFileSync(output,editorPage(draft),{flag:'wx',mode:0o600});
    if(json)return reply({format:'html',output});
    console.log('Open '+pathToFileURL(output).href+' in a browser.');
    return;
  }

  const options={links:!values['no-links'],images:!values['no-images']};
  if(values['no-responsive'])options.responsive=false;
  for(const [key,field] of [['max-width','maxWidth'],['direction-breakpoint','directionBreakpoint']]){
    if(values[key]===undefined)continue;
    const px=Number(values[key]);
    if(!Number.isFinite(px)||px<=0)fail('usage','--'+key+' needs a positive width in pixels.');
    options[field]=px;
  }
  if(values.now!==undefined){
    const instant=Number(values.now);
    if(!values.now.trim()||!Number.isInteger(instant)||Math.abs(instant)>8640000000000000)
      fail('usage','--now needs a valid Unix time in integer milliseconds.');
    options.now=instant;
  }

  const source=await readSource(positionals[0]);
  const {render}=await import('../dist/node.js');
  const result=render(source,options);
  // No preflight exists() check. If another writer wins, exclusive create
  // fails before any bytes are written, including when input equals output.
  if(values.output)writeFileSync(values.output,result.svg,{flag:'wx'});
  if(json){
    if(!values.output&&!values.check)return reply(result);
    const {type,mermaidType,width,height,fits}=result;
    return reply({type,mermaidType,width,height,fits,output:values.output});
  }
  if(!values.output&&!values.check)process.stdout.write(result.svg);
}

try {
  await main();
} catch(error) {
  const usage=error.code?.startsWith('ERR_PARSE_ARGS_');
  const status=usage?2:error.status??1;
  const {message}=error;
  // Bun attaches stack positions to ordinary Error objects. Only a diagram
  // error may provide positions in the input document.
  const {type,mermaidType,line,column,snippet}=error.name==='PeleError'?error:{};
  const code=usage?'usage':error.code??'error';
  if(json)console.error(JSON.stringify({ok:false,error:{code,message,type,mermaidType,line,column,snippet}}));
  else console.error(message);
  process.exitCode=status;
}
