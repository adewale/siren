// Used with both Node and Canvas-measured SVG. The expected edge list
// comes from the public model. Only the emitted paint supplies positions.
import assert from 'node:assert/strict'
import {checkSvg} from './runner.mjs'

const pairs = value => [...value.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m=>[+m[1],+m[2]])
const nodes = (parent,name) => Array.from(parent.getElementsByTagName(name))
const matches = (node,cls) => node.getAttribute('class')?.split(' ').includes(cls)

// Intersect the emitted bolt polygon with the orthogonal line of travel.
// Pick the first boundary on the outside-facing ray. No shape constants.
function measure(point, centre, polygon) {
  const axis = Math.abs(point[0]-centre[0])<0.01 ? 1 : 0, cross = 1-axis
  const side = Math.sign(point[axis]-centre[axis])
  assert.ok(side && Math.abs(point[cross]-centre[cross])<0.01, 'expected a cardinal approach')
  const hits=[]
  for (let i=0; i<polygon.length; i++) {
    const a=polygon[i], b=polygon[(i+1)%polygon.length]
    if (a[cross]===b[cross]) continue
    const t=(point[cross]-a[cross])/(b[cross]-a[cross])
    if (t>=0 && t<=1) hits.push(a[axis]+t*(b[axis]-a[axis]))
  }
  assert.ok(hits.length>=2)
  const outline=[...point]
  outline[axis]=side>0 ? Math.max(...hits) : Math.min(...hits)
  return {point,outline,delta:side*(point[axis]-outline[axis])}
}

export function boltDistances({svg,type},model) {
  const groups=nodes(checkSvg(svg,type),'g')
  const bolts=groups.filter(g=>matches(g,'pele-shape-bolt'))
  const edges=new Map(groups.filter(g=>matches(g,'pele-edge')).map(g=>[g.getAttribute('data-id'),g]))
  const results=[]
  for (const bolt of bolts) {
    const id=bolt.getAttribute('data-id')
    const [centre]=pairs(bolt.getAttribute('transform'))
    const polygon=pairs(nodes(bolt,'polygon')[0].getAttribute('points')).map(([x,y])=>[x+centre[0],y+centre[1]])
    for (const edge of model().edges) {
      if (edge.start!==id && edge.end!==id) continue
      assert.equal(edge.type,'arrow_point')
      const incoming=edge.end===id
      const path=nodes(edges.get(edge.id),'path').find(p=>Boolean(matches(p,'pele-marker'))===incoming)
      const [point]=pairs(path.getAttribute('d'))
      results.push({edge:edge.id,role:incoming?'tip':'start', ...measure(point,centre,polygon)})
    }
  }
  return results
}
