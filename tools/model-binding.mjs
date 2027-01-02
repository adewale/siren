// The ESM API exposes JS Maps, classes and plugin hooks. Generate their
// grammar and value constructors from the same MIT source as the DOM host.
// No renderer or layout imports are permitted across this boundary.
import {build} from 'esbuild';
import ts from 'typescript';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname,resolve,relative} from 'node:path';
import assert from 'node:assert/strict';
import {checkout,lock,verifyCheckout} from './checkout.mjs';
import {verifyCapabilities,verifyDeclarationFiles} from './model-capabilities.mjs';

verifyCheckout();
const selected=process.argv[2]==='--subset' ? new Set(process.argv.slice(3)) : null;

// Keep the pinned registry's order. The public name, exported identifier
// and directory can differ, e.g. class, classDiagram and ./class/index.js.
// Give esbuild a static require at each parse boundary. It emits private
// synchronous initializers in this same module, so detecting a type or
// drawing a flowchart no longer initializes 32 unrelated grammars. Read
// the eager fields from the actual object and reject new provider hooks.
function publicRegistry(path) {
  const registry=readFileSync(path,'utf8');
  const providers=new Map();
  for(const [,name,file] of registry.matchAll(/^import \{ (\w+) \} from '(\.\/\w+\/index\.js)';$/gm)) {
    const index=join(dirname(path),file.replace(/\.js$/,'.ts'));
    const ast=ts.createSourceFile(index,readFileSync(index,'utf8'),ts.ScriptTarget.Latest);
    const declaration=ast.statements.filter(ts.isVariableStatement)
      .flatMap(s=>s.declarationList.declarations).find(d=>d.name.getText(ast)===name);
    const object=declaration?.initializer;
    assert.ok(object && ts.isObjectLiteralExpression(object),'Review diagram provider '+file);
    const fields={};
    const methods=[];
    for(const prop of object.properties){
      const key=prop.name.getText(ast);
      if(key==='parse'||key==='render')methods.push(key);
      else if(key==='type'||key==='section'){
        assert.ok(ts.isStringLiteral(prop.initializer),file);
        fields[key]=prop.initializer.text;
      }else{
        assert.ok((key==='math'||key==='keepComments') && prop.initializer.kind===ts.SyntaxKind.TrueKeyword,
          'Review provider property '+key+' in '+file);
        fields[key]=true;
      }
    }
    assert.deepEqual(methods,['parse','render'],file);
    assert.ok(fields.type,file);
    if(selected && !selected.has(fields.type))continue;
    // Cache only the module's constant provider object. esbuild wraps
    // a require of TypeScript exports in a fresh set of property getters.
    // Failed initializations must leave the slot empty for the next parse.
    providers.set(name,`provider(${JSON.stringify(fields)},()=>require('${file}').${name})`);
  }
  const order=Array.from(registry.matchAll(/^  (\w+),$/gm),m=>m[1]).filter(name=>providers.has(name));
  assert.ok(order.length,'Select at least one diagram');
  assert.equal(order.length,selected?.size??33,'Review upstream diagram registry');
  assert.equal(new Set(order).size,order.length);
  // Keep one shared parse method body in the bundle. Each factory call
  // owns only its immutable provider descriptor and lazy module reference.
  return {loader:'ts',contents:`
    function provider(fields,load){
      let target;
      return {...fields,parse(...args){return (target??=load()).parse(...args)}};
    }
    export const all = [${order.map(name=>providers.get(name)).join(',')}];`};
}
const src=resolve(checkout,'src');
const imports=`
export {all} from './diagrams/registry.js';
${!selected || selected.has('flowchart')?"export {isValidShape} from './diagrams/flowchart/shapes.js';":''}
export {cleanupComments,encodeEntities,preprocess,normalizeLineBreaks} from './preprocess.js';
export {inputOffset,locatingIn,PeleError} from './errors.js';
export {writtenCodes,decodeEntities} from './text/entities.js';
export {detectDiagram} from './detect.js';`;
const result=await build({
  stdin:{contents:imports,resolveDir:src},write:false,platform:'browser',target:'es2022',
  format:'iife',globalName:'modelSyntax',bundle:true,minify:true,metafile:true,
  plugins:[{name:'public-models',setup(builder){
    builder.onLoad({filter:/\/diagrams\/registry\.ts$/},({path})=>publicRegistry(path));
    builder.onLoad({filter:/\/diagrams\/\w+\/index\.ts$/},({path})=>{
      const original=readFileSync(path,'utf8');
      const body=original.slice(original.indexOf('export const ' + (path.endsWith('/swimlane/index.ts')?'swimlane':'')));
      assert.match(body,/^  render: /m,path);
      // Drop the entire variant and layout prelude for swimlanes.
      const imports=original.match(/^import .*;$/gm)
        .filter(line=>!line.includes('/render.js') || line.includes('agentGraph'))
        .filter(line=>!path.endsWith('/swimlane/index.ts') || line.includes('/flowchart/index.js'))
        .map(line=>line.replace('agentGraph, renderAgentflow','agentGraph')).join('\n');
      return {contents:imports+'\n'+body.replace(/^  render: .*$/m,''),loader:'ts'};
    });
    // Index the pinned detectors by first character. Their anchored
    // expressions and order still decide the match. Keep all candidates
    // for leading whitespace and non-string arguments (including plugins).
    builder.onLoad({filter:/\/detect\.ts$/},({path})=>{
      const text=readFileSync(path,'utf8').replace(/\r\n/g,'\n');
      assert.equal(createHash('sha256').update(text).digest('hex'),
        '1653f1560b8eada261190b00402841392e314a963eb442f7adb8c0d6d3c57531',
        'Review diagram detector prefixes in '+path);
      const buckets=new Map();
      const rows=[...text.matchAll(/^  \['\w+', '[\w-]+', \/\^\\s\*(.+)\/(i?)\],$/gm)];
      assert.equal(rows.length,37);
      for(const [i,[,pattern,flag]] of rows.entries()){
        // In this revision only C4 and graph have leading alternatives.
        const starts=pattern[0]==='('?pattern.slice(1,pattern.indexOf(')')).replace(/^\?:/,'').split('|'):[pattern];
        for(const prefix of starts){
          assert.match(prefix,/^[a-zA-Z]/);
          for(const ch of flag?[prefix[0],prefix[0].toUpperCase()]:[prefix[0]]){
            if(!buckets.has(ch))buckets.set(ch,new Set());
            buckets.get(ch).add(i);
          }
        }
      }
      const table=JSON.stringify(Array.from(buckets,([key,row])=>[key,[...row]]));
      const declaration='export function detectDiagram(cleaned: string): Detected | null {';
      assert.equal(text.split(declaration).length,2);
      return {loader:'ts',contents:text.replace(declaration,`
const byInitial = new Map(${table});
${declaration}
  const candidates = typeof cleaned === 'string' && byInitial.get(cleaned[0]);
  if (candidates) {
    for (const i of candidates) {
      const row = DETECTORS[i];
      if (row[2].test(cleaned)) return { type: row[0], mermaidType: row[1] };
    }
    return null;
  }`)};
    });
    // In a single-line flow map these two plain keys and an unescaped
    // double-quoted scalar need no folding. Require blanks after each
    // colon (util/yaml.ts flow) and exclude typed scalars (scalar).
    // Leave tokenization, shape validation and the entire fallback intact.
    builder.onLoad({filter:/\/diagrams\/flowchart\/db\.ts$/},({path})=>{
      const original=readFileSync(path,'utf8');
      const yaml=readFileSync(join(src,'util/yaml.ts'),'utf8').replace(/\r\n/g,'\n');
      assert.equal(createHash('sha256').update(yaml).digest('hex'),
        '5547c64267ed4d51a1608f01742c6ba79ef72291e9cb7b0e7e74b1fdc7d0c1a7',
        'Review flowchart metadata against updated util/yaml.ts');
      const before=String.raw`      const yaml = metadata.includes('\n') ? metadata + '\n' : '{\n' + metadata + '\n}';
      let parsed: YamlValue;
      try {
        parsed = parseYaml(yaml);`;
      const after=String.raw`      let parsed: YamlValue;
      try {
        const pair = /^[ \t]*shape[ \t]*:[ \t]+([a-z][a-z-]*)[ \t]*,[ \t]*label[ \t]*:[ \t]+"([^"\\\r\n]*)"[ \t]*$/.exec(metadata);
        if (pair && pair[1] !== 'null' && pair[1] !== 'true' && pair[1] !== 'false') {
          parsed = {shape: pair[1], label: pair[2]};
        } else {
          const yaml = metadata.includes('\n') ? metadata + '\n' : '{\n' + metadata + '\n}';
          parsed = parseYaml(yaml);
        }`;
      assert.equal(original.split(before).length,2,'Review upstream metadata in '+path);
      return {loader:'ts',contents:original.replace(before,after)};
    });
    // Pele's shared lexer builds the candidates for each ASCII code on
    // first use. Visit each token once instead of filtering every token
    // 128 times. Preserve priority and the unfiltered non-ASCII fallback.
    builder.onLoad({filter:/\/diagrams\/common\/tokens\.ts$/},({path})=>{
      const original=readFileSync(path,'utf8');
      const before=`  const starting: number[][] = [];
  for (let c = 0; c < 128; c++) {
    const ch = String.fromCharCode(c);
    starting.push(
      every.filter((k) => {
        const { pattern, first } = types[k];
        return typeof pattern === 'string' ? pattern[0] === ch : first === undefined || first.includes(ch);
      })
    );
  }`;
      const after=`  const starting = Array.from({length:128}, () => []);
  for (const k of every) {
    const {pattern, first} = types[k];
    const keys = typeof pattern === 'string' ? pattern.slice(0,1) : first;
    if (keys === undefined) {
      for (const row of starting) row.push(k);
    } else for (let i=0; i<keys.length; i++) {
      const c = keys.charCodeAt(i);
      if (c < 128) {
        const row = starting[c];
        if (row[row.length-1] !== k) row.push(k);
      }
    }
  }`;
      assert.equal(original.split(before).length,2,'Review upstream token priority in '+path);
      return {loader:'ts',contents:original.replace(before,after)};
    });
    // Keep the public model consistent with Blood for Pele #141 and #147.
    // Fail on a changed upstream rule instead of silently dropping the fix.
    builder.onLoad({filter:/\/diagrams\/(treeview\/model|state\/lexer)\.ts$/},({path})=>{
      const original=readFileSync(path,'utf8');
      const [before,after]=path.endsWith('/model.ts')
        ? ["if (isDirectory) name = name.slice(0, -1);", "if (isDirectory && name !== '/') name = name.slice(0, -1);"]
        : ['if (d === 58 || d === 45 || d === 123 || isSpace(d)) break;',
           "if (d === 58 || d === 123 || isSpace(d) || (d === 45 && (src.slice(p-3,p) !== ':::' || src.charCodeAt(j+1) === 45))) break;"];
      assert.equal(original.split(before).length,2,path);
      return {loader:'ts',contents:original.replace(before,after)};
    });
    // Extract just XML validation and escaping for the URL utilities.
    builder.onLoad({filter:/\/svg\/builder\.ts$/},({path})=>{
      const text=readFileSync(path,'utf8');
      return {loader:'ts',contents:text.match(/^const RE_NEEDS_ESC[\s\S]*?^}/m)[0]};
    });
    // This graph construction computes containment and diagnostics during
    // parsing. Extract just that function and the palette cardinality.
    builder.onLoad({filter:/\/agentflow\/render\.ts$/},({path})=>{
      const text=readFileSync(path,'utf8');
      return {loader:'ts',contents:[
        text.match(/^import .* from '.\/graph.js';$/m)[0],
        text.match(/^export const PALETTE = \d+;$/m)[0],
        text.match(/^const graphs =[\s\S]*?^}/m)[0]
      ].join('\n')};
    });
  }}]
});
const output=Object.values(result.metafile.outputs)[0];
assert.equal(output.imports.length,0);
const sources=Object.keys(output.inputs).filter(s=>s!=='<stdin>').map(s=>relative(src,resolve(s))).sort();
if(!selected || selected.has('flowchart'))assert.ok(sources.includes('diagrams/flowchart/db.ts'),
  'Review upstream flowchart metadata provider');
