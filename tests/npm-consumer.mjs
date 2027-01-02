// This exact file runs outside the repository in Node, Bun and Chromium.
import * as siren from '@ade_oshineye/siren'

function requireValue(condition, detail) {
  if (!condition) throw Error(detail)
}
function reject(source, options, code, resource) {
  try {
    siren.render(source, options)
  } catch (error) {
    requireValue(error instanceof siren.SirenError && error.code === code && error.message,
      'Expected ' + code + ', received ' + error + ' for ' + source)
    if (resource) requireValue(error.resource === resource, 'Expected ' + resource + ', received ' + error.resource)
    requireValue(!('svg' in error), 'A failed draw returned a partial SVG')
    return error
  }
  throw Error('Unexpectedly accepted ' + source)
}

export function exercise(families) {
  requireValue(Object.keys(siren).sort().join() === 'SirenError,detectType,render,supports', 'Unexpected package surface')
  const pie = 'pie\n"Passed": 9\n"Failed": 1'
  const flow = 'flowchart LR\nDraft --> Publish'
  // Cold rejection and a recovery catch stale WASM state and missing imports.
  const first = reject('pie\n"Passed": -1', {}, 'semantic')
  requireValue(first.line === 2 && first.column > 1, 'Lost authored pie location')
  const original = reject('%% intro\r\npie\r\n"😃": -1', {}, 'semantic')
  requireValue(original.line === 3 && original.column === 7, 'Lost CRLF or UTF-16 position')
  const drawing = siren.render(pie)
  requireValue(drawing.type === 'pie' && drawing.width > 0 && drawing.height > 0 &&
    drawing.svg.includes('Passed') && drawing.svg.includes('Failed'), 'Incomplete pie drawing')
  requireValue(drawing.svg.indexOf('Passed') < drawing.svg.indexOf('Failed'), 'Reordered pie slices')
  requireValue(siren.render(pie + '\n"Passed": 88').svg === drawing.svg, 'Duplicate slice replaced the first value')
  reject('pie\n"Passed": 1x', {}, 'syntax')
  reject(pie, {maxLayout: 0}, 'limit', 'layout')
  requireValue(siren.render(pie).svg === drawing.svg, 'Stale state after malformed input')
  requireValue(siren.detectType(flow) === 'flowchart' && siren.supports(flow), 'Missing flowchart detection')
  requireValue(!siren.supports('not-a-family') && siren.detectType('not-a-family') === null, 'Unknown family')
  reject('not-a-family', {}, 'unsupported-diagram')
  reject(flow, {fontSize: 0}, 'invalid-option')
  for (const example of [flow, 'sequenceDiagram\nA->>B: hi', 'classDiagram\nA --> B', 'stateDiagram-v2\nA --> B']) {
    reject(example, {maxEdges: 0}, 'limit', 'edges')
    requireValue(siren.render(example, {maxEdges: 1}).svg.endsWith('</svg>'), 'Valid edge was rejected')
  }
  reject(flow, {maxLayout: 0}, 'limit', 'layout')
  reject(flow, {maxRouting: 0}, 'limit', 'routing')
  reject(flow, {outputLimit: 20}, 'limit', 'output')
  reject(flow, {limit: flow.length - 1}, 'limit', 'input')
  const graph = siren.render(flow, {maxEdges: 1, limit: flow.length})
  requireValue(graph.svg.includes('Draft') && graph.svg.includes('Publish'), 'Missing flowchart labels')
  requireValue(siren.render(flow, {outputLimit: graph.svg.length}).svg === graph.svg, 'Output limit is exclusive')
  const link = flow + '\nclick Draft "https://example.org"'
  const image = 'flowchart LR\nA@{ img: "https://example.org/a.jpg" }'
  requireValue(siren.render(link).svg.includes('<a ') && siren.render(image).svg.includes('<image '),
    'Missing controls for links and images')
  requireValue(!siren.render(link, {links: false}).svg.includes('example.org') &&
    !siren.render(image, {images: false}).svg.includes('example.org'), 'Ignored link or image policy')
  requireValue(!siren.render(flow, {responsive: false}).svg.includes('max-width:100%'), 'Sizing policy ignored')
  const nested = siren.render(flow, {get padding() {
    requireValue(siren.render(pie).svg === drawing.svg, 'Nested host option read failed')
    return 18
  }})
  requireValue(nested.width > graph.width && nested.height > graph.height, 'Ignored padding')
  const large = 'pie\n' + Array.from({length: 250}, (_, i) => '"Section' + i + '": 1').join('\n')
  const expanded = siren.render(large)
  requireValue(expanded.svg.length > 32768 && expanded.svg.includes('Section249'), 'Truncated SVG')
  requireValue(siren.render(flow).svg === graph.svg, 'Stale output after large response')
  const sizes = []
  for (const [family, source] of Object.entries(families)) {
    const rendered = siren.render(source)
    requireValue(siren.detectType(source) === family && rendered.type === family &&
      rendered.svg.startsWith('<svg') && rendered.svg.endsWith('</svg>'), 'Missing drawing for ' + family)
    sizes.push([family, rendered.width, rendered.height, rendered.svg.length])
  }
  requireValue(sizes.length === 33, 'Incomplete family inventory')
  return [drawing, graph, first.code, first.line, first.column, sizes]
}
