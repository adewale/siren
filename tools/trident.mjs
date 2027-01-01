// Reuse Trident's own pinned extractor. No catalog writes or benchmark runs.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
const [, ,trident,mermaid] = process.argv;
if (!trident || !mermaid) throw Error('Use npm run trident -- /path/to/trident /path/to/mermaid');
const extractor=pathToFileURL(resolve(trident,'unified/davebench-inputs.ts'));
const {davebenchInputs}=await import(extractor.href);
const {commit,cases}=davebenchInputs(resolve(mermaid));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/mermaid-examples.json', JSON.stringify(cases)+'\n');
console.log('Mermaid documentation',commit,'examples',cases.length);
