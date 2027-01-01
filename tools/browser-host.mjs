// The browser owns DOM events and element lifetimes. Reuse the MIT host
// adapters only. No parser, layout or SVG renderer enters the host binding.
import {stripTypeScriptTypes} from 'node:module';
import {mkdtempDisposableSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {checkout,lock,verifyCheckout} from './checkout.mjs';
verifyCheckout();

// Keep local accessibility fixes as a reviewable diff against Pele's TS.
// Never patch the checkout. A conflict on an upgrade blocks regeneration.
function hostSource() {
  const temp=mkdtempDisposableSync(join(tmpdir(),'siren-zoom-'));
  try {
    const names=['window','zoom','mount'];
    for (const name of names) {
      const file=name+'.ts';
      writeFileSync(join(temp.path,file),readFileSync(join(checkout,'src',file)));
    }
    execFileSync('git',['apply','--whitespace=error-all',resolve('tools/browser-zoom.patch')],{cwd:temp.path});
    return names.map(name=>readFileSync(join(temp.path,name+'.ts'),'utf8'));
  } finally { temp.remove() }
}
const parts=['// Generated from Pele '+lock.commit+' under LICENSE.pele. See tools/browser-host.mjs and tools/browser-zoom.patch.'];
for (const text of hostSource()) {
  const js=stripTypeScriptTypes(text,{mode:'transform'})
    .replace(/^import .*;$/gm,'')
    .replace(/^export (?!function enableZoom\b)/gm,'')
    .replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
  assert.doesNotMatch(js,/^import /m);
  parts.push(js);
}
writeFileSync('js/browser.mjs',parts.join('\n\n')+'\n');
