// Run after npm run site. Use --quick to skip the full sample gallery.
import {expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {chromium} from 'playwright-core'

const types = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain'
}
// GitHub Pages serves the project from /siren/, so an absolute address fails here too.
async function withSite(test) {
  const server = createServer(async (request, response) => {
    try {
      const [, name] = new URL(request.url, 'http://localhost').pathname.match(/^\/siren\/([\w.-]*)$/)
      const body = await readFile('dist/site/' + (name || 'index.html'))
      response.setHeader('Content-Type', types[extname(name || 'index.html')])
      response.end(body)
    } catch { response.writeHead(404).end() }
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'})
  try { await test(browser, 'http://127.0.0.1:' + server.address().port + '/siren/') }
  finally { await browser.close(); server.close() }
}

// Expect one confirmation while an action runs.
async function answer(page, accept, action) {
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => accept ? dialog.accept() : dialog.dismiss()),
    action()
  ])
}

const samples = {
  counter: ['state', '0', '1', '2', 'Increment', 'Decrement'],
  service: ['sequence', 'GET /hello', 'Hello, world!'],
  retry: ['flowchart', 'Success?', 'Retries left?'],
  counts: ['pie', 'Passed', 'Failed'],
  class: ['class', 'Circle', 'Point', 'centre'],
  er: ['er', 'BOOK', 'CHAPTER', 'SECTION'],
  flow: ['sankey', 'Requests', 'Success', 'Error'],
  plan: ['gantt', 'Draft', 'Review', 'Edit'],
  timeline: ['timeline', 'First release', 'Add search', 'Add dark mode']
}
const editSource = 'flowchart LR\nA[Input] --> B[Output]'
const recovery = 'flowchart LR\nA[Ready] --> B[Done]'
const invalid = 'flowchart LR\nA -->'

