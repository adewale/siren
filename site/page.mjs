// The page works from any directory, so every address in it is relative.
import {readFileSync} from 'node:fs'
import * as icons from 'lucide'

const choices=[
  ['counter','State · Counter'],['service','Sequence · HTTP request'],
  ['retry','Flowchart · Retry a request'],['counts','Pie · Siren checks'],
  ['class','Class · Circle and point'],['er','Entity relationship · Books and chapters'],
  ['flow','Sankey · Requests'],['plan','Gantt · Write a chapter'],
  ['timeline','Timeline · Version history']
]
const samples=Object.fromEntries(choices.map(([id])=>
  [id,readFileSync(new URL('samples/'+id+'.mmd',import.meta.url),'utf8').trimEnd()]))

const icon=name=>`<svg class="icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name].map(([tag,attrs])=>
  `<${tag} ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`
const control=(id,name,title)=>`<button class="bare" id="siren-${id}" title="${title}" aria-label="${title}">${icon(name)}</button>`

// GitHub Pages cannot send a policy header. Blob addresses hold the preview.
const policy="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; connect-src blob:; worker-src 'self'; base-uri 'none'; form-action 'none'"
const description='Edit a Mermaid diagram, see it redrawn as you type and export an SVG. Siren runs in your browser.'

export const page=({script,style,favicon,version})=>`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="description" content="${description}">
<title>Siren · Mermaid editor</title>
<link rel="canonical" href="https://adewale.github.io/siren/">
<link rel="icon" href="${favicon}"><link rel="stylesheet" href="${style}">
<script type="module" src="${script}"></script></head>
<body><header class="wrap"><a class="brand" href="./">Siren</a>
<nav aria-label="Main"><a href="https://github.com/adewale/siren/blob/main/docs/USAGE.md">Use it in a project</a><a href="https://github.com/adewale/siren">GitHub</a></nav></header>
<main class="wrap" id="siren">
  <h1>Edit a Mermaid diagram</h1>
  <p class="lede">Change a label in the source and Siren redraws the diagram. You can also open a file of your own.</p>
  <noscript><p>The editor needs JavaScript and WebAssembly.</p></noscript>
  <script type="application/json" id="siren-samples">${JSON.stringify(samples).replaceAll('<','\\u003c')}</script>
  <div class="siren-bar">
    <label class="picker"><select id="siren-sample" aria-label="Mermaid sample">${choices.map(([id,title])=>`<option value="${id}">${title}</option>`).join('')}</select>${icon('ChevronDown')}</label>
    <button id="siren-export" class="button" disabled>${icon('Download')} Export SVG</button>
  </div>
  <div class="siren-grid">
    <section class="siren-cell" aria-labelledby="source-heading">
      <div class="editor-head"><h2 id="source-heading">Mermaid source</h2>
      <input type="file" hidden id="siren-file" accept=".mmd" aria-label="Open Mermaid source">
      <div class="editor-utils"><button type="button" class="textlink" id="siren-open">Open .mmd</button>${control('reset','RotateCcw','Reset diagram')}${control('copy','Copy','Copy Mermaid source')}${control('mmd','FileDown','Download Mermaid source')}</div></div>
      <div id="siren-source"></div>
      <div class="siren-foot"><span role="status" id="siren-status">Loading Siren…</span><button id="siren-retry" class="textlink">Render again</button></div>
    </section>
    <section class="siren-cell" aria-labelledby="preview-heading">
      <div class="editor-head"><h2 id="preview-heading">Live preview</h2>
      <div class="editor-utils">${control('out','ZoomOut','Zoom out')}<button id="siren-fit" title="Fit drawing to canvas">Fit</button>${control('in','ZoomIn','Zoom in')}</div></div>
      <div id="siren-canvas" tabindex="0" role="region" aria-label="Scrollable diagram preview">
        <span id="siren-pending">Your diagram will appear here</span>
        <img id="siren-image" hidden alt="">
      </div>
      <div class="siren-foot"><span class="mono" id="siren-info"></span></div>
    </section>
  </div>
  <p id="siren-error" role="alert" hidden></p>
  <p class="quiet">Diagrams stay in your browser. Nothing is saved, so download your edits before leaving the page.</p>
</main>
<footer class="wrap"><span><a href="https://www.npmjs.com/package/@ade_oshineye/siren">Siren ${version}</a> renders Mermaid with <a href="https://github.com/anomalyco/blood">Blood</a> and WebAssembly.</span><a href="licenses.txt">Licenses</a></footer>
<div id="toast" role="status"></div></body></html>
`
