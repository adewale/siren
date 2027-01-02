// Compare authored meaning with actual painted geometry independently
// of any reference renderer. Exercise the same binary as the npm entry.
import assert from 'node:assert/strict'
import { DOMParser } from '@xmldom/xmldom'
import { render } from '../dist/index.js'

function drawing(text) {
  const result = render(text)
  const doc = new DOMParser().parseFromString(result.svg, 'image/svg+xml')
  assert.equal(doc.documentElement.nodeName, 'svg')
  assert.equal(Number(doc.documentElement.getAttribute('width')), result.width)
  assert.equal(Number(doc.documentElement.getAttribute('height')), result.height)
  return doc
}

const tagged = (doc, name) => Array.from(doc.getElementsByTagName('*')).filter(node =>
  node.getAttribute('class')?.split(' ').includes('siren-' + name))
const coords = path => path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number)

const flow = drawing('flowchart LR\nTop <--> Bot\nTop <-.- Bot')
const edges = tagged(flow, 'edge')
assert.equal(edges.length, 2)
const tips = edges.map(edge => tagged(edge, 'marker').map(path => coords(path)[0]))
assert.deepEqual(tips.map(a => a.length), [2, 1])
assert.ok(tips[0][0] < tips[0][1])
assert.equal(tips[0][0], tips[1][0], 'reverse arrow faces the source')
assert.ok(edges[1].getElementsByTagName('path')[0].hasAttribute('stroke-dasharray'))

for (const weight of [1, 1000, 1000000]) {
  const chart = drawing('sankey\nA,B,' + weight + '\nA,C,1\nA,D,1')
  const node = tagged(chart, 'sankey-node').find(n => n.getAttribute('data-id') === 'A')
  const top = Number(node.getAttribute('y'))
  const height = Number(node.getAttribute('height'))
  const links = tagged(chart, 'sankey-link')
  assert.equal(links.length, 3)
  let end = top
  for (const path of links) {
    const xy = coords(path)
    const y = xy[1]
    assert.ok(Math.abs(y - end) <= 0.011, 'ribbons share a boundary')
    end = xy.at(-1)
    assert.ok(end - y >= 0.99 && end <= top + height + 0.011, 'ribbon stays inside its bar')
  }
  assert.ok(Math.abs(end - top - height) <= 0.011)
}
console.log('Reverse arrow tips and Sankey ribbon bounds passed')