async function edit(page, text) {
  await page.locator('#siren-source .cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  if (text) await page.keyboard.insertText(text)
  else await page.keyboard.press('Backspace')
}

async function download(page, action, filename) {
  const pending = page.waitForEvent('download')
  await action()
  const file = await pending
  if (filename) expect(file.suggestedFilename()).toBe(filename)
  return readFile(await file.path())
}

const shown = image => image.evaluate(async img => (await fetch(img.src)).text())

async function published(page, base) {
  const response = await page.request.get(base + 'licenses.txt')
  const notices = await response.text()
  const manifest = JSON.parse(await readFile('package.json', 'utf8'))
  expect(notices).toContain(manifest.name + '@' + manifest.version)
  expect(notices).toMatch(/Archive SHA-256 [0-9a-f]{64}/)
  if (process.env.SIREN_TARBALL) {
    const bytes = await readFile(process.env.SIREN_TARBALL)
    expect(notices).toContain(createHash('sha256').update(bytes).digest('hex'))
  }
  for (const name of ['LICENSE.pele', 'LICENSE.blood.txt', 'LICENSE.zstddec', 'codemirror', 'newsreader', 'lucide']) expect(notices).toContain(name)
  for (const colorScheme of ['dark', 'light']) {
    await page.emulateMedia({colorScheme})
    await page.goto(base)
    await expect(page.locator('footer')).toContainText('Siren ' + manifest.version)
    await expect(page.locator('#siren-export')).toBeEnabled({timeout: 20000})
  }
  console.log('The editor started in both color schemes and its notices are complete.')
}

async function exercise(page, allSamples) {
  const el = name => page.locator('#siren-' + name)
  const image = el('image')
  const status = el('status')
  const save = el('export')
  const editor = el('source').locator('.cm-content[aria-label="Mermaid source"]')
  const picker = el('sample')

  async function ready(family, previous) {
    // The last good image stays visible while the worker renders the next one.
    if (previous) await expect(image).not.toHaveAttribute('src', previous, {timeout: 20000})
    await expect(status).toHaveAttribute('data-state', 'ok', {timeout: 20000})
    await expect(el('info')).toContainText(family)
    await expect(image).toBeVisible()
    await expect(save).toBeEnabled()
    await expect(el('error')).toBeHidden()
    await image.evaluate(img => img.decode())
    expect(await image.evaluate(img => img.naturalWidth > 0 && img.naturalHeight > 0)).toBe(true)
    return image.getAttribute('src')
  }

  async function saveFile(control, extension) {
    return download(page, () => el(control).click(), await picker.inputValue() + extension)
  }

  async function exportSvg(...labels) {
    const svg = await saveFile('export', '.svg')
    expect(svg).toEqual(Buffer.from(await shown(image)))
    // Parse as XML so a malformed SVG fails even when a browser could display it as HTML.
    const figure = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
      const root = doc.documentElement
      return {
        tag: root.localName,
        namespace: root.namespaceURI,
        width: root.viewBox?.baseVal.width,
        height: root.viewBox?.baseVal.height,
        text: root.textContent
      }
    }, svg.toString())
    expect(figure.tag).toBe('svg')
    expect(figure.namespace).toBe('http://www.w3.org/2000/svg')
    expect(figure.width).toBeGreaterThan(0)
    expect(figure.height).toBeGreaterThan(0)
    for (const label of labels) expect(figure.text).toContain(label)
    return svg
  }

  async function choose(name, family = samples[name][0]) {
    const previous = await image.getAttribute('src')
    await picker.selectOption(name)
    return ready(family, previous)
  }

  async function fits(width) {
    await page.setViewportSize({width, height: 820})
    await page.evaluate(() => document.fonts.ready)
    // Give ResizeObserver a frame to adapt the image to the new canvas.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    for (const control of [picker, save, el('open'), el('canvas'), el('source')]) {
      const rect = await control.boundingBox()
      expect(rect).toBeTruthy()
      expect(rect.x).toBeGreaterThanOrEqual(-1)
      expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1)
    }
  }

  await expect(page.locator('#siren')).toBeInViewport()
  await expect(picker).toHaveValue('counter')
  const first = await ready('state')
  const original = await exportSvg(...samples.counter.slice(1))
  expect(original.toString()).toContain('--siren-accent')
  expect(original.toString()).not.toContain('--pele-')
  const starter = await saveFile('mmd', '.mmd')
  await expect(editor).toContainText('stateDiagram-v2')

  await edit(page, editSource)
  const changed = await ready('flowchart', first)
  expect(await exportSvg('Input', 'Output')).not.toEqual(original)
  expect(await saveFile('mmd', '.mmd')).toEqual(Buffer.from(editSource))

  await edit(page, invalid)
  await expect(status).toHaveAttribute('data-state', 'error', {timeout: 20000})
  await expect(el('error')).toContainText('Line 2')
  await expect(save).toBeDisabled()
  await expect(image).toHaveAttribute('src', changed)
  await expect(image).toBeVisible()
  await expect(image).toHaveClass(/\bstale\b/)
  expect(await saveFile('mmd', '.mmd')).toEqual(Buffer.from(invalid))

  await edit(page, 'usecase-beta\njson P@{"a":"#35;", "b":}')
  await expect(el('error')).toContainText('Line 2 · column 25')
  await expect(save).toBeDisabled()

  await edit(page, 'pie\n"Passed": -1')
  await expect(el('error')).toContainText('Line 2 · column 11')
  await expect(el('error')).toContainText(/negative/i)
  await expect(save).toBeDisabled()
  await expect(image).toHaveAttribute('src', changed)

  await edit(page, 'pie\n"Passed": 9\n"Failed": 1')
  const corrected = await ready('pie', changed)
  await exportSvg('Passed', 'Failed')

  // Cartesian expansion must be charged in Blood even when the source fits.
  const names = prefix => Array.from({length: 23}, (_, i) => prefix + i).join(' & ')
  await edit(page, 'flowchart LR\n' + names('A') + ' --> ' + names('B'))
  await expect(el('error')).toContainText('500')
  await expect(save).toBeDisabled()
  await expect(image).toHaveAttribute('src', corrected)

  await edit(page, recovery)
  await ready('flowchart', corrected)
  await exportSvg('Ready', 'Done')
  expect(await saveFile('mmd', '.mmd')).toEqual(Buffer.from(recovery))

  // Neither reloading nor returning to a sample should bring back an edit.
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0)
  await page.reload()
  await ready('state')
  await expect(picker).toHaveValue('counter')
  expect(await saveFile('mmd', '.mmd')).toEqual(starter)

  await edit(page, recovery)
  await answer(page, false, () => picker.selectOption('service'))
  await expect(picker).toHaveValue('counter')
  expect(await saveFile('mmd', '.mmd')).toEqual(Buffer.from(recovery))
  await answer(page, true, () => choose('service'))
  await expect(editor).toContainText('sequenceDiagram')
  if (allSamples) {
    const choices = await picker.locator('option').evaluateAll(opts => opts.map(o => o.value))
    expect(choices.toSorted()).toEqual(Object.keys(samples).sort())
    for (const name of choices) {
      if (name === 'counter' || name === 'service') continue
      await choose(name)
      await exportSvg(...samples[name].slice(1))
    }
  }
  const clean = await choose('counter')
  expect(await saveFile('mmd', '.mmd')).toEqual(starter)
  await edit(page, recovery)
  const editedUrl = await ready('flowchart', clean)
  page.once('dialog', dialog => dialog.accept())
  await el('reset').click()
  await ready('state', editedUrl)
  expect(await exportSvg('0', '1', '2')).toEqual(original)

  const widthOfImage = async () => (await image.boundingBox()).width
  const initial = await widthOfImage()
  await el('in').click()
  expect(await widthOfImage()).toBeGreaterThan(initial)
  await el('fit').click()
  expect(Math.abs(await widthOfImage() - initial)).toBeLessThanOrEqual(1)
  await el('out').click()
  expect(await widthOfImage()).toBeLessThan(initial)
  await el('fit').click()
  for (const width of [1024, 768, 390, 320]) await fits(width)
  await choose('service')
  await exportSvg(...samples.service.slice(1))
  await el('in').click()
  await fits(320)
  console.log('Siren previews, exports, error recovery, fresh samples, zoom and mobile layout passed.')
}

