// Install exactly what a user receives. Keep npm, Node, Chromium and both
// TypeScript programs outside this checkout so self-resolution cannot pass.
import {installArchive} from './installed.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempDisposableSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {installedCli} from './package-cli.mjs';

const read=file=>readFileSync(file,'utf8');
const manifest=JSON.parse(read('package.json'));
const lock=JSON.parse(read('package-lock.json')).packages;
const source='flowchart LR\n  Draft --> Review --> Publish';
// Leave npm, TypeScript and Playwright on the build toolchain. Only the
// installed package needs to run under an alternate consumer executable.
const consumer=process.env.SIREN_CONSUMER_NODE && resolve(process.env.SIREN_CONSUMER_NODE);
const node=consumer||process.execPath;

function dependencies(root) {
  assert.equal(manifest.license,'MIT');
  assert.equal(lock[''].license,manifest.license);
  assert.equal(read(join(root,'LICENSE')),read('LICENSE'));
  assert.match(read('LICENSE'),/^MIT License/);
  for(const [name,version] of Object.entries(manifest.devDependencies)) {
    const dep=lock['node_modules/'+name];
    assert.equal(dep.version,version,name+' must be pinned');
    assert.ok(dep.dev && dep.license && dep.integrity,name);
  }
  for(const [name,entry] of Object.entries(lock)) if(name) {
    assert.ok(entry.dev && entry.integrity && entry.license,name);
  }
  for(const [name,original] of [
    ['LICENSE.pele','node_modules/pele/LICENSE'],
    ['LICENSE.zstddec','node_modules/zstddec/LICENSE'],
  ]) assert.equal(read(join(root,name)),read(original),name);
  // The standalone Blood 0.0.30 distribution supplies these two files.
  for(const [file,sha] of [
    ['LICENSE.blood.txt','b1fe69afe2f6fe0884efc8936dab69bbdf3a319b3828a965ee1304fbd6a60021'],
    ['UNICODE-LICENSE.txt','e7a93b009565cfce55919a381437ac4db883e9da2126fa28b91d12732bc53d96'],
  ]) assert.equal(createHash('sha256').update(read(join(root,file))).digest('hex'),sha,file);
  assert.match(read(join(root,'LICENSE.zstddec')),/Yann Collet/);
  assert.equal(read(join(root,'upstream.lock')),read('upstream.lock'));
}

