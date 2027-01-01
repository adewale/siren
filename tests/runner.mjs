import {spawnSync} from 'node:child_process';
import {DOMParser} from '@xmldom/xmldom';
import assert from 'node:assert/strict';
import {render} from 'pele';

export const now = Date.UTC(2026, 0, 15, 12);
export const reference = input => render(input, {now});

export function siren(input, ...args) {
  const {error,signal,status,stdout,stderr} = spawnSync(process.env.SIREN || './siren', args, {
    input, encoding: 'utf8', timeout: 5000, maxBuffer: 16_000_000
  });
  if (error) throw error;
  assert.equal(signal,null);
  if (status === 1 && stderr.includes('siren.RenderError') && !stdout) return null;
  assert.equal(status,0,stderr);
  return stdout;
}

export function checkSvg(svg,kind) {
  assert.ok(svg?.startsWith('<svg ') && svg.endsWith('</svg>'));
  const doc = new DOMParser({onError(level,msg) {throw Error(level + ' ' + msg)}})
    .parseFromString(svg,'image/svg+xml');
  const root = doc.documentElement;
  assert.equal(root.getAttribute('aria-roledescription'),kind);
  assert.equal(root.namespaceURI,'http://www.w3.org/2000/svg');
  for (const dim of ['width','height']) {
    const n = Number(root.getAttribute(dim));
    assert.ok(n > 0 && Number.isFinite(n));
  }
  for (const element of Array.from(doc.getElementsByTagName('*'))) {
    assert.ok(!['script','foreignObject','iframe'].includes(element.localName));
    for (const attr of Array.from(element.attributes)) {
      assert.doesNotMatch(attr.name,/^on/i);
      if (attr.localName === 'href' && !attr.value.startsWith('#')) {
        assert.ok(['a','image'].includes(element.localName));
        const absolute=/^https?:\x2f\x2f/.test(attr.value);
        const base='https://siren.invalid/';
        // Distinguish a broken hyperlink from unsafe navigation. Only
        // explicit HTTP(S) authorities with a textual port can be inert.
        if(element.localName==='a') assert.ok(element.getAttribute('rel')?.split(' ').includes('noopener'));
        if(!URL.canParse(attr.value,base)){
          assert.equal(element.localName,'a');
          assert.match(attr.value,/^https?:\/\/[A-Za-z0-9.-]+:[A-Za-z0-9.-]*[A-Za-z][A-Za-z0-9.-]*$/);
          continue;
        }
        const url=new URL(attr.value,base);
        if (!absolute) {
          assert.equal(element.localName,'a','Relative images are disallowed');
          if(element.getAttribute('class')==='internal-link'){
            assert.equal(attr.value,element.getAttribute('data-href'));
            assert.doesNotMatch(attr.value,/^\/|[:\\%\x00-\x1f\x7f]/);
            assert.equal(url.origin,new URL(base).origin);
          } else if(attr.value.includes('://')){
            assert.match(attr.value,/^http[\w{}]*[{}][\w{}]*:\/\/[A-Za-z0-9.-]+$/);
            assert.equal(url.origin,new URL(base).origin);
          } else assert.match(attr.value,/^(?:mailto:|tel:)?[A-Za-z0-9_./@+~#?={}-]+$/);
          assert.ok(!attr.value.startsWith('//'));
          assert.ok(url.origin===new URL(base).origin || ['mailto:','tel:'].includes(url.protocol));
        }
        assert.ok(!url.username && !url.password);
      }
      if (/^(d|x|y|transform|width|height)$/.test(attr.name)) assert.doesNotMatch(attr.value,/NaN|Infinity|undefined/);
    }
  }
  return doc;
}