async function openFiles(page) {
  const picker = page.locator('#siren-sample')
  const save = page.locator('#siren-export')
  await page.setViewportSize({width: 1280, height: 900})
  const source = async () => (await download(page, () => page.locator('#siren-mmd').click())).toString()
  async function load(data, name = 'example.mmd') {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', {name: 'Open .mmd'}).click()
    await (await chooser).setFiles({name, mimeType: 'text/plain', buffer: Buffer.from(data)})
  }

  const old = await picker.inputValue()
  const sample = await source()
  const saved = await page.evaluate(() => JSON.stringify(localStorage))
  await edit(page, recovery)
  await answer(page, false, () => load(editSource))
  await expect(picker).toHaveValue(old)
  expect(await source()).toBe(recovery)
  await answer(page, true, () => load('\ufeff' + editSource.replace('\n', '\r\n'), '<private>.mmd'))
  await expect(picker.locator('option:checked')).toHaveText('<private>.mmd')
  await expect(save).toBeEnabled()
  expect(await source()).toBe(editSource)
  await edit(page, invalid)
  await expect(save).toBeDisabled()
  expect(await source()).toBe(invalid)
  page.once('dialog', dialog => dialog.accept())
  await page.locator('#siren-reset').click()
  expect(await source()).toBe(editSource)

  for (const [data, message] of [[Buffer.from([255]), 'UTF-8'], ['😀'.repeat(16384) + '!', '32,768'], ['x'.repeat(100000), '32,768']]) {
    await load(data)
    await expect(page.locator('#toast')).toContainText(message)
    await expect(picker.locator('option:checked')).toHaveText('<private>.mmd')
  }
  expect(await source()).toBe(editSource)

  await load('')
  await expect(picker.locator('option:checked')).toHaveText('example.mmd')
  await expect(picker.locator('option')).toHaveCount(Object.keys(samples).length + 1)
  await expect(page.locator('#siren-error')).toContainText('Enter a Mermaid diagram')
  expect(await source()).toBe('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(saved)
  await picker.selectOption(old)
  await expect(picker.locator('option')).toHaveCount(Object.keys(samples).length)
  expect(await source()).toBe(sample)

  // A pending read must never overwrite a later edit, sample change or file.
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = function() {
      if (this.name !== 'slow.mmd') return read.call(this)
      return new Promise(resolve => {
        window.finishRead = async () => resolve(await read.call(this))
      })
    }
  })
  for (const [newer, expected] of [['edit', recovery], ['sample', sample], ['file', invalid]]) {
    if (newer === 'sample') await answer(page, true, () => picker.selectOption('counter'))
    await page.evaluate(() => { window.finishRead = null })
    await load(editSource, 'slow.mmd')
    await page.waitForFunction(() => !!window.finishRead)
    if (newer === 'edit') await edit(page, recovery)
    else if (newer === 'sample') await picker.selectOption(old)
    else {
      await load(invalid)
      await expect(picker.locator('option:checked')).toHaveText('example.mmd')
    }
    await page.evaluate(() => window.finishRead())
    expect(await source()).toBe(expected)
  }

  await page.reload()
  await expect(picker).toHaveValue('counter')
  await expect(picker.locator('option')).toHaveCount(Object.keys(samples).length)
  const counter = await source()
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw Error('disabled') } })
  await edit(page, recovery)
  expect(await source()).toBe(recovery)
  await answer(page, true, () => picker.selectOption(old))
  await picker.selectOption('counter')
  expect(await source()).toBe(counter)
  console.log('Siren file replacement, reset, concurrent reads and unavailable storage passed.')
}