function checkReadme(markdown) {
  const base=/^https:\/\/(?:github\.com\/adewale\/siren\/blob|raw\.githubusercontent\.com\/adewale\/siren)\/main\//;
  for(const [,href] of markdown.matchAll(/\]\(([^ )]+)\)/g)) {
    assert.match(href,/^(https:\/\/|#)/,'Relative archive link '+href);
    if(!base.test(href) && !href.startsWith('#')) continue;
    const [path,anchor]=href.replace(base,'').split('#');
    if(path) assert.ok(statSync(path).isFile(),href);
    if(anchor) {
      const headings=(path?read(path):markdown).matchAll(/^#+ (.+)$/gm);
      const ids=[...headings].map(m=>m[1].toLowerCase().replace(/[^a-z0-9 -]/g,'').replaceAll(' ','-'));
      assert.ok(ids.includes(anchor),'Missing section '+href);
    }
  }
}

function consumers(run,cwd) {
  const compile=(file,code,lib,types=[])=>{
    writeFileSync(join(cwd,file),code);
    run(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--strict','--noEmit',
      '--target','es2022','--module','nodenext','--lib',lib,...types,file]);
  };
  compile('headless.mts',`
    import {render, parse, SirenError, type RenderResult} from '@ade_oshineye/siren/node'
    import {render as embedded, configureCache, clearCache, cacheStats, type CacheStats} from '@ade_oshineye/siren'
    configureCache({maxBytes: 8192})
    const usage: CacheStats = cacheStats()
    usage.drawings.hits.toFixed()
    clearCache()
    // @ts-expect-error cache options are typed
    configureCache({enabled: 1})
    import {createSiren,loadSiren} from '@ade_oshineye/siren/factory'
    import {readFileSync} from 'node:fs'
    const result: RenderResult = render(parse('info'))
    new SirenError('limit')
    const error = new SirenError('syntax','Bad label',{type:'pie',line:2,column:4,snippet:'abc'})
    error.line.toFixed()
    // @ts-expect-error diagnostic locations use numeric coordinates
    new SirenError('syntax','Bad label',{line:'two'})
    embedded('info').svg.toUpperCase()
    const factory=createSiren(readFileSync('siren.wasm'))
    factory.configureCache({enabled:false})
    factory.render('info')
    factory.cacheStats().bytes.toFixed()
    loadSiren(fetch('https://example.org/siren.wasm'))
    // @ts-expect-error no DOM globals in a headless process
    document.body
    // @ts-expect-error option types must be checked
    render('info',{fontSize:'large'})
  `,'es2022',['--typeRoots',resolve('node_modules/@types'),'--types','node']);
  compile('browser.mts',`
    import {mount,enableZoom,createSiren,loadSiren} from '@ade_oshineye/siren/browser'
    import {mount as embedded} from '@ade_oshineye/siren'
    const controller=mount(document.body,'info',{sanitize:svg=>document.createTextNode(svg)})
    controller.destroy()
    embedded(document.body,'pie').destroy()
    enableZoom(document.body).reset()
    createSiren(new WebAssembly.Module(new Uint8Array()))
    loadSiren(fetch('/siren-web.wasm'))
    // @ts-expect-error only elements can contain a diagram
    mount(document,'info')
  `,'es2022,dom');
}

// package.json tells bundlers that importing an entry changes nothing else.
// Check that claim in a fresh process before relying on it to drop code.
async function unusedImports(run,cwd,name,svg) {
  run(node,['--input-type=module','-e',`
    const roots=[globalThis,...Object.getOwnPropertyNames(globalThis).filter(k=>/^[A-Z]/.test(k))
      .flatMap(k=>[globalThis[k],globalThis[k]?.prototype])].filter(x=>x&&/object|function/.test(typeof x));
    const state=()=>roots.map(x=>Reflect.ownKeys(x).map(k=>[k,Object.getOwnPropertyDescriptor(x,k)]));
    const before=state();
    for(const entry of ['','/node','/factory'])await import('${name}'+entry);
    const same=(a,b)=>a.length===b.length&&a.every(([k,d],i)=>k===b[i][0]&&
      ['value','get','set','writable','enumerable','configurable'].every(p=>Object.is(d[p],b[i][1][p])));
    state().forEach((rows,i)=>{if(!same(before[i],rows))throw Error('Import changed a global')});
  `]);
  const bundle=async (contents,platform='browser')=>(await build({stdin:{contents,resolveDir:cwd},outdir:cwd,
    write:false,bundle:true,minify:true,format:'esm',platform,logLevel:'error',logOverride:{'ignored-bare-import':'silent'}})).outputFiles;
  for(const entry of ['','/browser','/node','/factory'])
    for(const code of [`import '${name}${entry}'`,`import * as unused from '${name}${entry}'`]) {
      const files=await bundle(code,entry==='/node'?'node':'browser');
      assert.equal(files.map(f=>f.text).join('').trim(),'',entry+' keeps code for an unused import');
    }
  const styles=await bundle(`import '${name}/contrast.css'`);
  assert.ok(styles.some(f=>f.path.endsWith('.css')&&f.text.includes('--siren-chip')),'Dropped the stylesheet');
  const [used]=await bundle(`import {render} from '${name}';process.stdout.write(render(${JSON.stringify(source)}).svg)`);
  writeFileSync(join(cwd,'bundled.mjs'),used.text);
  assert.equal(run(node,['bundled.mjs']),svg);
}

async function browserEntry(root,pkg) {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true});
  try {
    const page=await browser.newPage({serviceWorkers:'block'});
    const js=pkg.exports['./browser'].default.slice(1);
    const wasm=pkg.exports['./siren.wasm'].slice(1);
    let requests=0;
    await page.route('**/*',route=>{
      const {origin,pathname}=new URL(route.request().url());
      if(origin!=='https://siren.test')return route.abort();
      if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
      if(pathname!==js && pathname!==wasm)return route.abort();
      if(pathname===wasm) requests++;
      return route.fulfill({path:join(root,pathname),contentType:pathname===wasm?'application/wasm':'text/javascript'});
    });
    await page.goto('https://siren.test/');
    const label=await page.evaluate(async ({js,source})=>{
      const {mount}=await import(js);
      const host=document.querySelector('main');
      const control=mount(host,source);
      const text=host.querySelector('svg')?.textContent;
      control.destroy();
      return text;
    },{js,source});
    assert.match(label,/Publish/);
    assert.equal(requests,1);
  } finally {await browser.close()}
}

