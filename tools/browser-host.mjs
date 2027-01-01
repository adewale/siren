// The browser owns DOM events and element lifetimes. Reuse the MIT host
// adapters only. No parser, layout or SVG renderer enters the host binding.
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {checkout,lock,verifyCheckout} from './checkout.mjs';
verifyCheckout();
const parts=['// Generated from Pele '+lock.commit+' under LICENSE.pele. See tools/browser-host.mjs.'];
for (const name of ['window','zoom','mount']){
  const text=readFileSync(join(checkout,'src',name+'.ts'),'utf8');
  const js=stripTypeScriptTypes(text,{mode:'transform'})
    .replace(/^import .*;$/gm,'')
    .replace(/^export (?!function enableZoom\b)/gm,'')
    .replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
  assert.doesNotMatch(js,/^import /m);
  parts.push(js);
}
writeFileSync('js/browser.mjs',parts.join('\n\n')+'\n');
