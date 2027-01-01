// Re-observe timed-out labels on the original retained SVGs. Load Trident's
// own observer in place. Never render a replacement or update a score.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {hash} from '../tests/contract.mjs'

const [checkout,dir]=process.argv.slice(2)
assert.ok(checkout&&dir,'Run with Bun and pass TRIDENT_CHECKOUT DRAW_DIR')
const load=file=>import(resolve(checkout,file+'.ts'))
const drawing=file=>load('fidelity/drawing/'+file)
const {assertBenchmarkExecutionAllowed}=await load('ci-policy')
assertBenchmarkExecutionAllowed(process.env,{mermaidOracle:false})
const {chromium}=createRequire(resolve(checkout,'package.json'))('playwright')
const {defaultChromium}=await load('unified/benchmark-context')
const {planDigest}=await load('unified/campaign-plan')
const {drawingCases}=await drawing('corpus')
const {drawingObserverSources,drawingAssessmentProfiles,verifyDrawingObserver}=await drawing('observer-contract')
const {assessmentFonts}=await drawing('assessment-fonts')
const {readDrawingOutput}=await drawing('retained-output')
const {assessSvgLabels,compileLabelPlan}=await drawing('labels')
const {boundedDrawing,mountDrawing,svgObserverMs}=await drawing('deadline')
const bytes=readFileSync(join(dir,'results.json')),run=JSON.parse(bytes)
assert.equal(run.benchmark,'Drawing Correctness')
assert.equal(run.state,'complete')
assert.deepEqual(run.blocked,[])
assert.deepEqual(run.assessmentEnvironments.svg.fonts,assessmentFonts())
assert.deepEqual(run.observerSources,drawingObserverSources(['svg']))
assert.deepEqual(run.assessmentProfiles,drawingAssessmentProfiles(['svg']))
const fixtures=drawingCases().filter(test=>run.corpus.ids.includes(test.id))
const contract=fixtures.map(({id,source,expected,sourceGaps})=>({id,source,expected,sourceGaps}))
assert.equal(planDigest(contract),run.corpus.contractSha256)
const todo=run.rows.filter(row=>row.format==='svg'&&row.timeout?.stage==='SVG label assessment')
assert.ok(todo.length,'No label assessment deadline to replay')
const budgetMs=60000,rows=[]
const browser=await chromium.launch({headless:true,executablePath:process.env.TRIDENT_CHROMIUM_EXECUTABLE??defaultChromium(chromium)})
try {
  const context=await browser.newContext({javaScriptEnabled:false})
  await context.route('**/*',route=>route.abort())
  assert.deepEqual(await verifyDrawingObserver('svg',context),run.observerChecks.svg)
  for(const row of todo){
    assert.equal(row.status,'unknown')
    assert.equal(row.timeout.budgetMs,svgObserverMs)
    const test=fixtures.find(test=>test.id===row.caseId)
    const files=run.outputs.filter(r=>r.format==='svg'&&r.project===row.project&&r.caseId===row.caseId)
    assert.equal(files.length,1)
    const svg=readDrawingOutput(dir,files[0],test.source)
    const plan=compileLabelPlan(test)
    const page=await context.newPage()
    try {
      await mountDrawing(page,svg,'SVG label mount')
      const replay=await boundedDrawing(row.timeout.stage,budgetMs,()=>assessSvgLabels(test,page,svg,plan))
      rows.push({...files[0],original:row.status,timeout:row.timeout,replay})
    } finally {await page.close()}
  }
  const report={drawingSha256:hash(bytes),ranked:false,chromium:browser.version(),
    profile:run.assessmentProfiles.svg,budgetMs,rows}
  writeFileSync('dist/trident-label-replay.json',JSON.stringify(report,null,2)+'\n')
  for(const r of rows)console.log(r.caseId,r.original,r.replay.status)
} finally {await browser.close()}