// Withhold real replies and advance the browser clock past the render deadline.
async function workerLifecycle(page) {
  await page.setViewportSize({width: 1280, height: 900})
  await page.clock.install()
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', event => {
          if (window.hold) {
            event.stopImmediatePropagation()
            window.held = {worker: this, data: event.data}
            window.hold = false
          }
        })
      }
      postMessage(...args) {
        window.latestWorker = this
        super.postMessage(...args)
      }
      terminate() { this.stopped = true; super.terminate() }
    }
  })
  await page.reload()
  const save = page.locator('#siren-export')
  const retry = page.locator('#siren-retry')
  const error = page.locator('#siren-error')
  const image = page.locator('#siren-image')
  await expect(save).toBeEnabled()

  async function stall(source) {
    await page.evaluate(() => { window.held = null; window.hold = true })
    await edit(page, source)
    await page.waitForFunction(() => !!window.held)
    await expect(save).toBeDisabled()
  }

  for (const [source, warning] of [
    ['', 'Enter a Mermaid diagram'],
    ['x'.repeat(32769), '32,768'],
    [null, 'Rendering took too long']
  ]) {
    await stall(editSource)
    if (source !== null) {
      await edit(page, source)
      await expect(error).toContainText(warning)
    }
    await page.clock.fastForward(16000)
    expect(await page.evaluate(() => window.held.worker.stopped), warning).toBe(true)
    await expect(error).toContainText(warning)
    await expect(save).toBeDisabled()
    if (source === null) {
      // A worker failure must leave the active source available for export.
      await page.evaluate(() => { window.workingWorker = Worker; window.Worker = undefined })
      await retry.click()
      await expect(error).toContainText('could not open')
      await expect(save).toBeDisabled()
      const current = await download(page, () => page.locator('#siren-mmd').click())
      expect(current).toEqual(Buffer.from(editSource))
      await page.evaluate(() => { window.Worker = window.workingWorker })
      await retry.click()
    } else await edit(page, recovery)
    await expect(save).toBeEnabled()
    expect(await page.evaluate(() => window.latestWorker !== window.held.worker)).toBe(true)
  }

  for (const [source, sample] of [[invalid, 'counts'], [editSource, 'counter']]) {
    await stall(source)
    expect(await page.evaluate(() => Boolean(window.held.data.error))).toBe(source === invalid)
    // Deliver the obsolete result while the new sample is still waiting.
    await page.evaluate(() => { window.oldReply = window.held; window.hold = true })
    await answer(page, true, () => page.locator('#siren-sample').selectOption(sample))
    await page.waitForFunction(() => window.held !== window.oldReply)
    await page.evaluate(async () => {
      window.oldReply.worker.dispatchEvent(new MessageEvent('message', {data: window.oldReply.data}))
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    await expect(error).toBeHidden()
    await expect(image).toBeHidden()
    await expect(save).toBeDisabled()
    await page.evaluate(() => window.held.worker.dispatchEvent(new MessageEvent('message', {data: window.held.data})))
    await expect(save).toBeEnabled()
    await expect(page.locator('#siren-info')).toContainText(samples[sample][0])
    const svg = await download(page, () => save.click())
    expect(svg).toEqual(Buffer.from(await shown(image)))
  }
  console.log('Siren worker deadlines, fresh retries and delayed replies passed.')
}

// Hold image completions after the worker replies, using the installed clock.
async function previewLifecycle(page) {
  const image = page.locator('#siren-image')
  const save = page.locator('#siren-export')
  const error = page.locator('#siren-error')
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode = async function() {
      await decode.call(this)
      if (!this.isConnected && this.src.startsWith('blob:') && window.pausePreview) {
        window.pausePreview = false
        await new Promise((resolve, reject) => {
          window.waiting = {url: this.src, resolve, reject, worker: window.latestWorker}
        })
      }
    }
    const revoke = URL.revokeObjectURL
    window.revoked = new Set()
    URL.revokeObjectURL = url => { window.revoked.add(url); revoke(url) }
  })

  async function pause(source) {
    await page.evaluate(() => { window.waiting = null; window.pausePreview = true })
    await edit(page, source)
    await page.waitForFunction(() => !!window.waiting)
    await expect(save).toBeDisabled()
  }
  const revoked = () => page.evaluate(() => window.revoked.has(window.waiting.url) && !window.waiting.worker.stopped)

  const previous = await image.getAttribute('src')
  await pause(editSource)
  await edit(page, '')
  await expect(error).toContainText('Enter a Mermaid diagram')
  expect(await revoked()).toBe(true)
  await page.evaluate(() => window.waiting.resolve())
  await expect(image).toHaveAttribute('src', previous)
  await expect(save).toBeDisabled()

  await pause(editSource)
  await edit(page, recovery)
  await expect(save).toBeEnabled()
  expect(await revoked()).toBe(true)
  expect(await page.evaluate(() => window.waiting.worker === window.latestWorker)).toBe(true)
  await page.evaluate(() => window.waiting.reject())
  await expect(error).toBeHidden()
  const current = await shown(image)
  expect(current).toContain('Done')

  // A sample switch must leave the click-time export intact.
  let svg
  await answer(page, true, async () => { svg = await download(page, () => page.evaluate(() => {
    document.querySelector('#siren-export').click()
    const picker = document.querySelector('#siren-sample')
    picker.value = 'counts'
    picker.dispatchEvent(new Event('change'))
  }), 'counter.svg') })
  expect(svg).toEqual(Buffer.from(current))
  await expect(save).toBeEnabled()

  await pause(recovery)
  await page.clock.fastForward(16000)
  await expect(error).toContainText('could not be displayed')
  expect(await revoked()).toBe(true)
  await page.evaluate(() => window.waiting.resolve())
  await expect(save).toBeDisabled()
  await page.locator('#siren-retry').click()
  await expect(save).toBeEnabled()
  await expect(error).toBeHidden()
  console.log('Siren stale image completions, download snapshots and preview timeout passed.')
}

await withSite(async (browser, base) => {
  const context = await browser.newContext({reducedMotion: 'reduce', acceptDownloads: true})
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  // A blocked resource or a policy violation is reported on the console.
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', request => {
    if (/^(blob|data):/.test(request.url())) return
    const local = request.url().startsWith(base) && /^(?:[\w.-]+\.(?:js|css|svg|woff2|html))?$/.test(request.url().slice(base.length))
    if (!local || request.method() !== 'GET' || request.postData()) errors.push(request.url())
  })
  page.on('response', response => { if (response.status() >= 400) errors.push(response.url()) })
  try {
    await published(page, base)
    await page.goto(base)
    await exercise(page, !process.argv.includes('--quick'))
    await openFiles(page)
    await workerLifecycle(page)
    await previewLifecycle(page)
    expect(errors).toEqual([])
  } finally { await context.close() }
})