console.log('Model dependencies',sources.filter(s=>/render|layout|svg|builder|core|mount/.test(s)));
for(const name of sources){
  if(name==='diagrams/agentflow/render.ts'||name==='svg/builder.ts') continue;
  assert.doesNotMatch(name,/^(\.\.|layout\/|svg\/|core\.|index\.|mount\.)|\/render\w*\.ts$/,name);
}
// esbuild's ASCII output preserves literal Unicode inside regexps. A few
// such characters widen the entire embedded module in engines with Latin-1
// strings. Escape only these tokens, leaving strings and templates alone.
function asciiExpressions(code) {
  if(!/[^\x00-\x7f]/.test(code))return code;
  const file=ts.createSourceFile('models.js',code,ts.ScriptTarget.ESNext);
  assert.equal(file.parseDiagnostics.length,0);
  const parts=[];
  let cursor=0;
  function visit(node){
    if(ts.isRegularExpressionLiteral(node) && /[^\x00-\x7f]/.test(node.text)){
      assert.doesNotMatch(node.text,/\\[^\x00-\x7f]/,'Review escaped non-ASCII regex character');
      parts.push(code.slice(cursor,node.getStart(file)),node.text.replace(/[^\x00-\x7f]/g,
        ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0')));
      cursor=node.end;
    }else ts.forEachChild(node,visit);
  }
  visit(file);
  return parts.join('')+code.slice(cursor);
}
// esbuild caches the first exception from a lazy module. A stack overflow
// in the caller's first parse would then disable that family for the life
// of the page. Restore the initializer instead, so that a later call runs
// it again. These modules only assign their own bindings, and finished
// dependencies stay initialized. Clear it first to keep cycles finite.
function retryInitializers(code) {
  const helper=/var ([\w$]+)=\(([\w$]+),([\w$]+),([\w$]+)\)=>\(\)=>\{if\(\4\)throw \4\[0\];try\{return \2&&\(\3=\2\(\2=0\)\),\3\}catch\(([\w$]+)\)\{throw \4=\[\5\],\5\}\};/g;
  assert.equal(code.match(helper)?.length,1,'Review the esbuild module initializer');
  return code.replace(helper,(_,name,init,value,held,error)=>
    `var ${name}=(${init},${value})=>()=>{if(${init}){let ${held}=${init};${init}=0;try{${value}=${held}()}catch(${error}){throw ${init}=${held},${error}}}return ${value}};`);
}
const script=asciiExpressions(retryInitializers(result.outputFiles[0].text));
assert.doesNotMatch(script,/<svg[ >]|<path |<rect |<text |<polyline /);
mkdirSync('dist',{recursive:true});
writeFileSync('dist/model-syntax.js','// Public model syntax from '+lock.commit+' under LICENSE.pele\n'+script);
writeFileSync('dist/model-inputs.json',JSON.stringify(sources,null,2)+'\n');
// Include only declarations reachable from the public model and plugin types.
if(selected || process.argv[2]==='--speed' || process.argv[2]==='--small') {
  console.log('Selected models',sources.length,'sources,',script.length,'JS characters');
} else {
  assert.equal(JSON.parse(readFileSync('node_modules/pele/package.json')).version,lock.tag);
  verifyCapabilities({write:process.argv[2]==='--write-capabilities'});
  const seen=new Set();
  function declarations(name){
    if(seen.has(name))return;
    seen.add(name);
    const original=readFileSync(join('node_modules/pele/dist',name),'utf8');
    const path=join('dist/model-types',name);
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,original);
    for(const [,dep] of original.matchAll(/(?:from |import\()['"](\.[^'"]+)\.js['"]/g))
      declarations(join(dirname(name),dep+'.d.ts'));
  }
  declarations('models.d.ts');
  declarations('types.d.ts');
  verifyDeclarationFiles(seen);
  console.log('Public models',sources.length,'sources,',script.length,'JS characters,',seen.size,'type files');
}