const temp=mkdtempDisposableSync(join(tmpdir(),'siren-consumer-'));
try {
  const cwd=temp.path;
  const runner=cwd=>(cmd,args,input='')=>execFileSync(cmd,args,{cwd,input,stdio:'pipe',encoding:'utf8',timeout:60000,
    env:{...process.env,NODE_PATH:'',BUN_INSTALL_CACHE_DIR:join(cwd,'.bun-cache'),npm_config_cache:join(cwd,'.npm'),npm_config_offline:'true',npm_config_update_notifier:'false'}});
  const run=runner(cwd);
  const archive=installArchive(cwd,run);
  const root=join(cwd,'node_modules',manifest.name);
  const pkg=JSON.parse(read(join(root,'package.json')));
  assert.deepEqual(pkg.exports,manifest.exports);
  assert.deepEqual(pkg.engines,lock[''].engines);
  assert.ok(pkg.author&&pkg.keywords.includes('mermaid'));
  assert.ok(pkg.sideEffects.every(path=>archive.files.some(f=>'./'+f.path===path)));
  assert.deepEqual(Object.keys(JSON.parse(read(join(cwd,'package-lock.json'))).packages).sort(),['','node_modules/'+manifest.name]);
  assert.ok(!archive.files.some(f=>/\.node$|^dist\/(native\.js|siren\.wasm)$/.test(f.path)));
  assert.ok(!Object.hasOwn(pkg.scripts,'editor'));
  for(const path of [...pkg.files,...archive.files.map(f=>f.path)])
    assert.doesNotMatch(path,/^tools\/offline\.(mjs|html)$/);
  dependencies(root);
  const markdown=read(join(root,'README.md'));
  for(const {path} of archive.files)
    if(path.endsWith('.md'))checkReadme(read(join(root,path)));
  assert.ok(markdown.includes('\nnpm install '+manifest.name+'@'+manifest.publishConfig.tag+'\n'));
  assert.ok(markdown.includes('npm install https://github.com/adewale/siren/releases/download/v'+manifest.version+'/'+archive.filename+'`'));
  const start=markdown.match(/\x60{3}js\n([\s\S]*?)\n\x60{3}/)[1];
  writeFileSync(join(cwd,'diagram.mjs'),start);
  const svg=run(node,['diagram.mjs']).trimEnd();
  assert.match(svg,/^<svg .+Publish/s);
  const compiler=join(cwd,'node_modules/.bin/siren');
  assert.deepEqual(pkg.bin,manifest.bin);
  assert.deepEqual(pkg.bin,lock[''].bin);
  await installedCli(cwd,run,false,pkg.version,source,svg,consumer);
  if(process.argv.includes('--bun')){
    const app=mkdtempDisposableSync(join(tmpdir(),'siren-bun-'));
    try {
      const bunRun=runner(app.path);
      writeFileSync(join(app.path,'package.json'),JSON.stringify({
        private:true,type:'module',dependencies:{[manifest.name]:'file:'+join(cwd,archive.filename)}
      }));
      bunRun('bun',['install','--ignore-scripts','--no-progress','--registry','http://127.0.0.1:9']);
      writeFileSync(join(app.path,'diagram.mjs'),start);
      assert.equal(bunRun('bun',['diagram.mjs']).trimEnd(),svg);
      await installedCli(app.path,bunRun,true,pkg.version,source,svg);
      console.log('Installed Bun CLI and README passed on Bun',bunRun('bun',['--version']).trim());
    } finally {app.remove()}
  }
  for(const flag of ['--unknown-option','--max-width']){
    assert.throws(()=>run(node,[compiler,flag],source),error=>{
      assert.equal(error.status,2)
      assert.equal(error.stdout,'')
      assert.ok(error.stderr.includes(flag))
      assert.doesNotMatch(error.stderr,/^\s*at\s|node:internal|ERR_PARSE_ARGS_/m)
      return true
    })
  }
  const diagram='graph LR\nA-->B\n';
  const flags=['--no-links','--no-images'];
  run(node,[compiler,...flags,'-o','static.svg'],diagram);
  const output=read(join(cwd,'static.svg'));
  assert.match(output,/^<svg [\s\S]*<\/svg>$/);
  assert.equal(output,run(node,[compiler,...flags],diagram));
  for(const entry of ['','/node','/factory']){
    const script=String.raw`
      import * as api from '${manifest.name}${entry}';
      import {readFileSync} from 'node:fs';
      import {createRequire} from 'node:module';
      const asset=name=>readFileSync(createRequire(process.cwd()+'/').resolve('${manifest.name}/'+name));
      if(!asset('contrast.css').length) throw Error('Missing CSS');
      const engine=api.render?api:api.createSiren(asset('siren.wasm'));
      if(api.parse){
        const model=api.parse('flowchart LR\nA --> B');
        model.nodes.get('A').text='Edited';
        if(!engine.render(model).svg.includes('Edited'))throw Error('Missing label edit');
      }
      process.stdout.write(engine.render(${JSON.stringify(source)}).svg);
    `;
    assert.equal(run(node,['--input-type=module','-e',script]),svg,entry);
  }
  console.log('Installed CLI, README and JS entry points passed on Node',run(node,['--version']).trim());
  consumers(run,cwd);
  await unusedImports(run,cwd,manifest.name,svg);
  await browserEntry(root,pkg);
  console.log(archive.filename,archive.files.length,'files, zero runtime dependencies. Installed entry points and types passed.');
} finally {temp.remove()}
