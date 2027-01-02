// Build the Mermaid editor into dist/site from the module in dist/index.js.
// Hashed names let a reader's browser notice a new build on GitHub Pages.
import {build} from 'esbuild';
import {copyFileSync,existsSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {basename} from 'node:path';
import {page} from '../site/page.mjs';

if(!existsSync('dist/index.js'))throw Error('Run npm run build:web first');
const outdir='dist/site';
rmSync(outdir,{recursive:true,force:true});
mkdirSync(outdir,{recursive:true});
const packages=new Set();
async function bundle(entry,define={}) {
  const {metafile}=await build({entryPoints:[entry],outdir,define,bundle:true,minify:true,
    format:'esm',target:'es2022',legalComments:'none',metafile:true,
    entryNames:'[name]-[hash]',assetNames:'[name]-[hash]',loader:{'.woff2':'file'}});
  for(const input of Object.keys(metafile.inputs)) {
    const name=input.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
    if(name)packages.add(name);
  }
  const [path]=Object.entries(metafile.outputs).find(([,output])=>output.entryPoint===entry);
  return './'+basename(path);
}
const worker=await bundle('site/worker.js');
const script=await bundle('site/editor.js',{SIREN_WORKER_URL:JSON.stringify(worker)});
const style=await bundle('site/style.css');
copyFileSync('site/favicon.svg',outdir+'/favicon.svg');
writeFileSync(outdir+'/index.html',page({script,style,favicon:'./favicon.svg'}));
// Serve the files as they are, without a Jekyll build.
writeFileSync(outdir+'/.nojekyll','');

// The page draws its icons from Lucide at build time.
packages.add('lucide');
const notices=['LICENSE','LICENSE.pele','LICENSE.blood.txt','UNICODE-LICENSE.txt','LICENSE.zstddec']
  .map(file=>[file,file]);
for(const name of [...packages].sort()) {
  const dir='node_modules/'+name+'/';
  const file=['LICENSE','LICENSE.md','LICENSE.txt'].find(file=>existsSync(dir+file));
  if(!file)throw Error('Missing license for '+name);
  notices.push([name+' '+JSON.parse(readFileSync(dir+'package.json')).version,dir+file]);
}
writeFileSync(outdir+'/licenses.txt',notices.map(([title,file])=>
  title+'\n'+'='.repeat(title.length)+'\n\n'+readFileSync(file,'utf8').trim()+'\n').join('\n\n'));
console.log('Built the editor in',outdir,'with',packages.size,'third-party packages');
