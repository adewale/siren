// Reuse Trident's own pinned extractor. No catalog writes or benchmark runs.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const [, ,trident,mermaid] = process.argv;
if (!trident || !mermaid) throw Error('Use npm run trident -- /path/to/trident /path/to/mermaid');
// The opt-in Siren catalog adds a script and tests in Trident. Insist on
// the pinned collector and official policy even when using that checkout.
const base='a75ffc7679f6c71bbdb69730ec926e495836d421';
execFileSync('git',['-C',trident,'diff','--exit-code',base,'--','corpus','fidelity','unified']);
const {drawingCases}=await import(pathToFileURL(resolve(trident,'fidelity/drawing/corpus.ts')).href);
const drawings=drawingCases().map(({id,source,family})=>({id,source,family}));
const extractor=pathToFileURL(resolve(trident,'unified/davebench-inputs.ts'));
const {davebenchInputs}=await import(extractor.href);
const {commit,cases}=davebenchInputs(resolve(mermaid));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/mermaid-examples.json', JSON.stringify(cases)+'\n');
writeFileSync('dist/drawing-examples.json',JSON.stringify(drawings)+'\n');
console.log('Mermaid documentation',commit,'examples',cases.length,'reviewed drawings',drawings.length);
